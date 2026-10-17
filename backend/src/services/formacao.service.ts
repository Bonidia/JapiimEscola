import { prisma } from '../lib/prisma.js'
import type { Prisma } from '../generated/prisma/client.js'
import { badRequest, conflict, notFound } from '../errors/app-error.js'
import type {
  AssociarMicromoduloInput,
  AtualizarFormacaoInput,
  CriarFormacaoInput,
} from '../schemas/formacao.schemas.js'

function temCodigoPrisma(error: unknown, codigo: string) {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === codigo
}

// RF10/RF20 — catálogo de formações, com a quantidade de micromódulos de cada uma.
export async function listarFormacoes() {
  const formacoes = await prisma.formacao.findMany({
    orderBy: { titulo: 'asc' },
    include: { _count: { select: { micromodulos: true } } },
  })

  return formacoes.map(({ _count, ...formacao }) => ({
    ...formacao,
    totalMicromodulos: _count.micromodulos,
  }))
}

// RF21 — formação com seus micromódulos na ordem recomendada.
export async function buscarFormacao(id: string) {
  const formacao = await prisma.formacao.findUnique({
    where: { id },
    include: {
      micromodulos: {
        orderBy: { ordem: 'asc' },
        include: {
          micromodulo: { select: { id: true, titulo: true, duracaoEstimadaMinutos: true } },
        },
      },
    },
  })

  if (!formacao) throw notFound('Formação não encontrada.')

  const { micromodulos, ...dadosFormacao } = formacao

  return {
    ...dadosFormacao,
    micromodulos: micromodulos.map((vinculo) => ({ ordem: vinculo.ordem, ...vinculo.micromodulo })),
  }
}

export async function criarFormacao(input: CriarFormacaoInput) {
  const formacao = await prisma.formacao.create({ data: input })
  return buscarFormacao(formacao.id)
}

export async function atualizarFormacao(id: string, input: AtualizarFormacaoInput) {
  try {
    await prisma.formacao.update({ where: { id }, data: input })
  } catch (error) {
    if (temCodigoPrisma(error, 'P2025')) throw notFound('Formação não encontrada.')
    throw error
  }

  return buscarFormacao(id)
}

// Remove a formação e seus vínculos. Os micromódulos são reutilizáveis e
// continuam existindo (o cascade do banco apaga apenas formacao_micromodulos).
export async function removerFormacao(id: string) {
  try {
    await prisma.formacao.delete({ where: { id } })
  } catch (error) {
    if (temCodigoPrisma(error, 'P2025')) throw notFound('Formação não encontrada.')
    throw error
  }
}

async function garantirFormacao(id: string) {
  const formacao = await prisma.formacao.findUnique({ where: { id }, select: { id: true } })
  if (!formacao) throw notFound('Formação não encontrada.')
}

// RF20 — associa um micromódulo à formação. Sem ordem informada, ele entra no fim.
export async function associarMicromodulo(formacaoId: string, input: AssociarMicromoduloInput) {
  await garantirFormacao(formacaoId)

  const micromodulo = await prisma.micromodulo.findUnique({
    where: { id: input.micromoduloId },
    select: { id: true },
  })
  if (!micromodulo) throw notFound('Micromódulo não encontrado.')

  const vinculoExistente = await prisma.formacaoMicromodulo.findUnique({
    where: { formacaoId_micromoduloId: { formacaoId, micromoduloId: input.micromoduloId } },
  })
  if (vinculoExistente) throw conflict('O micromódulo já está associado a esta formação.')

  let ordem = input.ordem
  if (ordem === undefined) {
    const { _max } = await prisma.formacaoMicromodulo.aggregate({
      where: { formacaoId },
      _max: { ordem: true },
    })
    ordem = (_max.ordem ?? 0) + 1
  } else {
    const posicaoOcupada = await prisma.formacaoMicromodulo.findUnique({
      where: { formacaoId_ordem: { formacaoId, ordem } },
    })
    if (posicaoOcupada) throw conflict(`Já existe um micromódulo na posição ${ordem}.`)
  }

  try {
    await prisma.formacaoMicromodulo.create({
      data: { formacaoId, micromoduloId: input.micromoduloId, ordem },
    })
  } catch (error) {
    // Duas requisições simultâneas podem passar pelas verificações acima.
    if (temCodigoPrisma(error, 'P2002')) {
      throw conflict('O micromódulo já está associado ou a posição já está ocupada.')
    }
    throw error
  }

  return buscarFormacao(formacaoId)
}

// Grava a ordem 1..N na sequência informada. Feito em duas fases porque
// UNIQUE(formacao_id, ordem) é verificado a cada UPDATE: primeiro todos vão para
// posições acima da maior atual (livres), depois para as posições finais.
async function renumerar(
  tx: Prisma.TransactionClient,
  formacaoId: string,
  micromoduloIds: string[],
) {
  const { _max } = await tx.formacaoMicromodulo.aggregate({
    where: { formacaoId },
    _max: { ordem: true },
  })
  const deslocamento = _max.ordem ?? 0

  for (const [indice, micromoduloId] of micromoduloIds.entries()) {
    await tx.formacaoMicromodulo.update({
      where: { formacaoId_micromoduloId: { formacaoId, micromoduloId } },
      data: { ordem: deslocamento + indice + 1 },
    })
  }

  for (const [indice, micromoduloId] of micromoduloIds.entries()) {
    await tx.formacaoMicromodulo.update({
      where: { formacaoId_micromoduloId: { formacaoId, micromoduloId } },
      data: { ordem: indice + 1 },
    })
  }
}

// RF21 — define a ordem recomendada. A lista deve conter exatamente os
// micromódulos já associados à formação.
export async function reordenarMicromodulos(formacaoId: string, micromoduloIds: string[]) {
  await garantirFormacao(formacaoId)

  const vinculos = await prisma.formacaoMicromodulo.findMany({
    where: { formacaoId },
    select: { micromoduloId: true },
  })
  const associados = new Set(vinculos.map((vinculo) => vinculo.micromoduloId))

  const mesmaLista =
    micromoduloIds.length === associados.size && micromoduloIds.every((id) => associados.has(id))
  if (!mesmaLista) {
    throw badRequest('Informe todos os micromódulos da formação, cada um uma única vez.')
  }

  await prisma.$transaction((tx) => renumerar(tx, formacaoId, micromoduloIds))

  return buscarFormacao(formacaoId)
}

// Desassocia o micromódulo (ele continua existindo) e reorganiza as posições
// restantes para não deixar lacunas na ordem.
export async function desassociarMicromodulo(formacaoId: string, micromoduloId: string) {
  await garantirFormacao(formacaoId)

  await prisma.$transaction(async (tx) => {
    const { count } = await tx.formacaoMicromodulo.deleteMany({
      where: { formacaoId, micromoduloId },
    })
    if (count === 0) throw notFound('O micromódulo não está associado a esta formação.')

    const restantes = await tx.formacaoMicromodulo.findMany({
      where: { formacaoId },
      orderBy: { ordem: 'asc' },
      select: { micromoduloId: true },
    })
    await renumerar(
      tx,
      formacaoId,
      restantes.map((vinculo) => vinculo.micromoduloId),
    )
  })

  return buscarFormacao(formacaoId)
}
