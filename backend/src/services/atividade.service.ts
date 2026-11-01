import { prisma } from '../lib/prisma.js'
import { gerarFeedbackAtividade } from '../lib/feedbackAtividade.js'
import { buscarIdentidadePorParticipante } from './identidadeLongitudinal.service.js'
import { PerfilAcesso } from '../constants/perfilAcesso.js'
import { garantirMicromoduloVisivel } from './editorial.service.js'
import { diagnosticoPendente } from './avaliacoes.shared.js'
import { atualizarProgresso, calcularProgresso } from './progresso.service.js'
import { conflict, forbidden, notFound } from '../errors/app-error.js'
import type { ResponderAtividadeInput } from '../schemas/atividade.schemas.js'

// Garante que quem acessa é participante (tem identidade longitudinal).
async function exigirIdentidade(usuarioId: string) {
  const identidade = await buscarIdentidadePorParticipante(usuarioId)
  if (!identidade) throw forbidden('Somente participantes respondem à atividade.')
  return identidade
}

// Carrega a atividade do micromódulo (0 ou 1). 
// 404 se o micromódulo não existir ou não tiver atividade.
async function carregarAtividade(micromoduloId: string) {
  const micromodulo = await prisma.micromodulo.findUnique({
    where: { id: micromoduloId },
    select: { id: true },
  })
  if (!micromodulo) throw notFound('Micromódulo não encontrado.')

  const atividade = await prisma.atividade.findUnique({
    where: { micromoduloId },
    select: { id: true, enunciado: true, obrigatoria: true },
  })
  if (!atividade) throw notFound('Este micromódulo não possui atividade.')

  return atividade
}

function temCodigoPrisma(error: unknown, codigo: string) {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === codigo
}

// RF15 — a atividade fecha o conteúdo: fica liberada depois do diagnóstico
// (quando configurado) e da conclusão de todas as unidades do micromódulo.
async function verificarRequisitos(identidadeId: string, micromoduloId: string) {
  const diagnosticoRealizado = !(await diagnosticoPendente(identidadeId, micromoduloId))
  const progresso = await calcularProgresso(identidadeId, micromoduloId)
  const unidadesConcluidas =
    progresso.totalUnidades > 0 && progresso.unidadesConcluidas === progresso.totalUnidades
  return { diagnosticoRealizado, unidadesConcluidas }
}

// apresenta a atividade e, se já respondida, a resposta e o feedback.
export async function obterAtividade(usuarioId: string, micromoduloId: string) {
  const identidade = await exigirIdentidade(usuarioId)
  await garantirMicromoduloVisivel(micromoduloId, PerfilAcesso.PARTICIPANTE)
  const atividade = await carregarAtividade(micromoduloId)

  const resposta = await prisma.respostaAtividade.findUnique({
    where: {
      atividadeId_identidadeLongitudinalId: {
        atividadeId: atividade.id,
        identidadeLongitudinalId: identidade.id,
      },
    },
    select: { respostaTexto: true, feedbackGerado: true, dataResposta: true },
  })

  const requisitos = await verificarRequisitos(identidade.id, micromoduloId)

  return {
    atividade: { enunciado: atividade.enunciado, obrigatoria: atividade.obrigatoria },
    requisitos,
    liberada: requisitos.diagnosticoRealizado && requisitos.unidadesConcluidas,
    resposta,
  }
}

// registra (ou atualiza) a resposta e devolve o feedback imediato. A atividade é reflexiva, então o participante pode revisar e reenviar.
export async function responderAtividade(
  usuarioId: string,
  micromoduloId: string,
  input: ResponderAtividadeInput,
) {
  const identidade = await exigirIdentidade(usuarioId)
  await garantirMicromoduloVisivel(micromoduloId, PerfilAcesso.PARTICIPANTE)
  const atividade = await carregarAtividade(micromoduloId)

  const requisitos = await verificarRequisitos(identidade.id, micromoduloId)
  if (!requisitos.diagnosticoRealizado) {
    throw conflict('Realize o diagnóstico do micromódulo antes da atividade.')
  }
  if (!requisitos.unidadesConcluidas) {
    throw conflict('Conclua as unidades de conteúdo antes da atividade.')
  }

  const feedbackGerado = gerarFeedbackAtividade(input.respostaTexto)
  const dataResposta = new Date()

  const chave = {
    atividadeId: atividade.id,
    identidadeLongitudinalId: identidade.id,
  }

  const jaRespondida = await prisma.respostaAtividade.findUnique({
    where: { atividadeId_identidadeLongitudinalId: chave },
    select: { id: true },
  })

  const dados = { respostaTexto: input.respostaTexto, feedbackGerado, dataResposta }

  try {
    await prisma.respostaAtividade.upsert({
      where: { atividadeId_identidadeLongitudinalId: chave },
      create: { ...chave, ...dados },
      update: dados,
    })
  } catch (error) {
    // Dois envios simultâneos tentam criar a mesma resposta; o segundo vira atualização.
    if (!temCodigoPrisma(error, 'P2002')) throw error
    await prisma.respostaAtividade.update({
      where: { atividadeId_identidadeLongitudinalId: chave },
      data: dados,
    })
  }

  // RF15 — com a atividade respondida, o micromódulo pode passar a concluído.
  await atualizarProgresso(identidade.id, micromoduloId)

  return { feedbackGerado, dataResposta, atualizado: Boolean(jaRespondida) }
}
