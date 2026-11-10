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
} from './avaliacoes.shared.js'
import {
  abrirTentativa,
  obterTentativaEmAndamento,
  pausarTentativa,
  salvarRespostasParciais,
} from './tentativaAndamento.service.js'
import type { EnviarDiagnosticoInput } from '../schemas/diagnostico.schemas.js'

const TIPO_DIAGNOSTICO = 'DIAGNOSTICO'
const SEM_AVALIACAO = 'Este micromódulo não possui diagnóstico configurado.'
const JA_REALIZADO = 'O diagnóstico já foi realizado e não pode ser refeito.'

async function tentativaConcluida(identidadeId: string, avaliacaoId: string) {
  return prisma.tentativa.findFirst({
    where: { identidadeLongitudinalId: identidadeId, avaliacaoId, status: 'CONCLUIDA' },
    select: { nota: true },
  })
}

// RF03 — apresenta o diagnóstico (questões em ordem aleatória, sem gabarito).
// Aplicado uma única vez: se já realizado, devolve apenas a nota.
export async function obterDiagnostico(usuarioId: string, micromoduloId: string) {
  const identidade = await exigirIdentidade(usuarioId, 'realizam o diagnóstico')
  await garantirMicromoduloVisivel(micromoduloId, PerfilAcesso.PARTICIPANTE)
  const { avaliacao } = await carregarAvaliacao(micromoduloId, TIPO_DIAGNOSTICO, SEM_AVALIACAO)

  const concluida = await tentativaConcluida(identidade.id, avaliacao.id)
  if (concluida) return { jaRealizado: true, nota: concluida.nota }

  return {
    jaRealizado: false,
    tentativaEmAndamento: await obterTentativaEmAndamento(identidade.id, avaliacao.id),
    questoes: await listarQuestoesEmbaralhadas(micromoduloId),
  }
}

async function carregarParaTentativa(usuarioId: string, micromoduloId: string) {
  const identidade = await exigirIdentidade(usuarioId, 'realizam o diagnóstico')
  await garantirMicromoduloVisivel(micromoduloId, PerfilAcesso.PARTICIPANTE)
  const { avaliacao } = await carregarAvaliacao(micromoduloId, TIPO_DIAGNOSTICO, SEM_AVALIACAO)

  if (await tentativaConcluida(identidade.id, avaliacao.id)) throw conflict(JA_REALIZADO)
  return { identidadeId: identidade.id, avaliacaoId: avaliacao.id }
}

// RF18 — inicia o diagnóstico ou retoma o que está em andamento.
export async function iniciarDiagnostico(usuarioId: string, micromoduloId: string) {
  const ids = await carregarParaTentativa(usuarioId, micromoduloId)
  return abrirTentativa({ ...ids, micromoduloId, numeroTentativa: 1 })
}

export async function salvarRespostasDiagnostico(
  usuarioId: string,
  micromoduloId: string,
  input: EnviarDiagnosticoInput,
) {
  const ids = await carregarParaTentativa(usuarioId, micromoduloId)
  return salvarRespostasParciais({ ...ids, micromoduloId, respostas: input.respostas })
}

export async function pausarDiagnostico(usuarioId: string, micromoduloId: string) {
  const { identidadeId, avaliacaoId } = await carregarParaTentativa(usuarioId, micromoduloId)
  return pausarTentativa(identidadeId, avaliacaoId)
}

// RF03 — recebe as respostas, calcula a nota e registra a tentativa única.
export async function enviarDiagnostico(
  usuarioId: string,
  micromoduloId: string,
  input: EnviarDiagnosticoInput,
) {
  const identidade = await exigirIdentidade(usuarioId, 'realizam o diagnóstico')
  await garantirMicromoduloVisivel(micromoduloId, PerfilAcesso.PARTICIPANTE)
  const { avaliacao } = await carregarAvaliacao(micromoduloId, TIPO_DIAGNOSTICO, SEM_AVALIACAO)

  const concluida = await tentativaConcluida(identidade.id, avaliacao.id)
  if (concluida) throw conflict(JA_REALIZADO)

  const gabarito = await carregarGabarito(micromoduloId)
  const { acertos, total, nota } = corrigir(input.respostas, gabarito)

  await registrarTentativa({
    identidadeId: identidade.id,
    avaliacaoId: avaliacao.id,
    numeroTentativa: 1,
    nota,
    respostas: input.respostas,
    mensagemConflito: JA_REALIZADO,
  })

  return { nota, acertos, totalQuestoes: total }
}
