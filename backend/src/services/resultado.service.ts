import { prisma } from '../lib/prisma.js'
import { exigirIdentidade } from './avaliacoes.shared.js'
import { exigirMicromoduloPublicado } from './editorial.service.js'

const NOTA_MINIMA_APROVACAO = 60

type UnidadeResumo = { id: string; ordem: number } | null

type TentativaConcluida = {
  numeroTentativa: number
  nota: unknown
  dataRealizacao: Date | null
  respostas: { questaoId: string; alternativa: { isCorreta: boolean } }[]
}

const nota = (tentativa: TentativaConcluida) => Number(tentativa.nota)
const acertou = (tentativa: TentativaConcluida | null, questaoId: string) =>
  tentativa?.respostas.some((r) => r.questaoId === questaoId && r.alternativa.isCorreta) ?? false

function resumir(tentativa: TentativaConcluida) {
  return {
    numeroTentativa: tentativa.numeroTentativa,
    nota: nota(tentativa),
    acertos: tentativa.respostas.filter((r) => r.alternativa.isCorreta).length,
    totalQuestoes: tentativa.respostas.length,
    dataRealizacao: tentativa.dataRealizacao,
  }
}

// RF18/TL12 — resultado do participante no micromódulo: diagnóstico, tentativas
// da avaliação final, comparação entre os dois, acertos por unidade de conteúdo e
// pontos de revisão. Considera apenas tentativas concluídas e não revela o gabarito.
export async function obterResultado(usuarioId: string, micromoduloId: string) {
  const identidade = await exigirIdentidade(usuarioId, 'consultam o resultado')
  await exigirMicromoduloPublicado(micromoduloId)

  const [micromodulo, tentativas] = await Promise.all([
    prisma.micromodulo.findUniqueOrThrow({
      where: { id: micromoduloId },
      select: {
        id: true,
        titulo: true,
        questoes: {
          orderBy: { id: 'asc' },
          select: {
            id: true,
            enunciado: true,
            unidadeConteudo: { select: { id: true, ordem: true } },
          },
        },
      },
    }),
    prisma.tentativa.findMany({
      where: {
        identidadeLongitudinalId: identidade.id,
        status: 'CONCLUIDA',
        avaliacao: { micromoduloId },
      },
      orderBy: { numeroTentativa: 'asc' },
      select: {
        numeroTentativa: true,
        nota: true,
        dataRealizacao: true,
        avaliacao: { select: { tipo: true } },
        respostas: { select: { questaoId: true, alternativa: { select: { isCorreta: true } } } },
      },
    }),
  ])

  const diagnostico = tentativas.find((t) => t.avaliacao.tipo === 'DIAGNOSTICO') ?? null
  const finais = tentativas.filter((t) => t.avaliacao.tipo === 'AVALIACAO_FINAL')
  // A maior nota é a que vale (RF05); no empate, a primeira tentativa que a atingiu.
  const melhor = finais.reduce<TentativaConcluida | null>(
    (atual, t) => (atual === null || nota(t) > nota(atual) ? t : atual),
    null,
  )
  const melhorNota = melhor ? nota(melhor) : null

  // Questões sem unidade ficam num grupo próprio, ao final.
  const grupos = new Map<string, { unidade: UnidadeResumo; questoes: string[] }>()
  for (const questao of micromodulo.questoes) {
    const chave = questao.unidadeConteudo?.id ?? ''
    const grupo = grupos.get(chave) ?? { unidade: questao.unidadeConteudo, questoes: [] }
    grupo.questoes.push(questao.id)
    grupos.set(chave, grupo)
  }
  const porConteudo = [...grupos.values()]
    .sort((a, b) => (a.unidade?.ordem ?? Infinity) - (b.unidade?.ordem ?? Infinity))
    .map(({ unidade, questoes }) => ({
      unidade,
      totalQuestoes: questoes.length,
      acertosDiagnostico: diagnostico
        ? questoes.filter((id) => acertou(diagnostico, id)).length
        : null,
      acertosAvaliacaoFinal: melhor ? questoes.filter((id) => acertou(melhor, id)).length : null,
    }))

  // Pontos de revisão: questões erradas na melhor tentativa da avaliação final
  // ou, antes dela, no diagnóstico.
  const base = melhor ?? diagnostico
  const erradas = new Set(
    base?.respostas.filter((r) => !r.alternativa.isCorreta).map((r) => r.questaoId) ?? [],
  )

  return {
    micromodulo: { id: micromodulo.id, titulo: micromodulo.titulo },
    notaMinimaAprovacao: NOTA_MINIMA_APROVACAO,
    diagnostico: diagnostico && resumir(diagnostico),
    avaliacaoFinal: {
      tentativas: finais.map(resumir),
      melhorNota,
      aprovado: melhorNota !== null && melhorNota >= NOTA_MINIMA_APROVACAO,
    },
    comparacao: {
      notaDiagnostico: diagnostico ? nota(diagnostico) : null,
      melhorNotaAvaliacaoFinal: melhorNota,
      diferenca:
        diagnostico && melhorNota !== null
          ? Math.round((melhorNota - nota(diagnostico)) * 100) / 100
          : null,
    },
    porConteudo,
    pontosDeRevisao: {
      baseadoEm: melhor ? 'AVALIACAO_FINAL' : diagnostico ? 'DIAGNOSTICO' : null,
      questoes: micromodulo.questoes
        .filter((questao) => erradas.has(questao.id))
        .map((questao) => ({
          questaoId: questao.id,
          enunciado: questao.enunciado,
          unidade: questao.unidadeConteudo,
        })),
    },
  }
}
