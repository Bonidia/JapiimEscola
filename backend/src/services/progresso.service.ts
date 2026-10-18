import { prisma } from '../lib/prisma.js'
import { buscarIdentidadePorParticipante } from './identidadeLongitudinal.service.js'
import { forbidden, notFound } from '../errors/app-error.js'

// RF06 — o progresso de um micromódulo é uma fronteira linear: guardamos até
// qual ordem o participante avançou. A partir disso derivamos o percentual, o
// ponto de retomada (próxima unidade) e se o micromódulo foi concluído.

// Garante que quem acessa é um participante (tem identidade longitudinal) e
// devolve essa identidade.
async function exigirIdentidade(usuarioId: string) {
  const identidade = await buscarIdentidadePorParticipante(usuarioId)
  if (!identidade) {
    throw forbidden('Somente participantes acompanham progresso em micromódulos.')
  }
  return identidade
}

// Unidades do micromódulo em ordem. Lança 404 se o micromódulo não existir.
async function carregarUnidades(micromoduloId: string) {
  const micromodulo = await prisma.micromodulo.findUnique({
    where: { id: micromoduloId },
    select: { id: true, titulo: true },
  })
  if (!micromodulo) throw notFound('Micromódulo não encontrado.')

  const unidades = await prisma.unidadeConteudo.findMany({
    where: { micromoduloId },
    orderBy: { ordem: 'asc' },
    select: { id: true, ordem: true, tipoConteudo: true },
  })

  return { micromodulo, unidades }
}

type UnidadeResumo = { id: string; ordem: number; tipoConteudo: string }

// Monta a visão de progresso a partir da "ordem concluída" (a fronteira).
function montarVisao(
  micromodulo: { id: string; titulo: string },
  unidades: UnidadeResumo[],
  ordemConcluida: number,
) {
  const total = unidades.length
  const avancadas = Math.min(ordemConcluida, total)
  const percentualProgresso = total === 0 ? 0 : Math.round((avancadas / total) * 100)
  const concluido = total > 0 && avancadas >= total

  // Ponto de retomada: primeira unidade ainda não concluída.
  const unidadeRetomada = concluido
    ? null
    : (unidades.find((unidade) => unidade.ordem > avancadas) ?? unidades[0] ?? null)

  return {
    micromodulo,
    totalUnidades: total,
    unidadesConcluidas: avancadas,
    percentualProgresso,
    concluido,
    unidadeRetomada,
  }
}

// A fronteira atual guardada no banco: para um micromódulo concluído é o total;
// caso contrário é (ordem da unidade de retomada − 1); sem registro, é 0.
function ordemConcluidaAtual(
  progresso: { concluido: boolean; unidadeRetomada: { ordem: number } | null } | null,
  total: number,
) {
  if (!progresso) return 0
  if (progresso.concluido) return total
  return progresso.unidadeRetomada ? progresso.unidadeRetomada.ordem - 1 : 0
}

// RF06 — progresso do participante em um micromódulo (sem registro ainda = 0%).
export async function obterProgressoMicromodulo(usuarioId: string, micromoduloId: string) {
  const identidade = await exigirIdentidade(usuarioId)
  const { micromodulo, unidades } = await carregarUnidades(micromoduloId)

  const progresso = await prisma.progressoUsuario.findUnique({
    where: {
      identidadeLongitudinalId_micromoduloId: {
        identidadeLongitudinalId: identidade.id,
        micromoduloId,
      },
    },
    select: { concluido: true, unidadeRetomada: { select: { ordem: true } } },
  })

  const ordemConcluida = ordemConcluidaAtual(progresso, unidades.length)
  return montarVisao(micromodulo, unidades, ordemConcluida)
}

// RF06 — marca uma unidade como concluída e avança a fronteira do progresso.
// O avanço é monotônico: concluir uma unidade anterior não reduz o progresso.
export async function concluirUnidade(
  usuarioId: string,
  micromoduloId: string,
  unidadeId: string,
) {
  const identidade = await exigirIdentidade(usuarioId)
  const { micromodulo, unidades } = await carregarUnidades(micromoduloId)

  const unidade = unidades.find((u) => u.id === unidadeId)
  if (!unidade) throw notFound('Unidade de conteúdo não encontrada neste micromódulo.')

  const total = unidades.length

  const progressoAtual = await prisma.progressoUsuario.findUnique({
    where: {
      identidadeLongitudinalId_micromoduloId: {
        identidadeLongitudinalId: identidade.id,
        micromoduloId,
      },
    },
    select: { concluido: true, unidadeRetomada: { select: { ordem: true } } },
  })

  const ordemAnterior = ordemConcluidaAtual(progressoAtual, total)
  const novaOrdem = Math.max(ordemAnterior, unidade.ordem)

  const visao = montarVisao(micromodulo, unidades, novaOrdem)

  await prisma.progressoUsuario.upsert({
    where: {
      identidadeLongitudinalId_micromoduloId: {
        identidadeLongitudinalId: identidade.id,
        micromoduloId,
      },
    },
    create: {
      identidadeLongitudinalId: identidade.id,
      micromoduloId,
      percentualProgresso: visao.percentualProgresso,
      concluido: visao.concluido,
      unidadeRetomadaId: visao.unidadeRetomada?.id ?? null,
    },
    update: {
      percentualProgresso: visao.percentualProgresso,
      concluido: visao.concluido,
      unidadeRetomadaId: visao.unidadeRetomada?.id ?? null,
    },
  })

  return visao
}
