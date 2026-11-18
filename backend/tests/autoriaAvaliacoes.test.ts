import { describe, expect, it } from 'vitest'
import { del, get, patch, post, put } from './helpers/api.js'
import {
  criarAdmin,
  criarAutor,
  criarMicromoduloPublicado,
  criarParticipante,
  prisma,
} from './helpers/banco.js'

const questao = {
  enunciado: 'O que é um prompt?',
  alternativas: [
    { texto: 'A instrução dada ao modelo', isCorreta: true },
    { texto: 'Um tipo de vírus', isCorreta: false },
  ],
}

async function cenario() {
  const autor = await criarAutor()
  const { body: micro } = await post('/micromodulos', autor.token, {
    titulo: 'M',
    duracaoEstimadaMinutos: 15,
  })
  return { autor, micro }
}

const tiposDeAvaliacao = async (micromoduloId: string) =>
  (await prisma.avaliacao.findMany({ where: { micromoduloId }, select: { tipo: true } }))
    .map(({ tipo }) => tipo)
    .sort()

// Participante com cadastro completo e identidade longitudinal.
async function participanteCompleto() {
  const participante = await criarParticipante()
  await prisma.participante.create({
    data: {
      usuarioId: participante.id,
      cpf: '12345678901',
      categoria: 'OUTRO',
      estado: 'PR',
      municipio: 'X',
    },
  })
  const identidade = await prisma.identidadeLongitudinal.create({
    data: { participanteUsuarioId: participante.id, identificadorPseudonimo: 'P-1' },
  })
  return { ...participante, identidadeId: identidade.id }
}

describe('Avaliações do micromódulo criadas pelo autor (RF03/RF05)', () => {
  it('a primeira questão cria o diagnóstico e a avaliação final, uma única vez', async () => {
    const { autor, micro } = await cenario()
    expect(await tiposDeAvaliacao(micro.id)).toEqual([])

    await post(`/micromodulos/${micro.id}/questoes`, autor.token, questao)
    await post(`/micromodulos/${micro.id}/questoes`, autor.token, {
      ...questao,
      enunciado: 'Outra questão',
    })

    expect(await tiposDeAvaliacao(micro.id)).toEqual(['AVALIACAO_FINAL', 'DIAGNOSTICO'])
  })

  it('micromódulo feito pela API leva o participante ao diagnóstico', async () => {
    const { autor, micro } = await cenario()
    const participante = await participanteCompleto()
    await post(`/micromodulos/${micro.id}/unidades`, autor.token, {
      tipoConteudo: 'TEXTO',
      conteudoTexto: 'Conteúdo',
    })
    await post(`/micromodulos/${micro.id}/questoes`, autor.token, questao)
    await patch(`/micromodulos/${micro.id}/status`, autor.token, { status: 'PUBLICADO' })

    const r = await get(`/micromodulos/${micro.id}/diagnostico`, participante.token)
    expect(r.status).toBe(200)
    expect(r.body.jaRealizado).toBe(false)
    expect(r.body.questoes).toHaveLength(1)
  })

  it('publicar exige ao menos uma questão', async () => {
    const { autor, micro } = await cenario()
    const rota = `/micromodulos/${micro.id}/status`
    await post(`/micromodulos/${micro.id}/unidades`, autor.token, {
      tipoConteudo: 'TEXTO',
      conteudoTexto: 'Conteúdo',
    })

    const semQuestao = await patch(rota, autor.token, { status: 'PUBLICADO' })
    expect(semQuestao.status).toBe(409)
    expect(semQuestao.body.message).toMatch(/questão/)

    await post(`/micromodulos/${micro.id}/questoes`, autor.token, questao)
    expect((await patch(rota, autor.token, { status: 'PUBLICADO' })).status).toBe(200)
  })

  it('sem questões em rascunho, as avaliações deixam de existir', async () => {
    const { autor, micro } = await cenario()
    const { body: criada } = await post(`/micromodulos/${micro.id}/questoes`, autor.token, questao)

    expect((await del(`/micromodulos/${micro.id}/questoes/${criada.id}`, autor.token)).status).toBe(
      204,
    )
    expect(await tiposDeAvaliacao(micro.id)).toEqual([])
  })

  it('micromódulo publicado mantém ao menos uma questão', async () => {
    const { autor, micro } = await cenario()
    await post(`/micromodulos/${micro.id}/unidades`, autor.token, {
      tipoConteudo: 'TEXTO',
      conteudoTexto: 'Conteúdo',
    })
    const { body: primeira } = await post(
      `/micromodulos/${micro.id}/questoes`,
      autor.token,
      questao,
    )
    const { body: segunda } = await post(`/micromodulos/${micro.id}/questoes`, autor.token, {
      ...questao,
      enunciado: 'Outra questão',
    })
    await patch(`/micromodulos/${micro.id}/status`, autor.token, { status: 'PUBLICADO' })

    expect(
      (await del(`/micromodulos/${micro.id}/questoes/${primeira.id}`, autor.token)).status,
    ).toBe(204)
    expect(
      (await del(`/micromodulos/${micro.id}/questoes/${segunda.id}`, autor.token)).status,
    ).toBe(409)
    expect(await tiposDeAvaliacao(micro.id)).toEqual(['AVALIACAO_FINAL', 'DIAGNOSTICO'])
  })
})

describe('Atividade do micromódulo criada pelo autor (RF15)', () => {
  // Corpo aceito pelo PUT: ao menos uma pergunta, cada uma com 2 a 6 alternativas,
  // exatamente uma correta, sem repetição e com feedback.
  const perguntas = (primeira = 'Primeira opção') => [
    {
      enunciado: 'Pergunta da atividade',
      alternativas: [
        { texto: primeira, isCorreta: true, feedback: 'Retorno da primeira.' },
        { texto: 'Segunda opção', isCorreta: false, feedback: 'Retorno da segunda.' },
      ],
    },
  ]

  it('autor cria, consulta, altera e exclui a atividade, com histórico', async () => {
    const { autor, micro } = await cenario()
    const rota = `/micromodulos/${micro.id}/atividade`

    expect((await get(rota, autor.token)).status).toBe(404)

    const criada = await put(rota, autor.token, {
      enunciado: '  Escreva um prompt.  ',
      perguntas: perguntas(),
    })
    expect(criada.status).toBe(201)
    expect(criada.body).toMatchObject({
      enunciado: 'Escreva um prompt.',
      obrigatoria: true,
      possuiRespostas: false,
    })
    expect(criada.body.perguntas).toHaveLength(1)
    expect(criada.body.perguntas[0].alternativas).toHaveLength(2)

    const alterada = await put(rota, autor.token, {
      enunciado: 'Novo enunciado.',
      perguntas: perguntas('Outra primeira'),
    })
    expect(alterada.status).toBe(200)
    expect((await get(rota, autor.token)).body.enunciado).toBe('Novo enunciado.')

    expect((await del(rota, autor.token)).status).toBe(204)
    expect((await get(rota, autor.token)).status).toBe(404)
    expect((await del(rota, autor.token)).status).toBe(404)

    const historico = await get(`/micromodulos/${micro.id}/historico`, autor.token)
    expect(historico.body.map((h: { detalhe: string | null }) => h.detalhe).slice(0, 3)).toEqual([
      'Atividade de aprendizagem removida.',
      'Atividade de aprendizagem alterada.',
      'Atividade de aprendizagem criada.',
    ])
  })

  it('só autores do micromódulo ou administradores alteram', async () => {
    const { micro } = await cenario()
    const rota = `/micromodulos/${micro.id}/atividade`
    const corpo = { enunciado: 'Enunciado', perguntas: perguntas() }

    expect((await put(rota, (await criarAutor()).token, corpo)).status).toBe(403)
    expect((await put(rota, (await criarParticipante()).token, corpo)).status).toBe(403)
    expect((await put(rota, (await criarAdmin()).token, corpo)).status).toBe(201)
    expect((await del(rota, (await criarAutor()).token)).status).toBe(403)
  })

  it('só autores do micromódulo ou administradores consultam a atividade de edição', async () => {
    const { autor, micro } = await cenario()
    const rota = `/micromodulos/${micro.id}/atividade`
    await put(rota, autor.token, { enunciado: 'Enunciado', perguntas: perguntas() })

    expect((await get(rota, (await criarAutor()).token)).status).toBe(403)
    expect((await get(rota, autor.token)).status).toBe(200)
    expect((await get(rota, (await criarAdmin()).token)).status).toBe(200)
  })

  it('valida o enunciado, as perguntas e as alternativas', async () => {
    const { autor, micro } = await cenario()
    const rota = `/micromodulos/${micro.id}/atividade`
    const invalido = (corpo: unknown) => put(rota, autor.token, corpo)

    const comAlternativas = (alternativas: unknown) => ({
      enunciado: 'E',
      perguntas: [{ enunciado: 'P', alternativas }],
    })

    expect((await invalido({ enunciado: '   ', perguntas: perguntas() })).status).toBe(422)
    expect((await invalido({ enunciado: 'x'.repeat(5001), perguntas: perguntas() })).status).toBe(422)
    // Sem perguntas, e sem alternativas.
    expect((await invalido({ enunciado: 'E' })).status).toBe(422)
    expect((await invalido({ enunciado: 'E', perguntas: [] })).status).toBe(422)
    expect((await invalido(comAlternativas([]))).status).toBe(422)
    // Com uma alternativa só, com duas corretas, sem feedback e com textos repetidos.
    expect(
      (await invalido(comAlternativas([{ texto: 'A', isCorreta: true, feedback: 'f' }]))).status,
    ).toBe(422)
    expect(
      (
        await invalido(
          comAlternativas([
            { texto: 'A', isCorreta: true, feedback: 'f' },
            { texto: 'B', isCorreta: true, feedback: 'f' },
          ]),
        )
      ).status,
    ).toBe(422)
    expect(
      (
        await invalido(
          comAlternativas([
            { texto: 'A', isCorreta: true },
            { texto: 'B', isCorreta: false, feedback: 'f' },
          ]),
        )
      ).status,
    ).toBe(422)
    expect(
      (
        await invalido(
          comAlternativas([
            { texto: 'Igual', isCorreta: true, feedback: 'f' },
            { texto: 'igual', isCorreta: false, feedback: 'f' },
          ]),
        )
      ).status,
    ).toBe(422)
  })

  it('atividade respondida não pode ser alterada nem excluída', async () => {
    const autor = await criarAutor()
    const micro = await criarMicromoduloPublicado(autor.id)
    const participante = await participanteCompleto()
    const rota = `/micromodulos/${micro.id}/atividade`
    const { body: atividade } = await put(rota, autor.token, {
      enunciado: 'Enunciado',
      perguntas: perguntas(),
    })
    await prisma.respostaAtividade.create({
      data: {
        perguntaId: atividade.perguntas[0].id,
        identidadeLongitudinalId: participante.identidadeId,
        alternativaId: atividade.perguntas[0].alternativas[0].id,
      },
    })

    expect((await get(rota, autor.token)).body.possuiRespostas).toBe(true)
    expect(
      (await put(rota, autor.token, { enunciado: 'Outro', perguntas: perguntas() })).status,
    ).toBe(409)
    expect((await del(rota, autor.token)).status).toBe(409)
  })

  it('não cria atividade em micromódulo com participantes em andamento', async () => {
    const autor = await criarAutor()
    const micro = await criarMicromoduloPublicado(autor.id)
    const participante = await participanteCompleto()
    await prisma.progressoUsuario.create({
      data: { identidadeLongitudinalId: participante.identidadeId, micromoduloId: micro.id },
    })

    const r = await put(`/micromodulos/${micro.id}/atividade`, autor.token, {
      enunciado: 'E',
      perguntas: perguntas(),
    })
    expect(r.status).toBe(409)
  })

  it('o participante continua recebendo a atividade da jornada, sem os dados de edição', async () => {
    const autor = await criarAutor()
    const micro = await criarMicromoduloPublicado(autor.id)
    const participante = await participanteCompleto()
    await put(`/micromodulos/${micro.id}/atividade`, autor.token, {
      enunciado: 'Enunciado',
      perguntas: perguntas(),
    })

    const r = await get(`/micromodulos/${micro.id}/atividade`, participante.token)
    expect(r.status).toBe(200)
    expect(r.body.atividade.enunciado).toBe('Enunciado')
    expect(r.body.atividade.obrigatoria).toBe(true)
    // O participante recebe as alternativas sem o gabarito nem o feedback.
    expect(r.body.atividade.perguntas[0].alternativas).toEqual([
      { id: expect.any(String), texto: expect.any(String) },
      { id: expect.any(String), texto: expect.any(String) },
    ])
    expect(r.body.possuiRespostas).toBeUndefined()
  })
})
