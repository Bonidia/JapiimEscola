import { prisma } from '../lib/prisma.js'
import type { Prisma } from '../generated/prisma/client.js'
import { conflict, notFound } from '../errors/app-error.js'
import { PerfilAcesso } from '../constants/perfilAcesso.js'
import type { AlterarPerfilInput, ListarUsuariosQuery } from '../schemas/adminUsuario.schemas.js'

// Seleção explícita: hash de senha e demais dados de autenticação nunca saem daqui.
const camposUsuario = {
  id: true,
  nomeCompleto: true,
  email: true,
  perfilAcesso: true,
  participante: { select: { categoria: true } },
} as const

type UsuarioSelecionado = Prisma.UsuarioGetPayload<{ select: typeof camposUsuario }>

function formatarUsuario({ participante, ...usuario }: UsuarioSelecionado) {
  return { ...usuario, categoriaParticipante: participante?.categoria ?? null }
}

// RF17 — visão administrativa das contas, com filtro por perfil, busca por nome
// ou e-mail e paginação.
export async function listarUsuarios(filtros: ListarUsuariosQuery) {
  const where: Prisma.UsuarioWhereInput = {
    ...(filtros.perfil ? { perfilAcesso: filtros.perfil } : {}),
    ...(filtros.busca
      ? {
          OR: [
            { nomeCompleto: { contains: filtros.busca, mode: 'insensitive' } },
            { email: { contains: filtros.busca, mode: 'insensitive' } },
          ],
        }
      : {}),
  }

  const [total, usuarios] = await prisma.$transaction([
    prisma.usuario.count({ where }),
    prisma.usuario.findMany({
      where,
      orderBy: { nomeCompleto: 'asc' },
      skip: (filtros.pagina - 1) * filtros.porPagina,
      take: filtros.porPagina,
      select: camposUsuario,
    }),
  ])

  return {
    itens: usuarios.map(formatarUsuario),
    total,
    pagina: filtros.pagina,
    porPagina: filtros.porPagina,
  }
}

export async function buscarUsuario(id: string) {
  const usuario = await prisma.usuario.findUnique({ where: { id }, select: camposUsuario })
  if (!usuario) throw notFound('Usuário não encontrado.')
  return formatarUsuario(usuario)
}

// RF16/RF17 — altera o perfil de acesso da conta. Regras:
// - o administrador não altera o próprio perfil (evita perder o acesso por engano);
// - o sistema não pode ficar sem nenhum administrador;
// - o perfil PARTICIPANTE exige os dados de participante (CPF, categoria etc.).
export async function alterarPerfil(
  administradorId: string,
  usuarioId: string,
  { perfilAcesso }: AlterarPerfilInput,
) {
  if (administradorId === usuarioId) {
    throw conflict('Não é possível alterar o próprio perfil de acesso.')
  }

  await prisma.$transaction(async (tx) => {
    const usuario = await tx.usuario.findUnique({
      where: { id: usuarioId },
      select: { perfilAcesso: true, participante: { select: { usuarioId: true } } },
    })
    if (!usuario) throw notFound('Usuário não encontrado.')
    if (usuario.perfilAcesso === perfilAcesso) return

    if (usuario.perfilAcesso === PerfilAcesso.ADMINISTRADOR) {
      const administradores = await tx.usuario.count({
        where: { perfilAcesso: PerfilAcesso.ADMINISTRADOR },
      })
      if (administradores <= 1) {
        throw conflict('O sistema precisa manter ao menos um administrador.')
      }
    }

    if (perfilAcesso === PerfilAcesso.PARTICIPANTE && !usuario.participante) {
      throw conflict('A conta não possui dados de participante e não pode receber esse perfil.')
    }

    await tx.usuario.update({ where: { id: usuarioId }, data: { perfilAcesso } })
  })

  return buscarUsuario(usuarioId)
}
