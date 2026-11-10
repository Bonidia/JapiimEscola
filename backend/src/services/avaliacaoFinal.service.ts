import { prisma } from '../lib/prisma.js'
import { conflict } from '../errors/app-error.js'
import { PerfilAcesso } from '../constants/perfilAcesso.js'
import { garantirMicromoduloVisivel } from './editorial.service.js'
import {
  exigirIdentidade,
  carregarAvaliacao,
  listarQuestoesEmbaralhadas,
  carregarGabarito,
  corrigir,
  registrarTentativa,
  diagnosticoPendente,
} from './avaliacoes.shared.js'
import { calcularProgresso } from './progresso.service.js'
import {
  abrirTentativa,
  obterTentativaEmAndamento,
  pausarTentativa,
  salvarRespostasParciais,
} from './tentativaAndamento.service.js'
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

// RF05/RF07 — emitir o certificado encerra a avaliação: não há novas tentativas depois dele.
async function avaliacaoEncerrada(usuarioId: string, micromoduloId: string) {
  const certificado = await prisma.certificado.findUnique({
    where: {
      participanteUsuarioId_micromoduloId: { participanteUsuarioId: usuarioId, micromoduloId },
    },
    select: { id: true },
  })
  return certificado !== null
}

// RF03/RF05 — a avaliação final só é liberada depois do diagnóstico e da
// conclusão do conteúdo do micromódulo (unidades e atividade obrigatória).
// Assim o participante não chega ao diagnóstico já conhecendo as questões.
async function verificarRequisitos(identidadeId: string, micromoduloId: string) {
  const diagnosticoRealizado = !(await diagnosticoPendente(identidadeId, micromoduloId))
  const { concluido: conteudoConcluido } = await calcularProgresso(identidadeId, micromoduloId)
  return { diagnosticoRealizado, conteudoConcluido }
}

// estado da avaliação final e, se ainda houver tentativa disponível, as questões em ordem aleatória (sem gabarito).
export async function obterAvaliacaoFinal(usuarioId: string, micromoduloId: string) {
  const identidade = await exigirIdentidade(usuarioId, 'realizam a avaliação final')
  await garantirMicromoduloVisivel(micromoduloId, PerfilAcesso.PARTICIPANTE)
  const { avaliacao } = await carregarAvaliacao(micromoduloId, TIPO_AVALIACAO_FINAL, SEM_AVALIACAO)

  const resumo = await resumirTentativas(identidade.id, avaliacao.id)
  const requisitos = await verificarRequisitos(identidade.id, micromoduloId)
  const liberada = requisitos.diagnosticoRealizado && requisitos.conteudoConcluido
  const encerrada = await avaliacaoEncerrada(usuarioId, micromoduloId)
  const podeTentar = resumo.podeTentar && !encerrada
  const tentativaEmAndamento = await obterTentativaEmAndamento(identidade.id, avaliacao.id)

  return {
    notaMinimaAprovacao: NOTA_MINIMA_APROVACAO,
    maxTentativas: MAX_TENTATIVAS,
    ...resumo,
    tentativasRestantes: encerrada ? 0 : resumo.tentativasRestantes,
    podeTentar,
    encerrada,
    podeEncerrar:
      !encerrada &&
      !tentativaEmAndamento &&
      resumo.tentativasRealizadas > 0 &&
      requisitos.conteudoConcluido,
    tentativaEmAndamento,
    requisitos,
    liberada,
    questoes: liberada && podeTentar ? await listarQuestoesEmbaralhadas(micromoduloId) : [],
  }
}

// Confere se o participante pode fazer (ou continuar) uma tentativa da avaliação final.
async function exigirPodeTentar(
  usuarioId: string,
  identidadeId: string,
  avaliacaoId: string,
  micromoduloId: string,
) {
  const requisitos = await verificarRequisitos(identidadeId, micromoduloId)
  if (!requisitos.diagnosticoRealizado) {
    throw conflict('Realize o diagnóstico do micromódulo antes da avaliação final.')
  }
  if (!requisitos.conteudoConcluido) {
    throw conflict('Conclua o conteúdo do micromódulo antes da avaliação final.')
  }

  if (await avaliacaoEncerrada(usuarioId, micromoduloId)) {
    throw conflict('A avaliação final foi encerrada com a emissão do certificado.')
  }

  const antes = await resumirTentativas(identidadeId, avaliacaoId)
  if (!antes.podeTentar) {
    throw conflict('Limite de 3 tentativas da avaliação final atingido.')
  }
  return antes
}

async function carregarParaTentativa(usuarioId: string, micromoduloId: string) {
  const identidade = await exigirIdentidade(usuarioId, 'realizam a avaliação final')
  await garantirMicromoduloVisivel(micromoduloId, PerfilAcesso.PARTICIPANTE)
  const { avaliacao } = await carregarAvaliacao(micromoduloId, TIPO_AVALIACAO_FINAL, SEM_AVALIACAO)
  return { identidadeId: identidade.id, avaliacaoId: avaliacao.id }
}

// RF05/TL11 — inicia uma tentativa ou retoma a que está em andamento.
export async function iniciarTentativaFinal(usuarioId: string, micromoduloId: string) {
  const { identidadeId, avaliacaoId } = await carregarParaTentativa(usuarioId, micromoduloId)
  const antes = await exigirPodeTentar(usuarioId, identidadeId, avaliacaoId, micromoduloId)

  return abrirTentativa({
    identidadeId,
    avaliacaoId,
    micromoduloId,
    numeroTentativa: antes.tentativasRealizadas + 1,
  })
}

export async function salvarRespostasFinal(
  usuarioId: string,
  micromoduloId: string,
  input: EnviarAvaliacaoFinalInput,
) {
  const ids = await carregarParaTentativa(usuarioId, micromoduloId)
  return salvarRespostasParciais({ ...ids, micromoduloId, respostas: input.respostas })
}

export async function pausarTentativaFinal(usuarioId: string, micromoduloId: string) {
  const { identidadeId, avaliacaoId } = await carregarParaTentativa(usuarioId, micromoduloId)
  return pausarTentativa(identidadeId, avaliacaoId)
}

// registra uma tentativa (até 3), calcula a nota e aplica o corte de 60%. A aprovação no módulo considera a MAIOR nota entre as tentativas.
export async function enviarAvaliacaoFinal(
  usuarioId: string,
  micromoduloId: string,
  input: EnviarAvaliacaoFinalInput,
) {
  const identidade = await exigirIdentidade(usuarioId, 'realizam a avaliação final')
  await garantirMicromoduloVisivel(micromoduloId, PerfilAcesso.PARTICIPANTE)
  const { avaliacao } = await carregarAvaliacao(micromoduloId, TIPO_AVALIACAO_FINAL, SEM_AVALIACAO)

  const antes = await exigirPodeTentar(usuarioId, identidade.id, avaliacao.id, micromoduloId)

  const gabarito = await carregarGabarito(micromoduloId)
  const { acertos, total, nota } = corrigir(input.respostas, gabarito)

  const numeroTentativa = antes.tentativasRealizadas + 1

  await registrarTentativa({
    identidadeId: identidade.id,
    avaliacaoId: avaliacao.id,
    numeroTentativa,
    nota,
    respostas: input.respostas,
    mensagemConflito: 'Esta tentativa já foi registrada. Consulte a avaliação final antes de enviar de novo.',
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
