import { beforeEach, describe, expect, it } from 'vitest'
import { get, post } from './helpers/api.js'
import {
  criarAutor,
  criarMicromoduloPublicado,
  criarParticipante,
  prisma,
} from './helpers/banco.js'

let participante: Awaited<ReturnType<typeof criarParticipante>>

// Micromódulo completo, com avaliações, questão e atividade, no estado informado.
async function micromodulo(status: string) {
  const micro = await criarMicromoduloPublicado()
  await prisma.avaliacao.createMany({
    data: [
      { micromoduloId: micro.id, tipo: 'DIAGNOSTICO' },
      { micromoduloId: micro.id, tipo: 'AVALIACAO_FINAL' },
    ],
  })
  await prisma.atividade.create({
    data: {
      micromoduloId: micro.id,
      enunciado: 'Enunciado',
      perguntas: {
        create: {
          ordem: 1,
          enunciado: 'Pergunta',
          alternativas: {
            create: [
              { texto: 'Primeira', isCorreta: true, feedback: 'Retorno da primeira.' },
              { texto: 'Segunda', isCorreta: false, feedback: 'Retorno da segunda.' },
            ],
          },
        },
      },
    },
  })
  const questao = await prisma.questao.create({
    data: {
      micromoduloId: micro.id,
      enunciado: 'Q',
      alternativas: {
        create: [
          { texto: 'Certa', isCorreta: true },
          { texto: 'Errada', isCorreta: false },
        ],
      },
    },
    include: { alternativas: true },
  })
  await prisma.micromodulo.update({ where: { id: micro.id }, data: { status } })
  const unidade = await prisma.unidadeConteudo.findFirstOrThrow({
    where: { micromoduloId: micro.id },
  })
  return { id: micro.id, questao, unidadeId: unidade.id }
}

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
  await prisma.identidadeLongitudinal.create({
    data: { participanteUsuarioId: participante.id, identificadorPseudonimo: 'P-1' },
  })
})

describe('Jornada do participante só em micromódulo publicado (RF10)', () => {
  it.each(['RASCUNHO', 'EM_REVISAO'])(
    'em %s, as rotas da jornada respondem 404',
    async (status) => {
      const micro = await micromodulo(status)
      const base = `/micromodulos/${micro.id}`
      const token = participante.token
      const respostas = [
        { questaoId: micro.questao.id, alternativaId: micro.questao.alternativas[0].id },
      ]

      const chamadas = [
        await get(`${base}/diagnostico`, token),
        await post(`${base}/diagnostico`, token, { respostas }),
        await get(`${base}/avaliacao`, token),
        await post(`${base}/avaliacao`, token, { respostas }),
        await get(`${base}/atividade`, token),
        // Os ids são válidos no formato, então o 404 vem da visibilidade, não da validação.
        await post(`${base}/atividade/respostas`, token, {
          perguntaId: micro.questao.id,
          alternativaId: micro.questao.id,
        }),
        await get(`/me/micromodulos/${micro.id}/progresso`, token),
        await post(`/me/micromodulos/${micro.id}/unidades/${micro.unidadeId}/concluir`, token),
      ]

      expect(chamadas.map((r) => r.status)).toEqual(Array(chamadas.length).fill(404))
      expect(await prisma.tentativa.count()).toBe(0)
      expect(await prisma.respostaAtividade.count()).toBe(0)
      expect(await prisma.unidadeConcluida.count()).toBe(0)
    },
  )

  it('publicado, a jornada funciona', async () => {
    const micro = await micromodulo('PUBLICADO')
    const base = `/micromodulos/${micro.id}`
    const token = participante.token
    const respostas = [
      { questaoId: micro.questao.id, alternativaId: micro.questao.alternativas[0].id },
    ]

    expect((await get(`${base}/diagnostico`, token)).status).toBe(200)
    expect((await post(`${base}/diagnostico`, token, { respostas })).status).toBeLessThan(300)
    expect((await get(`/me/micromodulos/${micro.id}/progresso`, token)).status).toBe(200)
    expect(
      (await post(`/me/micromodulos/${micro.id}/unidades/${micro.unidadeId}/concluir`, token))
        .status,
    ).toBeLessThan(300)
    expect((await get(`${base}/atividade`, token)).status).toBe(200)
    expect((await get(`${base}/avaliacao`, token)).status).toBe(200)
  })

  it('tirar de publicação interrompe a jornada, mas o certificado emitido continua válido', async () => {
    const micro = await micromodulo('PUBLICADO')
    await prisma.certificado.create({
      data: {
        participanteUsuarioId: participante.id,
        micromoduloId: micro.id,
        tipo: 'APROVACAO',
        codigoValidacao: 'JAP-TESTE',
        dataEmissao: new Date(),
      },
    })
    await prisma.micromodulo.update({ where: { id: micro.id }, data: { status: 'RASCUNHO' } })

    expect((await get(`/micromodulos/${micro.id}/diagnostico`, participante.token)).status).toBe(
      404,
    )
    expect((await get(`/micromodulos/${micro.id}/certificado`, participante.token)).status).toBe(
      200,
    )
    expect((await get('/me/certificados', participante.token)).body).toHaveLength(1)
    expect((await get('/certificados/validar/JAP-TESTE')).status).toBe(200)
  })

  it('o autor continua sem acesso às rotas de participante', async () => {
    const micro = await micromodulo('PUBLICADO')
    const autor = await criarAutor()

    expect((await get(`/micromodulos/${micro.id}/diagnostico`, autor.token)).status).toBe(403)
  })
})
