import { beforeEach, describe, expect, it } from 'vitest'
import { get, post, put } from './helpers/api.js'
import {
  criarAdmin,
  criarAutor,
  criarMicromoduloPublicado,
  criarParticipante,
  prisma,
  type UsuarioDeTeste,
} from './helpers/banco.js'

const alternativas = [
  { texto: 'Certa', isCorreta: true },
  { texto: 'Errada', isCorreta: false },
]

describe('Questão ligada à unidade de conteúdo (RF18)', () => {
  let autor: UsuarioDeTeste
  let micromoduloId: string
  let unidadeId: string

  beforeEach(async () => {
    autor = await criarAutor()
    const micro = await criarMicromoduloPublicado(autor.id)
    micromoduloId = micro.id
    unidadeId = (await prisma.unidadeConteudo.findFirstOrThrow({ where: { micromoduloId } })).id
  })

  it('cria e altera a questão com ou sem unidade', async () => {
    const rota = `/micromodulos/${micromoduloId}/questoes`
    const criada = await post(rota, autor.token, {
      enunciado: 'Q',
      unidadeConteudoId: unidadeId,
      alternativas,
    })
    expect(criada.status).toBe(201)
    expect(criada.body.unidadeConteudoId).toBe(unidadeId)

    const alterada = await put(`${rota}/${criada.body.id}`, autor.token, {
      enunciado: 'Q',
      unidadeConteudoId: null,
      alternativas,
    })
    expect(alterada.body.unidadeConteudoId).toBeNull()

    const semCampo = await post(rota, autor.token, { enunciado: 'Q2', alternativas })
    expect(semCampo.body.unidadeConteudoId).toBeNull()
  })

  it('recusa unidade de outro micromódulo', async () => {
    const outro = await criarMicromoduloPublicado(autor.id)
    const unidadeDeOutro = await prisma.unidadeConteudo.findFirstOrThrow({
      where: { micromoduloId: outro.id },
    })

    const r = await post(`/micromodulos/${micromoduloId}/questoes`, autor.token, {
      enunciado: 'Q',
      unidadeConteudoId: unidadeDeOutro.id,
      alternativas,
    })

    expect(r.status).toBe(400)
  })

  it('excluir a unidade deixa a questão sem unidade', async () => {
    const { body } = await post(`/micromodulos/${micromoduloId}/questoes`, autor.token, {
      enunciado: 'Q',
      unidadeConteudoId: unidadeId,
      alternativas,
    })

    await prisma.unidadeConteudo.delete({ where: { id: unidadeId } })

    const questao = await prisma.questao.findUniqueOrThrow({ where: { id: body.id } })
    expect(questao.unidadeConteudoId).toBeNull()
  })
})

describe('Resultado do participante (RF18/TL12)', () => {
  let participante: UsuarioDeTeste
  let identidadeId: string
  let micromoduloId: string
  let unidades: { id: string; ordem: number }[]
  let questoes: { id: string; certa: string; errada: string }[]
  let diagnosticoId: string
  let finalId: string

  // Tentativa concluída; `acertos` diz, por questão, se a resposta foi a certa.
  async function tentativa(
    avaliacaoId: string,
    numeroTentativa: number,
    acertos: boolean[],
    status = 'CONCLUIDA',
  ) {
    const nota = Math.round((acertos.filter(Boolean).length / acertos.length) * 10000) / 100
    await prisma.tentativa.create({
      data: {
        identidadeLongitudinalId: identidadeId,
        avaliacaoId,
        numeroTentativa,
        status,
        nota: status === 'CONCLUIDA' ? nota : null,
        dataRealizacao: status === 'CONCLUIDA' ? new Date() : null,
        respostas: {
          create: questoes.map((q, i) => ({
            questaoId: q.id,
            alternativaId: acertos[i] ? q.certa : q.errada,
          })),
        },
      },
    })
  }

  const resultado = () => get(`/micromodulos/${micromoduloId}/resultado`, participante.token)

  // Duas unidades e três questões: a 1ª avalia a unidade 1, a 2ª a unidade 2 e a 3ª
  // não tem unidade.
  beforeEach(async () => {
    participante = await criarParticipante()
    await prisma.participante.create({
      data: {
        usuarioId: participante.id,
        cpf: '12345678901',
        categoria: 'OUTRO',
        estado: 'PR',
        municipio: 'X',
      },
    })
    identidadeId = (
      await prisma.identidadeLongitudinal.create({
        data: { participanteUsuarioId: participante.id, identificadorPseudonimo: 'P-1' },
      })
    ).id

    const micro = await criarMicromoduloPublicado(undefined, 'Prompts')
    micromoduloId = micro.id
    await prisma.unidadeConteudo.create({
      data: { micromoduloId, tipoConteudo: 'TEXTO', ordem: 2, conteudoTexto: 'Mais' },
    })
    unidades = await prisma.unidadeConteudo.findMany({
      where: { micromoduloId },
      orderBy: { ordem: 'asc' },
      select: { id: true, ordem: true },
    })

    questoes = []
    for (const [i, unidade] of [unidades[0], unidades[1], null].entries()) {
      const q = await prisma.questao.create({
        data: {
          micromoduloId,
          enunciado: `Questão ${i + 1}`,
          unidadeConteudoId: unidade?.id ?? null,
          alternativas: { create: alternativas },
        },
        include: { alternativas: true },
      })
      questoes.push({
        id: q.id,
        certa: q.alternativas.find((a) => a.isCorreta)!.id,
        errada: q.alternativas.find((a) => !a.isCorreta)!.id,
      })
    }
    // Ordem estável: a mesma das questões no resultado (por id).
    questoes.sort((a, b) => a.id.localeCompare(b.id))

    diagnosticoId = (
      await prisma.avaliacao.create({ data: { micromoduloId, tipo: 'DIAGNOSTICO' } })
    ).id
    finalId = (await prisma.avaliacao.create({ data: { micromoduloId, tipo: 'AVALIACAO_FINAL' } }))
      .id
  })

  const unidadeDa = async (questaoId: string) =>
    (await prisma.questao.findUniqueOrThrow({ where: { id: questaoId } })).unidadeConteudoId

  it('compara diagnóstico e avaliação final, com acertos por conteúdo e pontos de revisão', async () => {
    // Questões na ordem do resultado: só a primeira certa no diagnóstico.
    await tentativa(diagnosticoId, 1, [true, false, false])
    await tentativa(finalId, 1, [false, false, false])
    await tentativa(finalId, 2, [true, true, false])

    const { status, body } = await resultado()

    expect(status).toBe(200)
    expect(body).toMatchObject({
      micromodulo: { id: micromoduloId, titulo: 'Prompts' },
      notaMinimaAprovacao: 60,
      diagnostico: { numeroTentativa: 1, nota: 33.33, acertos: 1, totalQuestoes: 3 },
      avaliacaoFinal: { melhorNota: 66.67, aprovado: true },
      comparacao: { notaDiagnostico: 33.33, melhorNotaAvaliacaoFinal: 66.67, diferenca: 33.34 },
      pontosDeRevisao: { baseadoEm: 'AVALIACAO_FINAL' },
    })
    expect(body.avaliacaoFinal.tentativas.map((t: { nota: number }) => t.nota)).toEqual([0, 66.67])

    // Na melhor tentativa, só a última questão (na ordem do resultado) foi errada.
    expect(body.pontosDeRevisao.questoes).toHaveLength(1)
    expect(body.pontosDeRevisao.questoes[0].questaoId).toBe(questoes[2].id)
    expect(body.pontosDeRevisao.questoes[0]).not.toHaveProperty('alternativas')

    // Acertos por unidade: soma por grupo, unidades em ordem e o grupo sem unidade ao final.
    expect(
      body.porConteudo.map((g: { unidade: { ordem: number } | null }) => g.unidade?.ordem ?? null),
    ).toEqual([1, 2, null])
    const acertosEsperados = async (indices: boolean[]) => {
      const porUnidade = new Map<string | null, number>()
      for (const [i, q] of questoes.entries()) {
        const unidade = await unidadeDa(q.id)
        porUnidade.set(unidade, (porUnidade.get(unidade) ?? 0) + (indices[i] ? 1 : 0))
      }
      return [unidades[0].id, unidades[1].id, null].map((u) => porUnidade.get(u) ?? 0)
    }
    expect(
      body.porConteudo.map((g: { acertosDiagnostico: number }) => g.acertosDiagnostico),
    ).toEqual(await acertosEsperados([true, false, false]))
    expect(
      body.porConteudo.map((g: { acertosAvaliacaoFinal: number }) => g.acertosAvaliacaoFinal),
    ).toEqual(await acertosEsperados([true, true, false]))
    expect(body.porConteudo.every((g: { totalQuestoes: number }) => g.totalQuestoes === 1)).toBe(
      true,
    )
  })

  it('sem tentativas, o resultado fica vazio', async () => {
    const { body } = await resultado()

    expect(body).toMatchObject({
      diagnostico: null,
      avaliacaoFinal: { tentativas: [], melhorNota: null, aprovado: false },
      comparacao: { notaDiagnostico: null, melhorNotaAvaliacaoFinal: null, diferenca: null },
      pontosDeRevisao: { baseadoEm: null, questoes: [] },
    })
    expect(
      body.porConteudo.every((g: { acertosDiagnostico: null }) => g.acertosDiagnostico === null),
    ).toBe(true)
  })

  it('só com o diagnóstico, os pontos de revisão vêm dele', async () => {
    await tentativa(diagnosticoId, 1, [true, false, true])

    const { body } = await resultado()

    expect(body.pontosDeRevisao.baseadoEm).toBe('DIAGNOSTICO')
    expect(body.pontosDeRevisao.questoes.map((q: { questaoId: string }) => q.questaoId)).toEqual([
      questoes[1].id,
    ])
    expect(body.comparacao.diferenca).toBeNull()
  })

  it('ignora tentativa em andamento', async () => {
    await tentativa(diagnosticoId, 1, [true, true, true])
    await tentativa(finalId, 1, [true, true, true], 'EM_ANDAMENTO')

    const { body } = await resultado()

    expect(body.avaliacaoFinal.tentativas).toEqual([])
    expect(body.pontosDeRevisao.baseadoEm).toBe('DIAGNOSTICO')
  })

  it('só o participante consulta, e só em micromódulo publicado', async () => {
    const rota = `/micromodulos/${micromoduloId}/resultado`
    expect((await get(rota)).status).toBe(401)
    expect((await get(rota, (await criarAutor()).token)).status).toBe(403)
    expect((await get(rota, (await criarAdmin()).token)).status).toBe(403)

    await prisma.micromodulo.update({ where: { id: micromoduloId }, data: { status: 'RASCUNHO' } })
    expect((await resultado()).status).toBe(404)
  })

  it('a exportação de respostas traz a unidade avaliada', async () => {
    await tentativa(diagnosticoId, 1, [true, false, false])

    const admin = await criarAdmin()
    const { body } = await get('/admin/exportacoes/respostas?formato=json', admin.token)

    const porQuestao = new Map(
      body.map((r: { questao_id: string; unidade_ordem: number | null }) => [
        r.questao_id,
        r.unidade_ordem,
      ]),
    )
    for (const q of questoes) {
      const unidadeId = await unidadeDa(q.id)
      const ordem = unidades.find((u) => u.id === unidadeId)?.ordem ?? null
      expect(porQuestao.get(q.id)).toBe(ordem)
    }
  })
})
