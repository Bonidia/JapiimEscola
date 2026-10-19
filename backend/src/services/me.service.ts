import { prisma } from '../lib/prisma.js'
import { buscarIdentidadePorParticipante } from './identidadeLongitudinal.service.js'
import { AppError, conflict, notFound } from '../errors/app-error.js'
import { camposFaltantes } from '../constants/categoriaParticipante.js'
import { PerfilAcesso } from '../constants/perfilAcesso.js'
import type { AtualizarPerfilInput } from '../schemas/me.schemas.js'

// Monta a visão de perfil do usuário autenticado (sem hash de senha nem campos de reset).
export async function buscarPerfil(usuarioId: string) {
  const usuario = await prisma.usuario.findUnique({
    where: { id: usuarioId },
    include: { participante: true },
  })

  if (!usuario) throw notFound('Usuário não encontrado.')

  const {
    senhaHash,
    resetTokenHash,
    resetTokenExpiraEm,
    versaoToken,
    participante,
    ...dadosUsuario
  } = usuario

  return { usuario: dadosUsuario, participante }
}

// RF09 — atualiza dados do próprio perfil. Separa o que é da conta (Usuario)
// do que é do participante, aplicando ambos numa transação.
// O resultado final (dados atuais + alterações) precisa continuar cumprindo os
// campos obrigatórios da categoria exigidos no cadastro (RF01).
export async function atualizarPerfil(usuarioId: string, input: AtualizarPerfilInput) {
  const { nomeCompleto, ...dadosParticipante } = input

  const temDadosParticipante = Object.keys(dadosParticipante).length > 0

  try {
    await prisma.$transaction(async (tx) => {
      if (nomeCompleto !== undefined) {
        await tx.usuario.update({ where: { id: usuarioId }, data: { nomeCompleto } })
      }
      if (temDadosParticipante) {
        const atual = await tx.participante.findUnique({ where: { usuarioId } })
        if (!atual) throw notFound('Perfil de participante não encontrado.')

        const faltantes = camposFaltantes(atual.categoria, { ...atual, ...dadosParticipante })
        if (faltantes.length > 0) {
          throw new AppError(
            'Dados inválidos.',
            422,
            faltantes.map((campo) => ({
              campo,
              mensagem: `Campo obrigatório para a categoria ${atual.categoria}.`,
            })),
          )
        }

        await tx.participante.update({
          where: { usuarioId },
          data: dadosParticipante,
        })
      }
    })
  } catch (error) {
    if (typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2025') {
      throw notFound('Perfil de participante não encontrado.')
    }
    throw error
  }

  return buscarPerfil(usuarioId)
}

// RF14 — marca as orientações de primeiro acesso como concluídas.
export async function concluirOrientacaoPrimeiroAcesso(usuarioId: string) {
  try {
    await prisma.participante.update({
      where: { usuarioId },
      data: { orientacaoPrimeiroAcessoConcluida: true },
    })
  } catch (error) {
    if (typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2025') {
      throw notFound('Perfil de participante não encontrado.')
    }
    throw error
  }
}

// RF09 — lista o progresso do participante em cada micromódulo, com ponto de retomada.
export async function listarProgresso(usuarioId: string) {
  const identidade = await buscarIdentidadePorParticipante(usuarioId)
  if (!identidade) return []

  const progressos = await prisma.progressoUsuario.findMany({
    where: { identidadeLongitudinalId: identidade.id },
    include: {
      micromodulo: { select: { id: true, titulo: true } },
      unidadeRetomada: { select: { id: true, ordem: true, tipoConteudo: true } },
    },
  })

  return progressos.map((p) => ({
    micromodulo: p.micromodulo,
    percentualProgresso: p.percentualProgresso,
    concluido: p.concluido,
    unidadeRetomada: p.unidadeRetomada,
  }))
}

// RF09 — lista os certificados emitidos para o participante.
export async function listarCertificados(usuarioId: string) {
  return prisma.certificado.findMany({
    where: { participanteUsuarioId: usuarioId },
    include: { micromodulo: { select: { id: true, titulo: true } } },
    orderBy: { dataEmissao: 'desc' },
  })
}

// RF09/LGPD — remove a conta do usuário. O cascade do banco apaga participante,
// identidade longitudinal, progresso, tentativas, respostas e certificados.
// Mesma regra do PATCH /admin/usuarios/:id/perfil: o sistema não pode ficar sem
// nenhum administrador.
export async function removerConta(usuarioId: string) {
  await prisma.$transaction(async (tx) => {
    const usuario = await tx.usuario.findUnique({
      where: { id: usuarioId },
      select: { perfilAcesso: true },
    })
    if (!usuario) throw notFound('Usuário não encontrado.')

    if (usuario.perfilAcesso === PerfilAcesso.ADMINISTRADOR) {
      const administradores = await tx.usuario.count({
        where: { perfilAcesso: PerfilAcesso.ADMINISTRADOR },
      })
      if (administradores <= 1) {
        throw conflict('O sistema precisa manter ao menos um administrador.')
      }
    }

    await tx.usuario.delete({ where: { id: usuarioId } })
  })
}
