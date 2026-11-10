import { beforeEach, describe, expect, it } from 'vitest'
import { get, post } from './helpers/api.js'
import { criarMicromoduloPublicado, criarParticipante, prisma } from './helpers/banco.js'

let token: string
let base: string
let certa: { questaoId: string; alternativaId: string }[]
let errada: { questaoId: string; alternativaId: string }[]

const avaliacao = (respostas: typeof certa) => post(`${base}/avaliacao`, token, { respostas })
const emitir = (corpo: unknown = { encerrarAvaliacao: true }) =>
  post(`${base}/certificado`, token, corpo)
const emitirSemCorpo = () => post(`${base}/certificado`, token)

// Participante com diagnóstico feito e conteúdo concluído, pronto para a avaliação final.
beforeEach(async () => {
  const participante = await criarParticipante()
  token = participante.token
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

  const micro = await criarMicromoduloPublicado()
  base = `/micromodulos/${micro.id}`
  await prisma.avaliacao.createMany({
    data: [
      { micromoduloId: micro.id, tipo: 'DIAGNOSTICO' },
      { micromoduloId: micro.id, tipo: 'AVALIACAO_FINAL' },
    ],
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
  const alternativa = (correta: boolean) => [
    {
      questaoId: questao.id,
      alternativaId: questao.alternativas.find((a) => a.isCorreta === correta)!.id,
    },
  ]
  certa = alternativa(true)
  errada = alternativa(false)

  await post(`${base}/diagnostico`, token, { respostas: errada })
  const unidades = await prisma.unidadeConteudo.findMany({ where: { micromoduloId: micro.id } })
  for (const unidade of unidades) {
    await post(`/me/micromodulos/${micro.id}/unidades/${unidade.id}/concluir`, token)
  }
})

describe('Encerrar a avaliação final com o melhor resultado (RF05/RF07)', () => {
  it('sem tentativa concluída, não encerra', async () => {
    expect((await emitir()).status).toBe(409)
    expect((await get(`${base}/avaliacao`, token)).body.podeEncerrar).toBe(false)
  })

  it('abaixo de 60% e com tentativas restantes, encerra com participação', async () => {
    await avaliacao(errada)
    expect((await get(`${base}/avaliacao`, token)).body).toMatchObject({
      podeEncerrar: true,
      encerrada: false,
      tentativasRestantes: 2,
    })

    const emissao = await emitir()

    expect(emissao.status).toBe(201)
    expect(emissao.body.tipo).toBe('PARTICIPACAO')
  })

  it('com tentativas restantes, só encerra com confirmação explícita', async () => {
    await avaliacao(certa)

    expect((await emitirSemCorpo()).status).toBe(409)
    expect((await emitir({ encerrarAvaliacao: false })).status).toBe(409)
    expect(await prisma.certificado.count()).toBe(0)
    expect((await avaliacao(errada)).status).toBeLessThan(300)
  })

  it('ao fim das tentativas, emite sem confirmação', async () => {
    await avaliacao(errada)
    await avaliacao(errada)
    await avaliacao(errada)

    expect((await emitirSemCorpo()).status).toBe(201)
  })

  it('depois de atingir 60%, ainda pode tentar melhorar a nota', async () => {
    await avaliacao(certa)

    expect((await avaliacao(errada)).status).toBeLessThan(300)
  })

  it('vale o melhor resultado, mesmo que a última tentativa seja pior', async () => {
    await avaliacao(certa)
    await avaliacao(errada)

    expect((await emitir()).body.tipo).toBe('APROVACAO')
  })

  it('depois de encerrar, não há nova tentativa e o certificado não muda', async () => {
    await avaliacao(errada)
    const emissao = await emitir()

    expect((await avaliacao(certa)).status).toBe(409)
    expect(await prisma.tentativa.count({ where: { numeroTentativa: 2 } })).toBe(0)
    expect((await get(`${base}/avaliacao`, token)).body).toMatchObject({
      encerrada: true,
      podeEncerrar: false,
      podeTentar: false,
      tentativasRestantes: 0,
      questoes: [],
    })

    const novamente = await emitir()
    expect(novamente.status).toBe(200)
    expect(novamente.body.codigoValidacao).toBe(emissao.body.codigoValidacao)
    expect(novamente.body.tipo).toBe('PARTICIPACAO')
  })

  it('ao fim das 3 tentativas sem atingir 60%, gera participação', async () => {
    await avaliacao(errada)
    await avaliacao(errada)
    await avaliacao(errada)

    expect((await avaliacao(certa)).status).toBe(409)
    expect((await emitir()).body.tipo).toBe('PARTICIPACAO')
  })
})
