import { prisma } from '../lib/prisma.js'
import type { Prisma } from '../generated/prisma/client.js'
import type { ValorCelula } from '../lib/csv.js'
import { diaSeguinte, inicioDoDiaBrasilia, isoBrasilia } from '../lib/fusoHorario.js'
import type { ExportacaoQuery } from '../schemas/exportacao.schemas.js'

export interface ConjuntoExportado {
  colunas: readonly string[]
  linhas: Record<string, ValorCelula>[]
}

// RF11/RF17 — o participante é identificado apenas pelo pseudônimo. Nome, e-mail,
// CPF e telefone nunca são lidos aqui. Instituição e contexto livre também ficam
// de fora: são textos digitados pelo participante e podem identificá-lo.
const identidadeExportada = {
  select: {
    identificadorPseudonimo: true,
    participante: {
      select: {
        categoria: true,
        estado: true,
        municipio: true,
        redeEnsino: true,
        nivelAtuacao: true,
        nivelEnsino: true,
        tempoExperiencia: true,
        perfilComunidade: true,
      },
    },
  },
} as const

type IdentidadeExportada = Prisma.IdentidadeLongitudinalGetPayload<typeof identidadeExportada>

const colunasPerfil = [
  'pseudonimo',
  'categoria',
  'estado',
  'municipio',
  'rede_ensino',
  'nivel_atuacao',
  'nivel_ensino',
  'tempo_experiencia',
  'perfil_comunidade',
] as const

function perfil({ identificadorPseudonimo, participante }: IdentidadeExportada) {
  return {
    pseudonimo: identificadorPseudonimo,
    categoria: participante.categoria,
    estado: participante.estado,
    municipio: participante.municipio,
    rede_ensino: participante.redeEnsino,
    nivel_atuacao: participante.nivelAtuacao,
    nivel_ensino: participante.nivelEnsino,
    tempo_experiencia: participante.tempoExperiencia,
    perfil_comunidade: participante.perfilComunidade,
  }
}

const numero = (valor: Prisma.Decimal | null) => (valor === null ? null : Number(valor))
const dataIso = (valor: Date | null) => (valor ? isoBrasilia(valor) : null)

// Só tentativas concluídas: as em andamento têm respostas parciais e ainda
// não têm nota. As datas do filtro são dias inteiros no horário de Brasília:
// 'de' a partir de 00:00 e 'ate' até o fim do dia.
function filtroTentativas({ micromoduloId, de, ate }: ExportacaoQuery): Prisma.TentativaWhereInput {
  const periodo: Prisma.DateTimeNullableFilter = {}
  if (de) periodo.gte = inicioDoDiaBrasilia(de)
  if (ate) periodo.lt = inicioDoDiaBrasilia(diaSeguinte(ate))

  return {
    status: 'CONCLUIDA',
    ...(micromoduloId ? { avaliacao: { micromoduloId } } : {}),
    ...(de || ate ? { dataRealizacao: periodo } : {}),
  }
}

// RF18 — acertos e erros por questão, em cada tentativa.
export async function exportarRespostas(filtros: ExportacaoQuery): Promise<ConjuntoExportado> {
  const respostas = await prisma.resposta.findMany({
    where: { tentativa: filtroTentativas(filtros) },
    orderBy: [{ tentativa: { dataRealizacao: 'asc' } }, { questaoId: 'asc' }],
    select: {
      questaoId: true,
      alternativaId: true,
      alternativa: { select: { isCorreta: true } },
      questao: { select: { unidadeConteudo: { select: { id: true, ordem: true } } } },
      tentativa: {
        select: {
          numeroTentativa: true,
          status: true,
          dataRealizacao: true,
          identidade: identidadeExportada,
          avaliacao: { select: { tipo: true, micromodulo: { select: { id: true, titulo: true } } } },
        },
      },
    },
  })

  return {
    colunas: [
      ...colunasPerfil,
      'micromodulo_id',
      'micromodulo_titulo',
      'tipo_avaliacao',
      'numero_tentativa',
      'status_tentativa',
      'data_realizacao',
      'questao_id',
      'unidade_conteudo_id',
      'unidade_ordem',
      'alternativa_id',
      'acertou',
    ],
    linhas: respostas.map(({ tentativa, ...resposta }) => ({
      ...perfil(tentativa.identidade),
      micromodulo_id: tentativa.avaliacao.micromodulo.id,
      micromodulo_titulo: tentativa.avaliacao.micromodulo.titulo,
      tipo_avaliacao: tentativa.avaliacao.tipo,
      numero_tentativa: tentativa.numeroTentativa,
      status_tentativa: tentativa.status,
      data_realizacao: dataIso(tentativa.dataRealizacao),
      questao_id: resposta.questaoId,
      unidade_conteudo_id: resposta.questao.unidadeConteudo?.id ?? null,
      unidade_ordem: resposta.questao.unidadeConteudo?.ordem ?? null,
      alternativa_id: resposta.alternativaId,
      acertou: resposta.alternativa.isCorreta,
    })),
  }
}

// RF18 — tempo de realização, sem contar as pausas. Sem início ou conclusão
// registrados, o tempo é desconhecido.
function tempoEmSegundos(eventos: { tipo: string; dataHora: Date }[]) {
  const registrou = (tipo: string) => eventos.some((evento) => evento.tipo === tipo)
  if (!registrou('INICIO') || !registrou('CONCLUSAO')) return null

  let total = 0
  let desde: Date | null = null
  for (const { tipo, dataHora } of eventos) {
    if (tipo === 'INICIO' || tipo === 'RETOMADA') {
      desde = dataHora
    } else if (desde) {
      total += dataHora.getTime() - desde.getTime()
      desde = null
    }
  }
  return Math.round(total / 1000)
}

// RF18 — desempenho e tempos de cada tentativa do diagnóstico e da avaliação final.
export async function exportarTentativas(filtros: ExportacaoQuery): Promise<ConjuntoExportado> {
  const tentativas = await prisma.tentativa.findMany({
    where: filtroTentativas(filtros),
    orderBy: [{ dataRealizacao: 'asc' }, { numeroTentativa: 'asc' }],
    select: {
      numeroTentativa: true,
      status: true,
      nota: true,
      dataRealizacao: true,
      identidade: identidadeExportada,
      avaliacao: { select: { tipo: true, micromodulo: { select: { id: true, titulo: true } } } },
      respostas: { select: { alternativa: { select: { isCorreta: true } } } },
      eventos: { orderBy: { dataHora: 'asc' }, select: { tipo: true, dataHora: true } },
    },
  })

  return {
    colunas: [
      ...colunasPerfil,
      'micromodulo_id',
      'micromodulo_titulo',
      'tipo_avaliacao',
      'numero_tentativa',
      'status_tentativa',
      'nota',
      'data_realizacao',
      'data_inicio',
      'data_conclusao',
      'quantidade_pausas',
      'tempo_segundos',
      'questoes_respondidas',
      'acertos',
    ],
    linhas: tentativas.map((tentativa) => ({
      ...perfil(tentativa.identidade),
      micromodulo_id: tentativa.avaliacao.micromodulo.id,
      micromodulo_titulo: tentativa.avaliacao.micromodulo.titulo,
      tipo_avaliacao: tentativa.avaliacao.tipo,
      numero_tentativa: tentativa.numeroTentativa,
      status_tentativa: tentativa.status,
      nota: numero(tentativa.nota),
      data_realizacao: dataIso(tentativa.dataRealizacao),
      data_inicio: dataIso(
        tentativa.eventos.find((evento) => evento.tipo === 'INICIO')?.dataHora ?? null,
      ),
      data_conclusao: dataIso(
        tentativa.eventos.find((evento) => evento.tipo === 'CONCLUSAO')?.dataHora ?? null,
      ),
      quantidade_pausas: tentativa.eventos.filter((evento) => evento.tipo === 'PAUSA').length,
      tempo_segundos: tempoEmSegundos(tentativa.eventos),
      questoes_respondidas: tentativa.respostas.length,
      acertos: tentativa.respostas.filter((resposta) => resposta.alternativa.isCorreta).length,
    })),
  }
}

// RF15/RF18 — respostas da atividade prática. Uma linha por participante e
// pergunta, com a alternativa escolhida e se ela era a correta.
export async function exportarAtividades(filtros: ExportacaoQuery): Promise<ConjuntoExportado> {
  const { micromoduloId, de, ate } = filtros
  const periodo: Prisma.DateTimeNullableFilter = {}
  if (de) periodo.gte = inicioDoDiaBrasilia(de)
  if (ate) periodo.lt = inicioDoDiaBrasilia(diaSeguinte(ate))

  const respostas = await prisma.respostaAtividade.findMany({
    where: {
      ...(micromoduloId ? { pergunta: { atividade: { micromoduloId } } } : {}),
      ...(de || ate ? { dataResposta: periodo } : {}),
    },
    orderBy: { dataResposta: 'asc' },
    select: {
      dataResposta: true,
      identidade: identidadeExportada,
      pergunta: {
        select: {
          id: true,
          ordem: true,
          atividade: {
            select: { obrigatoria: true, micromodulo: { select: { id: true, titulo: true } } },
          },
        },
      },
      alternativa: { select: { id: true, texto: true, isCorreta: true } },
    },
  })

  return {
    colunas: [
      ...colunasPerfil,
      'micromodulo_id',
      'micromodulo_titulo',
      'atividade_obrigatoria',
      'pergunta_id',
      'pergunta_ordem',
      'alternativa_id',
      'alternativa_texto',
      'acertou',
      'data_resposta',
    ],
    linhas: respostas.map((resposta) => ({
      ...perfil(resposta.identidade),
      micromodulo_id: resposta.pergunta.atividade.micromodulo.id,
      micromodulo_titulo: resposta.pergunta.atividade.micromodulo.titulo,
      atividade_obrigatoria: resposta.pergunta.atividade.obrigatoria,
      pergunta_id: resposta.pergunta.id,
      pergunta_ordem: resposta.pergunta.ordem,
      alternativa_id: resposta.alternativa.id,
      alternativa_texto: resposta.alternativa.texto,
      acertou: resposta.alternativa.isCorreta,
      data_resposta: dataIso(resposta.dataResposta),
    })),
  }
}

interface ResultadoParcial {
  identidadeId: string
  micromoduloId: string
  percentualProgresso: number | null
  concluido: boolean | null
  notaDiagnostico: number | null
  notasFinais: { numero: number; nota: number | null }[]
  certificado: { tipo: string; dataEmissao: Date } | null
}

// Visão consolidada por participante e micromódulo: progresso, diagnóstico x
// avaliação final e certificado. Considera apenas tentativas concluídas.
export async function exportarResultados({ micromoduloId }: ExportacaoQuery): Promise<ConjuntoExportado> {
  const doMicromodulo = micromoduloId ? { micromoduloId } : {}

  const [progressos, tentativas, certificados] = await Promise.all([
    prisma.progressoUsuario.findMany({
      where: doMicromodulo,
      select: {
        identidadeLongitudinalId: true,
        micromoduloId: true,
        percentualProgresso: true,
        concluido: true,
      },
    }),
    prisma.tentativa.findMany({
      where: { status: 'CONCLUIDA', ...(micromoduloId ? { avaliacao: { micromoduloId } } : {}) },
      select: {
        identidadeLongitudinalId: true,
        numeroTentativa: true,
        nota: true,
        avaliacao: { select: { tipo: true, micromoduloId: true } },
      },
    }),
    prisma.certificado.findMany({
      where: doMicromodulo,
      select: { participanteUsuarioId: true, micromoduloId: true, tipo: true, dataEmissao: true },
    }),
  ])

  // O certificado aponta para o participante; a ligação com o pseudônimo é feita
  // aqui e não é exportada.
  const identidades = await prisma.identidadeLongitudinal.findMany({
    where: {
      OR: [
        {
          id: {
            in: [
              ...progressos.map((p) => p.identidadeLongitudinalId),
              ...tentativas.map((t) => t.identidadeLongitudinalId),
            ],
          },
        },
        { participanteUsuarioId: { in: certificados.map((c) => c.participanteUsuarioId) } },
      ],
    },
    select: { id: true, participanteUsuarioId: true, ...identidadeExportada.select },
  })
  const identidadePorId = new Map(identidades.map((identidade) => [identidade.id, identidade]))
  const identidadePorParticipante = new Map(
    identidades.map((identidade) => [identidade.participanteUsuarioId, identidade.id]),
  )

  const resultados = new Map<string, ResultadoParcial>()
  const resultado = (identidadeId: string, idMicromodulo: string) => {
    const chave = `${identidadeId}|${idMicromodulo}`
    let atual = resultados.get(chave)
    if (!atual) {
      atual = {
        identidadeId,
        micromoduloId: idMicromodulo,
        percentualProgresso: null,
        concluido: null,
        notaDiagnostico: null,
        notasFinais: [],
        certificado: null,
      }
      resultados.set(chave, atual)
    }
    return atual
  }

  for (const progresso of progressos) {
    const atual = resultado(progresso.identidadeLongitudinalId, progresso.micromoduloId)
    atual.percentualProgresso = progresso.percentualProgresso
    atual.concluido = progresso.concluido
  }

  for (const tentativa of tentativas) {
    const atual = resultado(tentativa.identidadeLongitudinalId, tentativa.avaliacao.micromoduloId)
    if (tentativa.avaliacao.tipo === 'DIAGNOSTICO') {
      atual.notaDiagnostico = numero(tentativa.nota)
    } else {
      atual.notasFinais.push({ numero: tentativa.numeroTentativa, nota: numero(tentativa.nota) })
    }
  }

  for (const certificado of certificados) {
    const identidadeId = identidadePorParticipante.get(certificado.participanteUsuarioId)
    if (!identidadeId) continue
    resultado(identidadeId, certificado.micromoduloId).certificado = {
      tipo: certificado.tipo,
      dataEmissao: certificado.dataEmissao,
    }
  }

  const micromodulos = await prisma.micromodulo.findMany({
    where: { id: { in: [...new Set([...resultados.values()].map((r) => r.micromoduloId))] } },
    select: { id: true, titulo: true },
  })
  const tituloPorId = new Map(micromodulos.map((m) => [m.id, m.titulo]))

  const linhas = [...resultados.values()].map((atual) => {
    const notas = atual.notasFinais.map((final) => final.nota).filter((nota) => nota !== null)
    const primeira = atual.notasFinais.find((final) => final.numero === 1)

    return {
      ...perfil(identidadePorId.get(atual.identidadeId)!),
      micromodulo_id: atual.micromoduloId,
      micromodulo_titulo: tituloPorId.get(atual.micromoduloId) ?? null,
      percentual_progresso: atual.percentualProgresso,
      concluido: atual.concluido,
      nota_diagnostico: atual.notaDiagnostico,
      tentativas_avaliacao_final: atual.notasFinais.length,
      nota_primeira_tentativa_final: primeira?.nota ?? null,
      melhor_nota_final: notas.length > 0 ? Math.max(...notas) : null,
      tipo_certificado: atual.certificado?.tipo ?? null,
      data_certificado: dataIso(atual.certificado?.dataEmissao ?? null),
    }
  })

  linhas.sort(
    (a, b) =>
      a.pseudonimo.localeCompare(b.pseudonimo) ||
      String(a.micromodulo_titulo).localeCompare(String(b.micromodulo_titulo)),
  )

  return {
    colunas: [
      ...colunasPerfil,
      'micromodulo_id',
      'micromodulo_titulo',
      'percentual_progresso',
      'concluido',
      'nota_diagnostico',
      'tentativas_avaliacao_final',
      'nota_primeira_tentativa_final',
      'melhor_nota_final',
      'tipo_certificado',
      'data_certificado',
    ],
    linhas,
  }
}
