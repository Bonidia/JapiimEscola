import { prisma } from '../lib/prisma.js'
import { conflict } from '../errors/app-error.js'
import {
  carregarGabarito,
  listarQuestoesEmbaralhadas,
  temCodigoPrisma,
  validarRespostas,
} from './avaliacoes.shared.js'

// RF05/TL11/RF18 — tentativa em andamento: começa com INICIO, pode ser pausada e
// retomada (continua sendo a mesma tentativa) e guarda as respostas parciais.
// A conclusão fica em registrarTentativa, junto com o envio das respostas.

type RespostaEnviada = { questaoId: string; alternativaId: string }

const SEM_TENTATIVA = 'Não há tentativa em andamento. Inicie a tentativa primeiro.'

async function buscarEmAndamento(identidadeId: string, avaliacaoId: string) {
  return prisma.tentativa.findFirst({
    where: { identidadeLongitudinalId: identidadeId, avaliacaoId, status: 'EM_ANDAMENTO' },
    select: {
      id: true,
      numeroTentativa: true,
      respostas: { select: { questaoId: true, alternativaId: true } },
      eventos: { orderBy: { dataHora: 'asc' }, select: { tipo: true, dataHora: true } },
    },
  })
}

type TentativaEmAndamento = NonNullable<Awaited<ReturnType<typeof buscarEmAndamento>>>

function resumir(tentativa: TentativaEmAndamento) {
  return {
    numeroTentativa: tentativa.numeroTentativa,
    pausada: tentativa.eventos.at(-1)?.tipo === 'PAUSA',
    iniciadaEm: tentativa.eventos[0]?.dataHora ?? null,
    respostas: tentativa.respostas,
  }
}

// Estado da tentativa em andamento para as telas de diagnóstico e avaliação (ou null).
export async function obterTentativaEmAndamento(identidadeId: string, avaliacaoId: string) {
  const tentativa = await buscarEmAndamento(identidadeId, avaliacaoId)
  return tentativa ? resumir(tentativa) : null
}

// Inicia a tentativa ou retoma a que já está em andamento (idempotente): devolve
// as questões e as respostas já salvas. Só retoma com evento se estava pausada.
export async function abrirTentativa(params: {
  identidadeId: string
  avaliacaoId: string
  micromoduloId: string
  numeroTentativa: number
}) {
  const { identidadeId, avaliacaoId, micromoduloId, numeroTentativa } = params

  const existente = await buscarEmAndamento(identidadeId, avaliacaoId)
  if (existente && resumir(existente).pausada) {
    await prisma.eventoTentativa.create({ data: { tentativaId: existente.id, tipo: 'RETOMADA' } })
  }

  if (!existente) {
    try {
      await prisma.tentativa.create({
        data: {
          identidadeLongitudinalId: identidadeId,
          avaliacaoId,
          numeroTentativa,
          status: 'EM_ANDAMENTO',
          eventos: { create: { tipo: 'INICIO' } },
        },
      })
    } catch (error) {
      // Dois pedidos simultâneos: o segundo aproveita a tentativa criada pelo primeiro.
      if (!temCodigoPrisma(error, 'P2002')) throw error
    }
  }

  const tentativa = await buscarEmAndamento(identidadeId, avaliacaoId)
  if (!tentativa) throw conflict(SEM_TENTATIVA)

  return { ...resumir(tentativa), questoes: await listarQuestoesEmbaralhadas(micromoduloId) }
}

// Salvamento parcial: grava ou troca as respostas informadas, sem corrigir a tentativa.
export async function salvarRespostasParciais(params: {
  identidadeId: string
  avaliacaoId: string
  micromoduloId: string
  respostas: RespostaEnviada[]
}) {
  const { identidadeId, avaliacaoId, micromoduloId, respostas } = params

  const tentativa = await buscarEmAndamento(identidadeId, avaliacaoId)
  if (!tentativa) throw conflict(SEM_TENTATIVA)
  if (resumir(tentativa).pausada) throw conflict('Retome a tentativa antes de responder.')

  validarRespostas(respostas, await carregarGabarito(micromoduloId))

  await prisma.$transaction(
    respostas.map(({ questaoId, alternativaId }) =>
      prisma.resposta.upsert({
        where: { tentativaId_questaoId: { tentativaId: tentativa.id, questaoId } },
        create: { tentativaId: tentativa.id, questaoId, alternativaId },
        update: { alternativaId },
      }),
    ),
  )

  const atualizada = await buscarEmAndamento(identidadeId, avaliacaoId)
  if (!atualizada) throw conflict(SEM_TENTATIVA)
  return resumir(atualizada)
}

// Registra a pausa. Pausar de novo uma tentativa já pausada não muda nada.
export async function pausarTentativa(identidadeId: string, avaliacaoId: string) {
  const tentativa = await buscarEmAndamento(identidadeId, avaliacaoId)
  if (!tentativa) throw conflict(SEM_TENTATIVA)

  if (!resumir(tentativa).pausada) {
    await prisma.eventoTentativa.create({ data: { tentativaId: tentativa.id, tipo: 'PAUSA' } })
  }

  const atualizada = await buscarEmAndamento(identidadeId, avaliacaoId)
  if (!atualizada) throw conflict(SEM_TENTATIVA)
  return resumir(atualizada)
}
