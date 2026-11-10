import { beforeEach, describe, expect, it } from 'vitest'
import { get, post, put } from './helpers/api.js'
import {
  criarAdmin,
  criarMicromoduloPublicado,
  criarParticipante,
  prisma,
} from './helpers/banco.js'

type Resposta = { questaoId: string; alternativaId: string }

let token: string
let micromoduloId: string
let base: string
let certas: Resposta[]
let erradas: Resposta[]

const eventos = async (tipo: string, numeroTentativa = 1) => {
  const { eventos: lista } = await prisma.tentativa.findFirstOrThrow({
    where: { numeroTentativa, avaliacao: { micromoduloId, tipo } },
    select: { eventos: { orderBy: { dataHora: 'asc' }, select: { tipo: true } } },
  })
  return lista.map((evento) => evento.tipo)
}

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
  micromoduloId = micro.id
  base = `/micromodulos/${micro.id}`
  await prisma.avaliacao.createMany({
    data: [
      { micromoduloId, tipo: 'DIAGNOSTICO' },
      { micromoduloId, tipo: 'AVALIACAO_FINAL' },
    ],
  })

  certas = []
  erradas = []
  for (const enunciado of ['Q1', 'Q2']) {
    const questao = await prisma.questao.create({
      data: {
        micromoduloId,
        enunciado,
        alternativas: {
          create: [
            { texto: 'Certa', isCorreta: true },
            { texto: 'Errada', isCorreta: false },
          ],
        },
      },
      include: { alternativas: true },
    })
    for (const alternativa of questao.alternativas) {
      const lista = alternativa.isCorreta ? certas : erradas
      lista.push({ questaoId: questao.id, alternativaId: alternativa.id })
    }
  }
})

async function liberarAvaliacaoFinal() {
  await post(`${base}/diagnostico`, token, { respostas: erradas })
  const unidades = await prisma.unidadeConteudo.findMany({ where: { micromoduloId } })
  for (const unidade of unidades) {
    await post(`/me/micromodulos/${micromoduloId}/unidades/${unidade.id}/concluir`, token)
  }
}

describe('Pausa e retomada da avaliação final (RF05/TL11)', () => {
  beforeEach(liberarAvaliacaoFinal)

  it('pausada e retomada, continua sendo a mesma tentativa, com as respostas salvas', async () => {
    const inicio = await post(`${base}/avaliacao/tentativa`, token)
    expect(inicio.status).toBe(200)
    expect(inicio.body).toMatchObject({ numeroTentativa: 1, pausada: false, respostas: [] })
    expect(inicio.body.questoes).toHaveLength(2)

    const parcial = [certas[0]]
    expect(
      (await put(`${base}/avaliacao/tentativa/respostas`, token, { respostas: parcial })).status,
    ).toBe(200)

    const pausa = await post(`${base}/avaliacao/tentativa/pausa`, token)
    expect(pausa.body).toMatchObject({ pausada: true, respostas: parcial })

    expect((await get(`${base}/avaliacao`, token)).body).toMatchObject({
      tentativasRealizadas: 0,
      tentativaEmAndamento: { numeroTentativa: 1, pausada: true, respostas: parcial },
    })

    const retomada = await post(`${base}/avaliacao/tentativa`, token)
    expect(retomada.body).toMatchObject({ numeroTentativa: 1, pausada: false, respostas: parcial })

    const envio = await post(`${base}/avaliacao`, token, { respostas: certas })
    expect(envio.status).toBe(201)
    expect(envio.body).toMatchObject({ numeroTentativa: 1, nota: 100 })

    expect(await eventos('AVALIACAO_FINAL')).toEqual(['INICIO', 'PAUSA', 'RETOMADA', 'CONCLUSAO'])
    expect(
      await prisma.tentativa.count({
        where: { avaliacao: { micromoduloId, tipo: 'AVALIACAO_FINAL' } },
      }),
    ).toBe(1)
    expect((await get(`${base}/avaliacao`, token)).body).toMatchObject({
      tentativasRealizadas: 1,
      tentativaEmAndamento: null,
    })
  })

  it('tentativa pausada não recebe respostas nem envio até ser retomada', async () => {
    await post(`${base}/avaliacao/tentativa`, token)
    await post(`${base}/avaliacao/tentativa/pausa`, token)
    await post(`${base}/avaliacao/tentativa/pausa`, token)

    expect(
      (await put(`${base}/avaliacao/tentativa/respostas`, token, { respostas: [certas[0]] }))
        .status,
    ).toBe(409)
    expect((await post(`${base}/avaliacao`, token, { respostas: certas })).status).toBe(409)
    expect(await eventos('AVALIACAO_FINAL')).toEqual(['INICIO', 'PAUSA'])
  })

  it('iniciar de novo sem pausa não cria tentativa nem evento', async () => {
    await post(`${base}/avaliacao/tentativa`, token)
    await post(`${base}/avaliacao/tentativa`, token)

    expect(await eventos('AVALIACAO_FINAL')).toEqual(['INICIO'])
  })

  it('sem tentativa em andamento, não salva nem pausa', async () => {
    expect((await post(`${base}/avaliacao/tentativa/pausa`, token)).status).toBe(409)
    expect(
      (await put(`${base}/avaliacao/tentativa/respostas`, token, { respostas: [certas[0]] }))
        .status,
    ).toBe(409)
  })

  it('recusa alternativa de outra questão no salvamento parcial', async () => {
    await post(`${base}/avaliacao/tentativa`, token)
    const respostas = [{ questaoId: certas[0].questaoId, alternativaId: certas[1].alternativaId }]

    expect((await put(`${base}/avaliacao/tentativa/respostas`, token, { respostas })).status).toBe(
      400,
    )
  })

  it('a tentativa seguinte recebe o próximo número', async () => {
    await post(`${base}/avaliacao`, token, { respostas: erradas })

    expect((await post(`${base}/avaliacao/tentativa`, token)).body.numeroTentativa).toBe(2)
    const envio = await post(`${base}/avaliacao`, token, { respostas: certas })
    expect(envio.body).toMatchObject({ numeroTentativa: 2, melhorNota: 100 })
  })

  it('o envio direto, sem iniciar, continua funcionando e só registra a conclusão', async () => {
    expect((await post(`${base}/avaliacao`, token, { respostas: certas })).status).toBe(201)

    expect(await eventos('AVALIACAO_FINAL')).toEqual(['CONCLUSAO'])
  })

  it('não encerra a avaliação com tentativa em andamento', async () => {
    await post(`${base}/avaliacao`, token, { respostas: erradas })
    await post(`${base}/avaliacao/tentativa`, token)

    expect((await get(`${base}/avaliacao`, token)).body.podeEncerrar).toBe(false)
    expect((await post(`${base}/certificado`, token, { encerrarAvaliacao: true })).status).toBe(409)

    await post(`${base}/avaliacao`, token, { respostas: certas })
    expect((await post(`${base}/certificado`, token, { encerrarAvaliacao: true })).body.tipo).toBe(
      'APROVACAO',
    )
  })

  it('a 3ª tentativa pausada e abandonada ainda pode ser retomada, enviada e encerrada', async () => {
    await post(`${base}/avaliacao`, token, { respostas: erradas })
    await post(`${base}/avaliacao`, token, { respostas: erradas })
    await post(`${base}/avaliacao/tentativa`, token)
    await post(`${base}/avaliacao/tentativa/pausa`, token)

    const retomada = await post(`${base}/avaliacao/tentativa`, token)
    expect(retomada.status).toBe(200)
    expect(retomada.body).toMatchObject({ numeroTentativa: 3, pausada: false })

    const envio = await post(`${base}/avaliacao`, token, { respostas: erradas })
    expect(envio.status).toBe(201)
    expect(envio.body.numeroTentativa).toBe(3)

    const certificado = await post(`${base}/certificado`, token)
    expect(certificado.status).toBe(201)
    expect(certificado.body.tipo).toBe('PARTICIPACAO')
  })

  it('depois de encerrar, não inicia nova tentativa', async () => {
    await post(`${base}/avaliacao`, token, { respostas: erradas })
    await post(`${base}/certificado`, token, { encerrarAvaliacao: true })

    expect((await post(`${base}/avaliacao/tentativa`, token)).status).toBe(409)
  })
})

describe('Diagnóstico com registro de tempos (RF18)', () => {
  it('registra início, pausa, retomada e conclusão', async () => {
    await post(`${base}/diagnostico/tentativa`, token)
    await post(`${base}/diagnostico/tentativa/pausa`, token)
    await post(`${base}/diagnostico/tentativa`, token)
    expect((await post(`${base}/diagnostico`, token, { respostas: certas })).status).toBe(201)

    expect(await eventos('DIAGNOSTICO')).toEqual(['INICIO', 'PAUSA', 'RETOMADA', 'CONCLUSAO'])
    expect((await post(`${base}/diagnostico/tentativa`, token)).status).toBe(409)
  })

  it('diagnóstico em andamento ainda não libera o conteúdo', async () => {
    await post(`${base}/diagnostico/tentativa`, token)
    const unidade = await prisma.unidadeConteudo.findFirstOrThrow({ where: { micromoduloId } })

    const r = await post(`/me/micromodulos/${micromoduloId}/unidades/${unidade.id}/concluir`, token)

    expect(r.status).toBe(409)
  })
})

describe('Exportação dos tempos (RF18)', () => {
  it('não conta o intervalo da pausa no tempo de realização', async () => {
    await post(`${base}/diagnostico/tentativa`, token)
    await post(`${base}/diagnostico/tentativa/pausa`, token)
    await post(`${base}/diagnostico/tentativa`, token)
    await post(`${base}/diagnostico`, token, { respostas: certas })

    // Fixa os horários: 60s de realização, 1h de pausa e mais 30s de realização.
    const inicio = Date.parse('2026-10-10T12:00:00Z')
    const horarios: Record<string, number> = {
      INICIO: inicio,
      PAUSA: inicio + 60_000,
      RETOMADA: inicio + 60_000 + 3_600_000,
      CONCLUSAO: inicio + 60_000 + 3_600_000 + 30_000,
    }
    for (const [tipo, horario] of Object.entries(horarios)) {
      await prisma.eventoTentativa.updateMany({
        where: { tipo },
        data: { dataHora: new Date(horario) },
      })
    }

    const admin = await criarAdmin()
    const { body } = await get('/admin/exportacoes/tentativas?formato=json', admin.token)

    expect(body[0]).toMatchObject({ quantidade_pausas: 1, tempo_segundos: 90 })
    expect(body[0].data_inicio).toContain('2026-10-10T09:00:00')
    expect(body[0].data_conclusao).toContain('2026-10-10T10:01:30')
  })

  it('sem evento de início, o tempo fica desconhecido', async () => {
    await post(`${base}/diagnostico`, token, { respostas: certas })

    const admin = await criarAdmin()
    const { body } = await get('/admin/exportacoes/tentativas?formato=json', admin.token)

    expect(body[0]).toMatchObject({ data_inicio: null, quantidade_pausas: 0, tempo_segundos: null })
  })
})
