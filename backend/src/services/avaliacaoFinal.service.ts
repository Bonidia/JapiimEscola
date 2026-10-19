import { prisma } from '../lib/prisma.js'
import { conflict } from '../errors/app-error.js'
import {
  exigirIdentidade,
  carregarAvaliacao,
  listarQuestoesEmbaralhadas,
  carregarGabarito,
  corrigir,
  registrarTentativa,
} from './avaliacoes.shared.js'
import type { EnviarAvaliacaoFinalInput } from '../schemas/avaliacaoFinal.schemas.js'

const TIPO_AVALIACAO_FINAL = 'AVALIACAO_FINAL'
const SEM_AVALIACAO = 'Este micromódulo não possui avaliação final configurada.'
const MAX_TENTATIVAS = 3
const NOTA_MINIMA_APROVACAO = 60

// Resumo das tentativas já concluídas (até 3). A MAIOR nota é a que vale (RF05).
async function resumirTentativas(identidadeId: string, avaliacaoId: string) {
  const tentativas = await prisma.tentativa.findMany({
    where: { identidadeLongitudinalId: identidadeId, avaliacaoId, status: 'CONCLUIDA' },
    select: { nota: true },
  })

  const notas = tentativas.map((t) => Number(t.nota))
  const realizadas = tentativas.length
  const melhorNota = realizadas > 0 ? Math.max(...notas) : null

  return {
    tentativasRealizadas: realizadas,
    tentativasRestantes: Math.max(MAX_TENTATIVAS - realizadas, 0),
    melhorNota,
    aprovado: melhorNota !== null && melhorNota >= NOTA_MINIMA_APROVACAO,
    podeTentar: realizadas < MAX_TENTATIVAS,
  }
}

// estado da avaliação final e, se ainda houver tentativa disponível, as questões em ordem aleatória (sem gabarito).
export async function obterAvaliacaoFinal(usuarioId: string, micromoduloId: string) {
  const identidade = await exigirIdentidade(usuarioId, 'realizam a avaliação final')
  const { avaliacao } = await carregarAvaliacao(micromoduloId, TIPO_AVALIACAO_FINAL, SEM_AVALIACAO)

  const resumo = await resumirTentativas(identidade.id, avaliacao.id)

  return {
    notaMinimaAprovacao: NOTA_MINIMA_APROVACAO,
    maxTentativas: MAX_TENTATIVAS,
    ...resumo,
    questoes: resumo.podeTentar ? await listarQuestoesEmbaralhadas(micromoduloId) : [],
  }
}

// registra uma tentativa (até 3), calcula a nota e aplica o corte de 60%. A aprovação no módulo considera a MAIOR nota entre as tentativas.
export async function enviarAvaliacaoFinal(
  usuarioId: string,
  micromoduloId: string,
  input: EnviarAvaliacaoFinalInput,
) {
  const identidade = await exigirIdentidade(usuarioId, 'realizam a avaliação final')
  const { avaliacao } = await carregarAvaliacao(micromoduloId, TIPO_AVALIACAO_FINAL, SEM_AVALIACAO)

  const antes = await resumirTentativas(identidade.id, avaliacao.id)
  if (!antes.podeTentar) {
    throw conflict('Limite de 3 tentativas da avaliação final atingido.')
  }

  const gabarito = await carregarGabarito(micromoduloId)
  const { acertos, total, nota } = corrigir(input.respostas, gabarito)

  const numeroTentativa = antes.tentativasRealizadas + 1

  await registrarTentativa({
    identidadeId: identidade.id,
    avaliacaoId: avaliacao.id,
    numeroTentativa,
    nota,
    respostas: input.respostas,
  })

  const depois = await resumirTentativas(identidade.id, avaliacao.id)

  return {
    numeroTentativa,
    nota,
    acertos,
    totalQuestoes: total,
    aprovadoNestaTentativa: nota >= NOTA_MINIMA_APROVACAO,
    melhorNota: depois.melhorNota,
    aprovadoNoModulo: depois.aprovado,
    tentativasRestantes: depois.tentativasRestantes,
  }
}
