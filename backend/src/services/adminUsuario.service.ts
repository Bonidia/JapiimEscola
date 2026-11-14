import { prisma } from '../lib/prisma.js'
import type { Prisma } from '../generated/prisma/client.js'
import { conflict, notFound } from '../errors/app-error.js'
import { PerfilAcesso } from '../constants/perfilAcesso.js'
import { env } from '../config/env.js'
import { gerarHashSenha } from '../lib/senha.js'
import { CONVITE_VALIDADE_MS, gerarResetToken } from '../lib/resetToken.js'
import { enviarEmailConvite } from './email.service.js'
import { registrarAcesso } from './auditoria.service.js'
import { AcaoAuditada } from '../constants/acaoAuditada.js'
import type {
  AlterarPerfilInput,
  AlterarSituacaoInput,
  ConvidarUsuarioInput,
  ListarUsuariosQuery,
} from '../schemas/adminUsuario.schemas.js'

function temCodigoPrisma(error: unknown, codigo: string) {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === codigo
}

// Seleção explícita: hash de senha e demais dados de autenticação nunca saem daqui.
const camposUsuario = {
  id: true,
  nomeCompleto: true,
  email: true,
  perfilAcesso: true,
  ativo: true,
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
    ...(filtros.ativo !== undefined ? { ativo: filtros.ativo } : {}),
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
// - o sistema não pode ficar sem nenhum administrador ativo;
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
      await garantirOutroAdministradorAtivo(tx, usuarioId)
    }

    if (perfilAcesso === PerfilAcesso.PARTICIPANTE && !usuario.participante) {
      throw conflict('A conta não possui dados de participante e não pode receber esse perfil.')
    }

    await tx.usuario.update({ where: { id: usuarioId }, data: { perfilAcesso } })
    await registrarAcesso(
      {
        usuarioId: administradorId,
        acao: AcaoAuditada.ALTERACAO_PERFIL,
        usuarioAlvoId: usuarioId,
        detalhe: `${usuario.perfilAcesso} -> ${perfilAcesso}`,
      },
      tx,
    )
  })

  return buscarUsuario(usuarioId)
}

async function garantirOutroAdministradorAtivo(tx: Prisma.TransactionClient, usuarioId: string) {
  const outrosAdministradores = await tx.usuario.count({
    where: { perfilAcesso: PerfilAcesso.ADMINISTRADOR, ativo: true, id: { not: usuarioId } },
  })
  if (outrosAdministradores === 0) {
    throw conflict('O sistema precisa manter ao menos um administrador ativo.')
  }
}

// RF17 — bloqueio e desbloqueio de conta. Ao bloquear, as sessões abertas são
// encerradas (versaoToken) e um link de recuperação pendente deixa de valer.
// O administrador não bloqueia a própria conta nem o último administrador ativo.
export async function alterarSituacao(
  administradorId: string,
  usuarioId: string,
  { ativo }: AlterarSituacaoInput,
) {
  if (administradorId === usuarioId) {
    throw conflict('Não é possível bloquear ou desbloquear a própria conta.')
  }

  await prisma.$transaction(async (tx) => {
    const usuario = await tx.usuario.findUnique({
      where: { id: usuarioId },
      select: { perfilAcesso: true, ativo: true },
    })
    if (!usuario) throw notFound('Usuário não encontrado.')
    if (usuario.ativo === ativo) return

    if (!ativo && usuario.perfilAcesso === PerfilAcesso.ADMINISTRADOR) {
      await garantirOutroAdministradorAtivo(tx, usuarioId)
    }

    await tx.usuario.update({
      where: { id: usuarioId },
      data: ativo
        ? { ativo: true }
        : {
            ativo: false,
            versaoToken: { increment: 1 },
            resetTokenHash: null,
            resetTokenExpiraEm: null,
          },
    })
    await registrarAcesso(
      {
        usuarioId: administradorId,
        acao: AcaoAuditada.ALTERACAO_SITUACAO,
        usuarioAlvoId: usuarioId,
        detalhe: ativo ? 'desbloqueio' : 'bloqueio',
      },
      tx,
    )
  })

  return buscarUsuario(usuarioId)
}

// RF17 — convite de autor ou administrador. A conta é criada com uma senha
// aleatória que ninguém conhece; o link do convite usa o fluxo de redefinição
// de senha (RF13) para a pessoa criar a própria senha.
export async function convidarUsuario(administradorId: string, input: ConvidarUsuarioInput) {
  const emailEmUso = await prisma.usuario.findUnique({
    where: { email: input.email },
    select: { id: true },
  })
  if (emailEmUso) throw conflict('Já existe um cadastro com este e-mail.')

  const { token, tokenHash } = gerarResetToken()
  const senhaHash = await gerarHashSenha(gerarResetToken().token)

  // A conta e o registro de auditoria são gravados juntos: ou os dois, ou nenhum.
  let usuario
  try {
    usuario = await prisma.$transaction(async (tx) => {
      const criado = await tx.usuario.create({
        data: {
          nomeCompleto: input.nomeCompleto,
          email: input.email,
          perfilAcesso: input.perfilAcesso,
          senhaHash,
          resetTokenHash: tokenHash,
          resetTokenExpiraEm: new Date(Date.now() + CONVITE_VALIDADE_MS),
        },
        select: { id: true },
      })
      await registrarAcesso(
        {
          usuarioId: administradorId,
          acao: AcaoAuditada.CONVITE_USUARIO,
          usuarioAlvoId: criado.id,
          detalhe: input.perfilAcesso,
        },
        tx,
      )
      return criado
    })
  } catch (error) {
    if (temCodigoPrisma(error, 'P2002')) throw conflict('Já existe um cadastro com este e-mail.')
    throw error
  }

  const emailEnviado = await enviarEmailConvite(input.email, input.nomeCompleto, token)

  return {
    usuario: await buscarUsuario(usuario.id),
    emailEnviado,
    // Mesma regra da recuperação de senha: o token só volta na resposta em
    // desenvolvimento sem SMTP, para viabilizar o teste local.
    ...(env.ehDesenvolvimento && !env.emailConfigurado ? { token } : {}),
  }
}
