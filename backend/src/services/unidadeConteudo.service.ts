import { prisma } from '../lib/prisma.js'
import type { Prisma } from '../generated/prisma/client.js'
import { AppError, badRequest, conflict, notFound } from '../errors/app-error.js'
import type { TipoConteudo } from '../constants/tipoConteudo.js'
import { PerfilAcesso } from '../constants/perfilAcesso.js'
import { diagnosticoPendente } from './avaliacoes.shared.js'
import { buscarIdentidadePorParticipante } from './identidadeLongitudinal.service.js'
import {
  problemasDeConteudo,
  type AtualizarUnidadeInput,
  type CriarUnidadeInput,
} from '../schemas/unidadeConteudo.schemas.js'

function temCodigoPrisma(error: unknown, codigo: string) {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === codigo
}

const camposUnidade = {
  id: true,
  micromoduloId: true,
  ordem: true,
  tipoConteudo: true,
  conteudoTexto: true,
  urlMidia: true,
} as const

// RF03 — com diagnóstico configurado, o conteúdo do micromódulo só é liberado ao
// participante depois que ele realiza o diagnóstico. Autores e administradores
// sempre veem o conteúdo.
export async function conteudoBloqueadoPeloDiagnostico(
  usuarioId: string,
  perfilAcesso: string,
  micromoduloId: string,
) {
  if (perfilAcesso !== PerfilAcesso.PARTICIPANTE) return false

  const identidade = await buscarIdentidadePorParticipante(usuarioId)
  if (identidade) return diagnosticoPendente(identidade.id, micromoduloId)

  // Sem identidade longitudinal não há tentativa registrada: o conteúdo só fica
  // liberado se o micromódulo não tiver diagnóstico.
  const diagnostico = await prisma.avaliacao.findUnique({
    where: { micromoduloId_tipo: { micromoduloId, tipo: 'DIAGNOSTICO' } },
    select: { id: true },
  })
  return diagnostico !== null
}

async function garantirMicromodulo(id: string) {
  const micromodulo = await prisma.micromodulo.findUnique({ where: { id }, select: { id: true } })
  if (!micromodulo) throw notFound('Micromódulo não encontrado.')
}

// RF04 — unidades do micromódulo na sequência em que são apresentadas.
export async function listarUnidades(micromoduloId: string) {
  await garantirMicromodulo(micromoduloId)

  return prisma.unidadeConteudo.findMany({
    where: { micromoduloId },
    orderBy: { ordem: 'asc' },
    select: camposUnidade,
  })
}

export async function buscarUnidade(micromoduloId: string, unidadeId: string) {
  const unidade = await prisma.unidadeConteudo.findFirst({
    where: { id: unidadeId, micromoduloId },
    select: camposUnidade,
  })

  if (!unidade) throw notFound('Unidade de conteúdo não encontrada.')
  return unidade
}

// RF12 — cria uma unidade de texto, imagem, slide ou vídeo. Sem ordem informada,
// ela entra no fim do micromódulo.
export async function criarUnidade(micromoduloId: string, input: CriarUnidadeInput) {
  await garantirMicromodulo(micromoduloId)

  let ordem = input.ordem
  if (ordem === undefined) {
    const { _max } = await prisma.unidadeConteudo.aggregate({
      where: { micromoduloId },
      _max: { ordem: true },
    })
    ordem = (_max.ordem ?? 0) + 1
  } else {
    const posicaoOcupada = await prisma.unidadeConteudo.findUnique({
      where: { micromoduloId_ordem: { micromoduloId, ordem } },
    })
    if (posicaoOcupada) throw conflict(`Já existe uma unidade na posição ${ordem}.`)
  }

  try {
    const unidade = await prisma.unidadeConteudo.create({
      data: { ...input, micromoduloId, ordem },
      select: camposUnidade,
    })
    return unidade
  } catch (error) {
    // Duas requisições simultâneas podem passar pela verificação acima.
    if (temCodigoPrisma(error, 'P2002')) throw conflict('A posição informada já está ocupada.')
    throw error
  }
}

// A regra de conteúdo por tipo é verificada sobre o resultado final, já que a
// atualização pode trocar só o tipo, só o texto ou só a mídia.
export async function atualizarUnidade(
  micromoduloId: string,
  unidadeId: string,
  input: AtualizarUnidadeInput,
) {
  const atual = await buscarUnidade(micromoduloId, unidadeId)

  const problemas = problemasDeConteudo({
    tipoConteudo: (input.tipoConteudo ?? atual.tipoConteudo) as TipoConteudo,
    conteudoTexto: input.conteudoTexto !== undefined ? input.conteudoTexto : atual.conteudoTexto,
    urlMidia: input.urlMidia !== undefined ? input.urlMidia : atual.urlMidia,
  })
  if (problemas.length > 0) throw new AppError('Dados inválidos.', 422, problemas)

  return prisma.unidadeConteudo.update({
    where: { id: unidadeId },
    data: input,
    select: camposUnidade,
  })
}

// Grava a ordem 1..N na sequência informada. Feito em duas fases porque
// UNIQUE(micromodulo_id, ordem) é verificado a cada UPDATE: primeiro todas vão
// para posições acima da maior atual (livres), depois para as posições finais.
async function renumerar(
  tx: Prisma.TransactionClient,
  micromoduloId: string,
  unidadeIds: string[],
) {
  const { _max } = await tx.unidadeConteudo.aggregate({
    where: { micromoduloId },
    _max: { ordem: true },
  })
  const deslocamento = _max.ordem ?? 0

  for (const [indice, id] of unidadeIds.entries()) {
    await tx.unidadeConteudo.update({ where: { id }, data: { ordem: deslocamento + indice + 1 } })
  }

  for (const [indice, id] of unidadeIds.entries()) {
    await tx.unidadeConteudo.update({ where: { id }, data: { ordem: indice + 1 } })
  }
}

// RF04 — define a sequência das unidades. A lista deve conter exatamente as
// unidades do micromódulo.
export async function reordenarUnidades(micromoduloId: string, unidadeIds: string[]) {
  await garantirMicromodulo(micromoduloId)

  const unidades = await prisma.unidadeConteudo.findMany({
    where: { micromoduloId },
    select: { id: true },
  })
  const existentes = new Set(unidades.map((unidade) => unidade.id))

  const mesmaLista =
    unidadeIds.length === existentes.size && unidadeIds.every((id) => existentes.has(id))
  if (!mesmaLista) {
    throw badRequest('Informe todas as unidades do micromódulo, cada uma uma única vez.')
  }

  await prisma.$transaction((tx) => renumerar(tx, micromoduloId, unidadeIds))

  return listarUnidades(micromoduloId)
}

// Remove a unidade e reorganiza as posições restantes para não deixar lacunas.
// Participantes que pararam nela perdem o ponto de retomada (o banco grava NULL).
export async function removerUnidade(micromoduloId: string, unidadeId: string) {
  await garantirMicromodulo(micromoduloId)

  await prisma.$transaction(async (tx) => {
    const { count } = await tx.unidadeConteudo.deleteMany({
      where: { id: unidadeId, micromoduloId },
    })
    if (count === 0) throw notFound('Unidade de conteúdo não encontrada.')

    const restantes = await tx.unidadeConteudo.findMany({
      where: { micromoduloId },
      orderBy: { ordem: 'asc' },
      select: { id: true },
    })
    await renumerar(
      tx,
      micromoduloId,
      restantes.map((unidade) => unidade.id),
    )
  })
}
