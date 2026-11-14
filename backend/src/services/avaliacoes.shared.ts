import { prisma } from '../lib/prisma.js'
import { embaralhar } from '../lib/embaralhar.js'
import { buscarIdentidadePorParticipante } from './identidadeLongitudinal.service.js'
import { badRequest, conflict, forbidden, notFound } from '../errors/app-error.js'

// Lógica comum ao diagnóstico e à avaliação final

type RespostaEnviada = { questaoId: string; alternativaId: string }

export function temCodigoPrisma(error: unknown, codigo: string) {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === codigo
}

// Garante que quem acessa é participante (tem identidade longitudinal).
export async function exigirIdentidade(usuarioId: string, acao: string) {
  const identidade = await buscarIdentidadePorParticipante(usuarioId)
  if (!identidade) throw forbidden(`Somente participantes ${acao}.`)
  return identidade
}

// Carrega a avaliação de um tipo (DIAGNOSTICO | AVALIACAO_FINAL) do micromódulo.
export async function carregarAvaliacao(
  micromoduloId: string,
  tipo: string,
  mensagemSemAvaliacao: string,
) {
  const micromodulo = await prisma.micromodulo.findUnique({
    where: { id: micromoduloId },
    select: { id: true, titulo: true },
  })
  if (!micromodulo) throw notFound('Micromódulo não encontrado.')

  const avaliacao = await prisma.avaliacao.findUnique({
    where: { micromoduloId_tipo: { micromoduloId, tipo } },
    select: { id: true },
  })
  if (!avaliacao) throw notFound(mensagemSemAvaliacao)

  return { micromodulo, avaliacao }
}

// Questões do micromódulo prontas para responder: ordem e alternativas embaralhadas, SEM indicar a correta.
export async function listarQuestoesEmbaralhadas(micromoduloId: string) {
  const questoes = await prisma.questao.findMany({
    where: { micromoduloId },
    select: {
      id: true,
      enunciado: true,
      alternativas: { select: { id: true, texto: true } },
    },
  })

  return embaralhar(questoes).map((questao) => ({
    id: questao.id,
    enunciado: questao.enunciado,
    alternativas: embaralhar(questao.alternativas),
  }))
}

// Gabarito do micromódulo (isCorreta). Nunca deve ser enviado ao cliente.
export async function carregarGabarito(micromoduloId: string) {
  return prisma.questao.findMany({
    where: { micromoduloId },
    select: { id: true, alternativas: { select: { id: true, isCorreta: true } } },
  })
}

type QuestaoGabarito = Awaited<ReturnType<typeof carregarGabarito>>[number]

// Valida que cada alternativa pertence à sua questão e que a questão é do micromódulo.
export function validarRespostas(respostas: RespostaEnviada[], gabarito: QuestaoGabarito[]) {
  const porId = new Map(gabarito.map((questao) => [questao.id, questao]))

  for (const resposta of respostas) {
    const questao = porId.get(resposta.questaoId)
    if (!questao) throw badRequest('Há resposta para uma questão que não pertence ao micromódulo.')
    if (!questao.alternativas.some((a) => a.id === resposta.alternativaId)) {
      throw badRequest('A alternativa escolhida não pertence à questão respondida.')
    }
  }
}

// Valida que as respostas cobrem todas as questões; devolve acertos, total e a nota (0–100).
export function corrigir(respostas: RespostaEnviada[], gabarito: QuestaoGabarito[]) {
  if (gabarito.length === 0) {
    throw badRequest('O micromódulo não possui questões cadastradas.')
  }

  if (respostas.length !== gabarito.length) {
    throw badRequest('Responda todas as questões.')
  }

  validarRespostas(respostas, gabarito)

  const porId = new Map(gabarito.map((questao) => [questao.id, questao]))

  const acertos = respostas.reduce((total, resposta) => {
    const questao = porId.get(resposta.questaoId)!
    const correta = questao.alternativas.find((a) => a.isCorreta)
    return correta && correta.id === resposta.alternativaId ? total + 1 : total
  }, 0)

  const total = gabarito.length
  const nota = Math.round((acertos / total) * 10000) / 100

  return { acertos, total, nota }
}

// RF03 — o diagnóstico vem antes do conteúdo e da avaliação final. Fica pendente
// se o micromódulo tem diagnóstico configurado e o participante ainda não o fez.
export async function diagnosticoPendente(identidadeId: string, micromoduloId: string) {
  const diagnostico = await prisma.avaliacao.findUnique({
    where: { micromoduloId_tipo: { micromoduloId, tipo: 'DIAGNOSTICO' } },
    select: { id: true },
  })
  if (!diagnostico) return false

  const concluida = await prisma.tentativa.findFirst({
    where: { identidadeLongitudinalId: identidadeId, avaliacaoId: diagnostico.id, status: 'CONCLUIDA' },
    select: { id: true },
  })
  return concluida === null
}

// Persiste uma tentativa concluída com suas respostas: conclui a tentativa em
// andamento, se houver, ou cria uma já concluída (sem evento de início, o tempo
// fica desconhecido). Dois envios simultâneos calculam o mesmo número de
// tentativa ou concluem a mesma; o segundo vira 409 com a mensagem informada.
export async function registrarTentativa(params: {
  identidadeId: string
  avaliacaoId: string
  numeroTentativa: number
  nota: number
  respostas: RespostaEnviada[]
  mensagemConflito: string
}) {
  try {
    await prisma.$transaction(async (tx) => {
      const emAndamento = await tx.tentativa.findFirst({
        where: {
          identidadeLongitudinalId: params.identidadeId,
          avaliacaoId: params.avaliacaoId,
          status: 'EM_ANDAMENTO',
        },
        select: {
          id: true,
          eventos: { orderBy: { dataHora: 'desc' }, take: 1, select: { tipo: true } },
        },
      })
      if (emAndamento?.eventos[0]?.tipo === 'PAUSA') {
        throw conflict('Retome a tentativa antes de enviar as respostas.')
      }

      const dataRealizacao = new Date()
      const conclusao = { status: 'CONCLUIDA', nota: params.nota, dataRealizacao }
      let tentativa: { id: string }

      if (emAndamento) {
        const { count } = await tx.tentativa.updateMany({
          where: { id: emAndamento.id, status: 'EM_ANDAMENTO' },
          data: conclusao,
        })
        if (count === 0) throw conflict(params.mensagemConflito)
        await tx.resposta.deleteMany({ where: { tentativaId: emAndamento.id } })
        tentativa = emAndamento
      } else {
        tentativa = await tx.tentativa.create({
          data: {
            identidadeLongitudinalId: params.identidadeId,
            avaliacaoId: params.avaliacaoId,
            numeroTentativa: params.numeroTentativa,
            ...conclusao,
          },
        })
      }

      await tx.eventoTentativa.create({
        data: { tentativaId: tentativa.id, tipo: 'CONCLUSAO', dataHora: dataRealizacao },
      })

      await tx.resposta.createMany({
        data: params.respostas.map((resposta) => ({
          tentativaId: tentativa.id,
          questaoId: resposta.questaoId,
          alternativaId: resposta.alternativaId,
        })),
      })
    })
  } catch (error) {
    if (temCodigoPrisma(error, 'P2002')) throw conflict(params.mensagemConflito)
    throw error
  }
}
