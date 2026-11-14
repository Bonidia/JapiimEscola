import { prisma } from '../lib/prisma.js'
import { badRequest, conflict, notFound } from '../errors/app-error.js'
import { EstadoEditorial } from '../constants/estadoEditorial.js'
import type { QuestaoInput } from '../schemas/questao.schemas.js'

function temCodigoPrisma(error: unknown, codigo: string) {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === codigo
}

// possuiRespostas indica se a questão já foi respondida em alguma tentativa; nesse
// caso ela não pode mais ser alterada nem excluída.
const camposQuestao = {
  id: true,
  micromoduloId: true,
  enunciado: true,
  unidadeConteudoId: true,
  alternativas: {
    orderBy: { id: 'asc' },
    select: { id: true, texto: true, isCorreta: true },
  },
  _count: { select: { respostas: true } },
} as const

type QuestaoComContagem = {
  _count: { respostas: number }
}

function formatarQuestao<T extends QuestaoComContagem>({ _count, ...questao }: T) {
  return { ...questao, possuiRespostas: _count.respostas > 0 }
}

async function garantirMicromodulo(id: string) {
  const micromodulo = await prisma.micromodulo.findUnique({ where: { id }, select: { id: true } })
  if (!micromodulo) throw notFound('Micromódulo não encontrado.')
}

// RF18 — a unidade avaliada pela questão precisa ser do mesmo micromódulo.
async function garantirUnidadeDoMicromodulo(micromoduloId: string, unidadeId?: string | null) {
  if (!unidadeId) return
  const unidade = await prisma.unidadeConteudo.findFirst({
    where: { id: unidadeId, micromoduloId },
    select: { id: true },
  })
  if (!unidade) {
    throw badRequest('A unidade de conteúdo informada não pertence a este micromódulo.')
  }
}

// RF03/RF05 — banco de questões do micromódulo, com o gabarito.
export async function listarQuestoes(micromoduloId: string) {
  await garantirMicromodulo(micromoduloId)

  const questoes = await prisma.questao.findMany({
    where: { micromoduloId },
    orderBy: { id: 'asc' },
    select: camposQuestao,
  })

  return questoes.map(formatarQuestao)
}

export async function buscarQuestao(micromoduloId: string, questaoId: string) {
  const questao = await prisma.questao.findFirst({
    where: { id: questaoId, micromoduloId },
    select: camposQuestao,
  })

  if (!questao) throw notFound('Questão não encontrada.')
  return formatarQuestao(questao)
}

// RF03/RF05 — o diagnóstico e a avaliação final usam o banco de questões do
// micromódulo. As duas avaliações passam a existir com a primeira questão, sem
// etapa própria de cadastro.
export async function criarQuestao(micromoduloId: string, input: QuestaoInput) {
  await garantirMicromodulo(micromoduloId)
  await garantirUnidadeDoMicromodulo(micromoduloId, input.unidadeConteudoId)

  const questao = await prisma.$transaction(async (tx) => {
    await tx.avaliacao.createMany({
      data: [
        { micromoduloId, tipo: 'DIAGNOSTICO' },
        { micromoduloId, tipo: 'AVALIACAO_FINAL' },
      ],
      skipDuplicates: true,
    })

    return tx.questao.create({
      data: {
        micromoduloId,
        enunciado: input.enunciado,
        unidadeConteudoId: input.unidadeConteudoId ?? null,
        alternativas: { create: input.alternativas },
      },
      select: camposQuestao,
    })
  })

  return formatarQuestao(questao)
}

// As respostas dos participantes são dados de pesquisa (RF18): alterar o enunciado
// ou o gabarito de uma questão já respondida mudaria o significado delas.
async function garantirSemRespostas(micromoduloId: string, questaoId: string, acao: string) {
  const questao = await buscarQuestao(micromoduloId, questaoId)
  if (questao.possuiRespostas) {
    throw conflict(`A questão já foi respondida por participantes e não pode ser ${acao}.`)
  }
}

// Substitui o enunciado e o conjunto completo de alternativas.
export async function atualizarQuestao(
  micromoduloId: string,
  questaoId: string,
  input: QuestaoInput,
) {
  await garantirSemRespostas(micromoduloId, questaoId, 'alterada')
  await garantirUnidadeDoMicromodulo(micromoduloId, input.unidadeConteudoId)

  try {
    await prisma.$transaction(async (tx) => {
      await tx.alternativa.deleteMany({ where: { questaoId } })
      await tx.questao.update({
        where: { id: questaoId },
        data: {
          enunciado: input.enunciado,
          unidadeConteudoId: input.unidadeConteudoId ?? null,
          alternativas: { create: input.alternativas },
        },
      })
    })
  } catch (error) {
    // Uma resposta registrada entre a verificação e a gravação bloqueia a exclusão
    // das alternativas pela chave estrangeira.
    if (temCodigoPrisma(error, 'P2003')) {
      throw conflict('A questão já foi respondida por participantes e não pode ser alterada.')
    }
    throw error
  }

  return buscarQuestao(micromoduloId, questaoId)
}

// Sem questões, as avaliações deixam de existir, para o micromódulo em rascunho
// não ficar com um diagnóstico vazio. Um micromódulo publicado mantém ao menos uma
// questão, porque o participante precisa das avaliações para concluí-lo.
export async function removerQuestao(micromoduloId: string, questaoId: string) {
  await garantirSemRespostas(micromoduloId, questaoId, 'excluída')

  const micromodulo = await prisma.micromodulo.findUniqueOrThrow({
    where: { id: micromoduloId },
    select: { status: true, _count: { select: { questoes: true } } },
  })
  const ultimaQuestao = micromodulo._count.questoes === 1
  if (ultimaQuestao && micromodulo.status === EstadoEditorial.PUBLICADO) {
    throw conflict('Um micromódulo publicado precisa manter ao menos uma questão.')
  }

  try {
    await prisma.$transaction(async (tx) => {
      await tx.questao.delete({ where: { id: questaoId } })
      if (ultimaQuestao) {
        await tx.avaliacao.deleteMany({ where: { micromoduloId, tentativas: { none: {} } } })
      }
    })
  } catch (error) {
    if (temCodigoPrisma(error, 'P2003')) {
      throw conflict('A questão já foi respondida por participantes e não pode ser excluída.')
    }
    if (temCodigoPrisma(error, 'P2025')) throw notFound('Questão não encontrada.')
    throw error
  }
}
