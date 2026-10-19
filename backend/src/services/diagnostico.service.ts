import { prisma } from '../lib/prisma.js'
import { embaralhar } from '../lib/embaralhar.js'
import { buscarIdentidadePorParticipante } from './identidadeLongitudinal.service.js'
import { badRequest, conflict, forbidden, notFound } from '../errors/app-error.js'
import type { EnviarDiagnosticoInput } from '../schemas/diagnostico.schemas.js'

const TIPO_DIAGNOSTICO = 'DIAGNOSTICO'

// Garante que quem acessa é participante (tem identidade longitudinal).
async function exigirIdentidade(usuarioId: string) {
  const identidade = await buscarIdentidadePorParticipante(usuarioId)
  if (!identidade) throw forbidden('Somente participantes realizam o diagnóstico.')
  return identidade
}

// Carrega a avaliação de diagnóstico do micromódulo (404 se não houver).
async function carregarAvaliacaoDiagnostico(micromoduloId: string) {
  const micromodulo = await prisma.micromodulo.findUnique({
    where: { id: micromoduloId },
    select: { id: true, titulo: true },
  })
  if (!micromodulo) throw notFound('Micromódulo não encontrado.')

  const avaliacao = await prisma.avaliacao.findUnique({
    where: { micromoduloId_tipo: { micromoduloId, tipo: TIPO_DIAGNOSTICO } },
    select: { id: true },
  })
  if (!avaliacao) throw notFound('Este micromódulo não possui diagnóstico configurado.')

  return { micromodulo, avaliacao }
}

async function tentativaConcluida(identidadeId: string, avaliacaoId: string) {
  return prisma.tentativa.findFirst({
    where: { identidadeLongitudinalId: identidadeId, avaliacaoId, status: 'CONCLUIDA' },
    select: { nota: true },
  })
}

// apresenta o diagnóstico: questões do micromódulo em ordem aleatória, alternativas embaralhadas e SEM indicar a correta. Aplicado uma única vez.
export async function obterDiagnostico(usuarioId: string, micromoduloId: string) {
  const identidade = await exigirIdentidade(usuarioId)
  const { avaliacao } = await carregarAvaliacaoDiagnostico(micromoduloId)

  const concluida = await tentativaConcluida(identidade.id, avaliacao.id)
  if (concluida) {
    return { jaRealizado: true, nota: concluida.nota }
  }

  const questoes = await prisma.questao.findMany({
    where: { micromoduloId },
    select: {
      id: true,
      enunciado: true,
      alternativas: { select: { id: true, texto: true } },
    },
  })

  return {
    jaRealizado: false,
    questoes: embaralhar(questoes).map((questao) => ({
      id: questao.id,
      enunciado: questao.enunciado,
      alternativas: embaralhar(questao.alternativas),
    })),
  }
}

// recebe as respostas, calcula a nota e registra a tentativa única.
export async function enviarDiagnostico(
  usuarioId: string,
  micromoduloId: string,
  input: EnviarDiagnosticoInput,
) {
  const identidade = await exigirIdentidade(usuarioId)
  const { avaliacao } = await carregarAvaliacaoDiagnostico(micromoduloId)

  const concluida = await tentativaConcluida(identidade.id, avaliacao.id)
  if (concluida) throw conflict('O diagnóstico já foi realizado e não pode ser refeito.')

  // Gabarito do micromódulo 
  const questoes = await prisma.questao.findMany({
    where: { micromoduloId },
    select: {
      id: true,
      alternativas: { select: { id: true, isCorreta: true } },
    },
  })
  if (questoes.length === 0) throw conflict('O micromódulo não possui questões cadastradas.')

  const questoesPorId = new Map(questoes.map((questao) => [questao.id, questao]))

  // Deve responder exatamente todas as questões do micromódulo.
  if (input.respostas.length !== questoes.length) {
    throw badRequest('Responda todas as questões do diagnóstico.')
  }

  for (const resposta of input.respostas) {
    const questao = questoesPorId.get(resposta.questaoId)
    if (!questao) throw badRequest('Há resposta para uma questão que não pertence ao micromódulo.')
    const alternativaValida = questao.alternativas.some((a) => a.id === resposta.alternativaId)
    if (!alternativaValida) {
      throw badRequest('A alternativa escolhida não pertence à questão respondida.')
    }
  }

  const acertos = input.respostas.reduce((total, resposta) => {
    const questao = questoesPorId.get(resposta.questaoId)!
    const correta = questao.alternativas.find((a) => a.isCorreta)
    return correta && correta.id === resposta.alternativaId ? total + 1 : total
  }, 0)

  const totalQuestoes = questoes.length
  const nota = Math.round((acertos / totalQuestoes) * 10000) / 100

  await prisma.$transaction(async (tx) => {
    const tentativa = await tx.tentativa.create({
      data: {
        identidadeLongitudinalId: identidade.id,
        avaliacaoId: avaliacao.id,
        numeroTentativa: 1,
        status: 'CONCLUIDA',
        nota,
        dataRealizacao: new Date(),
      },
    })

    await tx.resposta.createMany({
      data: input.respostas.map((resposta) => ({
        tentativaId: tentativa.id,
        questaoId: resposta.questaoId,
        alternativaId: resposta.alternativaId,
      })),
    })
  })

  return { nota, acertos, totalQuestoes }
}
