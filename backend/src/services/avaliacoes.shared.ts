import { prisma } from '../lib/prisma.js'
import { embaralhar } from '../lib/embaralhar.js'
import { buscarIdentidadePorParticipante } from './identidadeLongitudinal.service.js'
import { badRequest, conflict, forbidden, notFound } from '../errors/app-error.js'

// Lógica comum ao diagnóstico e à avaliação final

type RespostaEnviada = { questaoId: string; alternativaId: string }

function temCodigoPrisma(error: unknown, codigo: string) {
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

// Valida que as respostas cobrem todas as questões e que cada alternativa pertence à sua questão; devolve acertos, total e a nota (0–100).
export function corrigir(respostas: RespostaEnviada[], gabarito: QuestaoGabarito[]) {
  if (gabarito.length === 0) {
    throw badRequest('O micromódulo não possui questões cadastradas.')
  }

  const porId = new Map(gabarito.map((questao) => [questao.id, questao]))

  if (respostas.length !== gabarito.length) {
    throw badRequest('Responda todas as questões.')
  }

  for (const resposta of respostas) {
    const questao = porId.get(resposta.questaoId)
    if (!questao) throw badRequest('Há resposta para uma questão que não pertence ao micromódulo.')
    if (!questao.alternativas.some((a) => a.id === resposta.alternativaId)) {
      throw badRequest('A alternativa escolhida não pertence à questão respondida.')
    }
  }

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

// Persiste uma tentativa concluída com suas respostas. Dois envios simultâneos
// calculam o mesmo número de tentativa; o segundo viola a restrição única do
// banco e vira 409 com a mensagem informada.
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
      const tentativa = await tx.tentativa.create({
        data: {
          identidadeLongitudinalId: params.identidadeId,
          avaliacaoId: params.avaliacaoId,
          numeroTentativa: params.numeroTentativa,
          status: 'CONCLUIDA',
          nota: params.nota,
          dataRealizacao: new Date(),
        },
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
