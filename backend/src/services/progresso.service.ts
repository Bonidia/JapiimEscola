import { prisma } from '../lib/prisma.js'
import { buscarIdentidadePorParticipante } from './identidadeLongitudinal.service.js'
import { diagnosticoPendente } from './avaliacoes.shared.js'
import { conflict, forbidden, notFound } from '../errors/app-error.js'
import { exigirMicromoduloPublicado } from './editorial.service.js'

// RF06/RF15 — o progresso de um micromódulo vem das unidades que o participante
// concluiu (tabela unidades_concluidas), uma a uma e na ordem. A partir delas
// derivamos o percentual, o ponto de retomada e se o micromódulo foi concluído.
// A tabela progresso_usuario guarda só um resumo, atualizado a cada conclusão.

// Garante que quem acessa é um participante (tem identidade longitudinal) e
// devolve essa identidade.
async function exigirIdentidade(usuarioId: string) {
  const identidade = await buscarIdentidadePorParticipante(usuarioId)
  if (!identidade) {
    throw forbidden('Somente participantes acompanham progresso em micromódulos.')
  }
  return identidade
}

// Micromódulo com as unidades em ordem e a atividade, se houver. 404 se não existir.
async function carregarMicromodulo(micromoduloId: string) {
  const micromodulo = await prisma.micromodulo.findUnique({
    where: { id: micromoduloId },
    select: {
      id: true,
      titulo: true,
      unidadesConteudo: {
        orderBy: { ordem: 'asc' },
        select: { id: true, ordem: true, tipoConteudo: true },
      },
      atividade: {
        select: { id: true, obrigatoria: true, _count: { select: { perguntas: true } } },
      },
    },
  })
  if (!micromodulo) throw notFound('Micromódulo não encontrado.')
  return micromodulo
}

type Micromodulo = Awaited<ReturnType<typeof carregarMicromodulo>>

// Calcula a visão de progresso a partir das unidades concluídas e da resposta
// à atividade. Só considera as unidades que existem hoje no micromódulo.
async function calcularVisao(identidadeId: string, micromodulo: Micromodulo) {
  const unidades = micromodulo.unidadesConteudo

  const conclusoes = await prisma.unidadeConcluida.findMany({
    where: {
      identidadeLongitudinalId: identidadeId,
      unidadeConteudoId: { in: unidades.map((unidade) => unidade.id) },
    },
    select: { unidadeConteudoId: true },
  })
  const concluidas = new Set(conclusoes.map((c) => c.unidadeConteudoId))

  // RF15 — a atividade só conta como respondida quando todas as suas perguntas
  // foram respondidas; uma atividade sem perguntas nunca fica concluída.
  const atividade = micromodulo.atividade
  const respondidas = atividade
    ? await prisma.respostaAtividade.count({
        where: {
          identidadeLongitudinalId: identidadeId,
          pergunta: { atividadeId: atividade.id },
        },
      })
    : 0
  const atividadeRespondida = atividade
    ? atividade._count.perguntas > 0 && respondidas === atividade._count.perguntas
    : false

  const total = unidades.length
  const unidadesConcluidas = unidades.filter((unidade) => concluidas.has(unidade.id)).length
  const percentualProgresso = total === 0 ? 0 : Math.round((unidadesConcluidas / total) * 100)

  // Ponto de retomada: primeira unidade, na ordem, ainda não concluída.
  const unidadeRetomada = unidades.find((unidade) => !concluidas.has(unidade.id)) ?? null

  // RF15: com atividade obrigatória, ela também precisa ter sido respondida.
  const atividadePendente = Boolean(atividade?.obrigatoria) && !atividadeRespondida
  const concluido = total > 0 && unidadesConcluidas === total && !atividadePendente

  return {
    micromodulo: { id: micromodulo.id, titulo: micromodulo.titulo },
    totalUnidades: total,
    unidadesConcluidas,
    percentualProgresso,
    unidadeRetomada,
    atividade: atividade
      ? { id: atividade.id, obrigatoria: atividade.obrigatoria, respondida: atividadeRespondida }
      : null,
    concluido,
  }
}

// Recalcula o progresso e atualiza o resumo em progresso_usuario. Deve ser
// chamado sempre que o participante concluir uma unidade ou responder a
// atividade do micromódulo.
export async function atualizarProgresso(identidadeId: string, micromoduloId: string) {
  const micromodulo = await carregarMicromodulo(micromoduloId)
  const visao = await calcularVisao(identidadeId, micromodulo)

  const resumo = {
    percentualProgresso: visao.percentualProgresso,
    concluido: visao.concluido,
    unidadeRetomadaId: visao.unidadeRetomada?.id ?? null,
  }

  await prisma.progressoUsuario.upsert({
    where: {
      identidadeLongitudinalId_micromoduloId: { identidadeLongitudinalId: identidadeId, micromoduloId },
    },
    create: { identidadeLongitudinalId: identidadeId, micromoduloId, ...resumo },
    update: resumo,
  })

  return visao
}

// Progresso calculado na hora para uma identidade, sem gravar o resumo.
export async function calcularProgresso(identidadeId: string, micromoduloId: string) {
  const micromodulo = await carregarMicromodulo(micromoduloId)
  return calcularVisao(identidadeId, micromodulo)
}

// RF06 — progresso do participante em um micromódulo (sem nada concluído = 0%).
export async function obterProgressoMicromodulo(usuarioId: string, micromoduloId: string) {
  const identidade = await exigirIdentidade(usuarioId)
  await exigirMicromoduloPublicado(micromoduloId)
  const micromodulo = await carregarMicromodulo(micromoduloId)
  return calcularVisao(identidade.id, micromodulo)
}

// RF06/RF15 — marca uma unidade como concluída. As unidades são vistas em
// ordem: só a próxima não concluída pode ser marcada (409 para pular). Concluir
// de novo uma unidade já concluída não muda nada. RF03: com diagnóstico
// configurado, o conteúdo só avança depois que ele for realizado.
export async function concluirUnidade(
  usuarioId: string,
  micromoduloId: string,
  unidadeId: string,
) {
  const identidade = await exigirIdentidade(usuarioId)
  await exigirMicromoduloPublicado(micromoduloId)
  const micromodulo = await carregarMicromodulo(micromoduloId)

  const unidade = micromodulo.unidadesConteudo.find((u) => u.id === unidadeId)
  if (!unidade) throw notFound('Unidade de conteúdo não encontrada neste micromódulo.')

  if (await diagnosticoPendente(identidade.id, micromoduloId)) {
    throw conflict('Realize o diagnóstico do micromódulo antes de iniciar o conteúdo.')
  }

  const jaConcluida = await prisma.unidadeConcluida.findUnique({
    where: {
      identidadeLongitudinalId_unidadeConteudoId: {
        identidadeLongitudinalId: identidade.id,
        unidadeConteudoId: unidadeId,
      },
    },
    select: { unidadeConteudoId: true },
  })

  if (!jaConcluida) {
    const atual = await calcularVisao(identidade.id, micromodulo)
    if (atual.unidadeRetomada?.id !== unidadeId) {
      throw conflict('Conclua as unidades anteriores antes desta.')
    }

    // skipDuplicates cobre dois cliques simultâneos na mesma unidade.
    await prisma.unidadeConcluida.createMany({
      data: [{ identidadeLongitudinalId: identidade.id, unidadeConteudoId: unidadeId }],
      skipDuplicates: true,
    })
  }

  return atualizarProgresso(identidade.id, micromoduloId)
}
