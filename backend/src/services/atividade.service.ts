import { prisma } from '../lib/prisma.js'
import { buscarIdentidadePorParticipante } from './identidadeLongitudinal.service.js'
import { exigirMicromoduloPublicado } from './editorial.service.js'
import { diagnosticoPendente } from './avaliacoes.shared.js'
import { atualizarProgresso, calcularProgresso } from './progresso.service.js'
import { badRequest, conflict, forbidden, notFound } from '../errors/app-error.js'
import type { ResponderAtividadeInput, SalvarAtividadeInput } from '../schemas/atividade.schemas.js'

// Garante que quem acessa é participante (tem identidade longitudinal).
async function exigirIdentidade(usuarioId: string) {
  const identidade = await buscarIdentidadePorParticipante(usuarioId)
  if (!identidade) throw forbidden('Somente participantes respondem à atividade.')
  return identidade
}

const perguntasComGabarito = {
  orderBy: { ordem: 'asc' },
  select: {
    id: true,
    ordem: true,
    enunciado: true,
    alternativas: {
      orderBy: { id: 'asc' },
      select: { id: true, texto: true, isCorreta: true, feedback: true },
    },
  },
} as const

// Carrega a atividade do micromódulo (0 ou 1), com as perguntas em ordem.
// 404 se o micromódulo não existir ou não tiver atividade.
async function carregarAtividade(micromoduloId: string) {
  const micromodulo = await prisma.micromodulo.findUnique({
    where: { id: micromoduloId },
    select: { id: true },
  })
  if (!micromodulo) throw notFound('Micromódulo não encontrado.')

  const atividade = await prisma.atividade.findUnique({
    where: { micromoduloId },
    select: {
      id: true,
      enunciado: true,
      mensagemConclusao: true,
      obrigatoria: true,
      perguntas: perguntasComGabarito,
    },
  })
  if (!atividade) throw notFound('Este micromódulo não possui atividade.')

  return atividade
}

function temCodigoPrisma(error: unknown, codigo: string) {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === codigo
}

// Respostas do participante nas perguntas desta atividade.
async function respostasDaAtividade(identidadeId: string, atividadeId: string) {
  return prisma.respostaAtividade.findMany({
    where: { identidadeLongitudinalId: identidadeId, pergunta: { atividadeId } },
    select: {
      perguntaId: true,
      alternativaId: true,
      feedbackGerado: true,
      dataResposta: true,
    },
  })
}

// RF15 — a atividade fecha o conteúdo: fica liberada depois do diagnóstico
// (quando configurado) e da conclusão de todas as unidades do micromódulo.
async function verificarRequisitos(identidadeId: string, micromoduloId: string) {
  const diagnosticoRealizado = !(await diagnosticoPendente(identidadeId, micromoduloId))
  const progresso = await calcularProgresso(identidadeId, micromoduloId)
  const unidadesConcluidas =
    progresso.totalUnidades > 0 && progresso.unidadesConcluidas === progresso.totalUnidades
  return { diagnosticoRealizado, unidadesConcluidas }
}

// Apresenta a atividade e, para cada pergunta já respondida, a escolha e o feedback.
export async function obterAtividade(usuarioId: string, micromoduloId: string) {
  const identidade = await exigirIdentidade(usuarioId)
  await exigirMicromoduloPublicado(micromoduloId)
  const atividade = await carregarAtividade(micromoduloId)

  const respostas = await respostasDaAtividade(identidade.id, atividade.id)
  const porPergunta = new Map(respostas.map((resposta) => [resposta.perguntaId, resposta]))
  const requisitos = await verificarRequisitos(identidade.id, micromoduloId)
  const concluida = respostas.length === atividade.perguntas.length

  return {
    atividade: {
      enunciado: atividade.enunciado,
      obrigatoria: atividade.obrigatoria,
      // A mensagem de fechamento só aparece depois de responder tudo.
      mensagemConclusao: concluida ? atividade.mensagemConclusao : null,
      perguntas: atividade.perguntas.map((pergunta) => {
        const resposta = porPergunta.get(pergunta.id)
        return {
          id: pergunta.id,
          ordem: pergunta.ordem,
          enunciado: pergunta.enunciado,
          // Sem isCorreta nem feedback: o gabarito só sai depois da escolha.
          alternativas: pergunta.alternativas.map(({ id, texto }) => ({ id, texto })),
          resposta: resposta
            ? {
                alternativaId: resposta.alternativaId,
                feedbackGerado: resposta.feedbackGerado,
                dataResposta: resposta.dataResposta,
                acertou:
                  pergunta.alternativas.find((a) => a.id === resposta.alternativaId)?.isCorreta ??
                  false,
              }
            : null,
        }
      }),
    },
    requisitos,
    liberada: requisitos.diagnosticoRealizado && requisitos.unidadesConcluidas,
    concluida,
  }
}

// Registra (ou troca) a resposta de uma pergunta e devolve o feedback imediato.
// A atividade é formativa: o participante pode revisar a escolha e reenviar.
export async function responderAtividade(
  usuarioId: string,
  micromoduloId: string,
  input: ResponderAtividadeInput,
) {
  const identidade = await exigirIdentidade(usuarioId)
  await exigirMicromoduloPublicado(micromoduloId)
  const atividade = await carregarAtividade(micromoduloId)

  const requisitos = await verificarRequisitos(identidade.id, micromoduloId)
  if (!requisitos.diagnosticoRealizado) {
    throw conflict('Realize o diagnóstico do micromódulo antes da atividade.')
  }
  if (!requisitos.unidadesConcluidas) {
    throw conflict('Conclua as unidades de conteúdo antes da atividade.')
  }

  // Pergunta e alternativa precisam ser desta atividade: id de outra vira 400, não 500.
  const pergunta = atividade.perguntas.find((p) => p.id === input.perguntaId)
  if (!pergunta) {
    throw badRequest('A pergunta informada não pertence a esta atividade.')
  }
  const escolhida = pergunta.alternativas.find((a) => a.id === input.alternativaId)
  if (!escolhida) {
    throw badRequest('A alternativa escolhida não pertence a esta pergunta.')
  }

  const feedbackGerado = escolhida.feedback
  const dataResposta = new Date()
  const chave = {
    perguntaId: pergunta.id,
    identidadeLongitudinalId: identidade.id,
  }
  const dados = { alternativaId: escolhida.id, feedbackGerado, dataResposta }

  const jaRespondida = await prisma.respostaAtividade.findUnique({
    where: { perguntaId_identidadeLongitudinalId: chave },
    select: { id: true },
  })

  try {
    await prisma.respostaAtividade.upsert({
      where: { perguntaId_identidadeLongitudinalId: chave },
      create: { ...chave, ...dados },
      update: dados,
    })
  } catch (error) {
    // Dois envios simultâneos tentam criar a mesma resposta; o segundo vira atualização.
    if (!temCodigoPrisma(error, 'P2002')) throw error
    await prisma.respostaAtividade.update({
      where: { perguntaId_identidadeLongitudinalId: chave },
      data: dados,
    })
  }

  const respondidas = await prisma.respostaAtividade.count({
    where: { identidadeLongitudinalId: identidade.id, pergunta: { atividadeId: atividade.id } },
  })
  const concluida = respondidas === atividade.perguntas.length

  // RF15 — com todas as perguntas respondidas, o micromódulo pode passar a concluído.
  await atualizarProgresso(identidade.id, micromoduloId)

  // O acerto volta para o participante saber como foi, mas não é condição de
  // conclusão: a atividade é exercício formativo, não uma quarta avaliação.
  return {
    feedbackGerado,
    acertou: escolhida.isCorreta,
    dataResposta,
    atualizado: Boolean(jaRespondida),
    atividadeConcluida: concluida,
    mensagemConclusao: concluida ? atividade.mensagemConclusao : null,
  }
}

const camposEdicao = {
  id: true,
  micromoduloId: true,
  enunciado: true,
  mensagemConclusao: true,
  obrigatoria: true,
  perguntas: perguntasComGabarito,
} as const

async function buscarParaEdicao(micromoduloId: string) {
  return prisma.atividade.findUnique({ where: { micromoduloId }, select: camposEdicao })
}

async function contarRespostas(atividadeId: string) {
  return prisma.respostaAtividade.count({ where: { pergunta: { atividadeId } } })
}

// RF15 — atividade na visão de autores e administradores, com gabarito e feedbacks.
export async function obterAtividadeParaEdicao(micromoduloId: string) {
  await carregarAtividade(micromoduloId)
  const atividade = (await buscarParaEdicao(micromoduloId))!
  return { ...atividade, possuiRespostas: (await contarRespostas(atividade.id)) > 0 }
}

// RF15 — cria ou altera a atividade (zero ou uma por micromódulo). As respostas são
// dados de pesquisa, por isso uma atividade já respondida não muda. Com participantes
// em andamento, uma atividade nova mudaria a condição de conclusão no meio do percurso.
export async function salvarAtividade(micromoduloId: string, input: SalvarAtividadeInput) {
  const existente = await buscarParaEdicao(micromoduloId)

  if (existente && (await contarRespostas(existente.id)) > 0) {
    throw conflict('A atividade já foi respondida por participantes e não pode ser alterada.')
  }

  if (!existente) {
    const emAndamento = await prisma.progressoUsuario.count({ where: { micromoduloId } })
    if (emAndamento > 0) {
      throw conflict(
        'O micromódulo já tem participantes em andamento e não pode receber uma atividade.',
      )
    }
  }

  // As perguntas são substituídas por inteiro, como no banco de questões: a
  // atividade nunca fica com sobra da versão anterior. Só chega aqui atividade
  // sem resposta, então nada de participante se perde.
  const perguntas = {
    create: input.perguntas.map((pergunta, indice) => ({
      ordem: indice + 1,
      enunciado: pergunta.enunciado,
      alternativas: { create: pergunta.alternativas },
    })),
  }
  const dados = {
    enunciado: input.enunciado,
    mensagemConclusao: input.mensagemConclusao ?? null,
  }

  try {
    const salva = await prisma.$transaction(async (tx) => {
      if (existente) {
        await tx.perguntaAtividade.deleteMany({ where: { atividadeId: existente.id } })
      }

      return tx.atividade.upsert({
        where: { micromoduloId },
        create: { micromoduloId, ...dados, perguntas },
        update: { ...dados, perguntas },
        select: camposEdicao,
      })
    })
    return { criada: !existente, atividade: { ...salva, possuiRespostas: false } }
  } catch (error) {
    if (temCodigoPrisma(error, 'P2002')) {
      throw conflict('O micromódulo já possui uma atividade.')
    }
    throw error
  }
}

// O cascade do banco apagaria as respostas dos participantes, por isso a exclusão é
// recusada quando elas existem.
export async function removerAtividade(micromoduloId: string) {
  const atividade = await carregarAtividade(micromoduloId)
  if ((await contarRespostas(atividade.id)) > 0) {
    throw conflict('A atividade já foi respondida por participantes e não pode ser excluída.')
  }

  await prisma.atividade.delete({ where: { id: atividade.id } })
}
