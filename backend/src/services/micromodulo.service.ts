import { prisma } from '../lib/prisma.js'
import { conflict, notFound } from '../errors/app-error.js'
import type {
  AtualizarMicromoduloInput,
  CriarMicromoduloInput,
} from '../schemas/micromodulo.schemas.js'

function temCodigoPrisma(error: unknown, codigo: string) {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === codigo
}

// RF04/RF10 — catálogo de micromódulos, com o total de unidades de conteúdo e de
// formações em que cada um é usado.
export async function listarMicromodulos() {
  const micromodulos = await prisma.micromodulo.findMany({
    orderBy: { titulo: 'asc' },
    include: { _count: { select: { unidadesConteudo: true, formacoes: true } } },
  })

  return micromodulos.map(({ _count, ...micromodulo }) => ({
    ...micromodulo,
    totalUnidades: _count.unidadesConteudo,
    totalFormacoes: _count.formacoes,
  }))
}

// Micromódulo com suas unidades de conteúdo em ordem e as formações que o utilizam.
export async function buscarMicromodulo(id: string) {
  const micromodulo = await prisma.micromodulo.findUnique({
    where: { id },
    include: {
      unidadesConteudo: {
        orderBy: { ordem: 'asc' },
        select: { id: true, ordem: true, tipoConteudo: true, conteudoTexto: true, urlMidia: true },
      },
      formacoes: {
        orderBy: { formacao: { titulo: 'asc' } },
        include: { formacao: { select: { id: true, titulo: true } } },
      },
    },
  })

  if (!micromodulo) throw notFound('Micromódulo não encontrado.')

  const { unidadesConteudo, formacoes, ...dadosMicromodulo } = micromodulo

  return {
    ...dadosMicromodulo,
    unidadesConteudo,
    formacoes: formacoes.map((vinculo) => ({ ...vinculo.formacao, ordem: vinculo.ordem })),
  }
}

export async function criarMicromodulo(input: CriarMicromoduloInput) {
  const micromodulo = await prisma.micromodulo.create({ data: input })
  return buscarMicromodulo(micromodulo.id)
}

export async function atualizarMicromodulo(id: string, input: AtualizarMicromoduloInput) {
  try {
    await prisma.micromodulo.update({ where: { id }, data: input })
  } catch (error) {
    if (temCodigoPrisma(error, 'P2025')) throw notFound('Micromódulo não encontrado.')
    throw error
  }

  return buscarMicromodulo(id)
}

// Remove o micromódulo com sua estrutura (unidades, atividade, avaliações e questões).
// O cascade do banco também apagaria progresso, tentativas, respostas e certificados
// dos participantes, por isso a exclusão é recusada quando já existem esses
// registros. Também é recusada enquanto ele estiver em alguma formação, para que a
// remoção da formação seja uma decisão explícita.
export async function removerMicromodulo(id: string) {
  const micromodulo = await prisma.micromodulo.findUnique({
    where: { id },
    include: { _count: { select: { formacoes: true, progressos: true, certificados: true } } },
  })

  if (!micromodulo) throw notFound('Micromódulo não encontrado.')

  if (micromodulo._count.formacoes > 0) {
    throw conflict('O micromódulo está associado a formações. Desassocie-o antes de excluir.')
  }

  const [tentativas, respostasAtividade] = await Promise.all([
    prisma.tentativa.count({ where: { avaliacao: { micromoduloId: id } } }),
    prisma.respostaAtividade.count({ where: { atividade: { micromoduloId: id } } }),
  ])

  const possuiRegistrosDeParticipantes =
    micromodulo._count.progressos > 0 ||
    micromodulo._count.certificados > 0 ||
    tentativas > 0 ||
    respostasAtividade > 0

  if (possuiRegistrosDeParticipantes) {
    throw conflict(
      'O micromódulo possui progresso, avaliações ou certificados de participantes e não pode ser excluído.',
    )
  }

  try {
    await prisma.micromodulo.delete({ where: { id } })
  } catch (error) {
    if (temCodigoPrisma(error, 'P2025')) throw notFound('Micromódulo não encontrado.')
    throw error
  }
}
