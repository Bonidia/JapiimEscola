import { prisma } from '../lib/prisma.js'
import { buscarIdentidadePorParticipante } from './identidadeLongitudinal.service.js'
import { notFound } from '../errors/app-error.js'
import type { AtualizarPerfilInput } from '../schemas/me.schemas.js'

// Monta a visão de perfil do usuário autenticado (sem hash de senha nem campos de reset).
export async function buscarPerfil(usuarioId: string) {
  const usuario = await prisma.usuario.findUnique({
    where: { id: usuarioId },
    include: { participante: true },
  })

  if (!usuario) throw notFound('Usuário não encontrado.')

  const { senhaHash, resetTokenHash, resetTokenExpiraEm, participante, ...dadosUsuario } =
    usuario

  return { usuario: dadosUsuario, participante }
}

// RF09 — atualiza dados do próprio perfil. Separa o que é da conta (Usuario)
// do que é do participante, aplicando ambos numa transação.
export async function atualizarPerfil(usuarioId: string, input: AtualizarPerfilInput) {
  const { nomeCompleto, ...dadosParticipante } = input

  const temDadosParticipante = Object.keys(dadosParticipante).length > 0

  try {
    await prisma.$transaction(async (tx) => {
      if (nomeCompleto !== undefined) {
        await tx.usuario.update({ where: { id: usuarioId }, data: { nomeCompleto } })
      }
      if (temDadosParticipante) {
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
export async function removerConta(usuarioId: string) {
  try {
    await prisma.usuario.delete({ where: { id: usuarioId } })
  } catch (error) {
    if (typeof error === 'object' && error !== null && 'code' in error && error.code === 'P2025') {
      throw notFound('Usuário não encontrado.')
    }
    throw error
  }
}
