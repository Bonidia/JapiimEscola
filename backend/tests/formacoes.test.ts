import { describe, expect, it } from 'vitest'
import { del, get, patch, post, put } from './helpers/api.js'
import {
  criarAutor,
  criarMicromoduloPublicado,
  criarParticipante,
  prisma,
} from './helpers/banco.js'

describe('Formações — permissões e cadastro', () => {
  it('exige autenticação', async () => {
    expect((await get('/formacoes')).status).toBe(401)
  })

  it('participante não cria formação', async () => {
    const participante = await criarParticipante()
    const r = await post('/formacoes', participante.token, { titulo: 'Nova' })
    expect(r.status).toBe(403)
  })

  it('autor cria formação em rascunho', async () => {
    const autor = await criarAutor()
    const r = await post('/formacoes', autor.token, {
      titulo: '  IA na escola  ',
      descricao: 'Texto',
    })

    expect(r.status).toBe(201)
    expect(r.body).toMatchObject({ titulo: 'IA na escola', status: 'RASCUNHO', micromodulos: [] })
  })

  it('valida o corpo (422)', async () => {
    const autor = await criarAutor()
    expect((await post('/formacoes', autor.token, { titulo: '' })).status).toBe(422)
    expect((await post('/formacoes', autor.token, { titulo: 'x'.repeat(151) })).status).toBe(422)
  })

  it('recusa id malformado com 422 e inexistente com 404', async () => {
    const autor = await criarAutor()
    expect((await get('/formacoes/abc', autor.token)).status).toBe(422)
    expect((await get(`/formacoes/${crypto.randomUUID()}`, autor.token)).status).toBe(404)
  })

  it('atualiza e exclui sem apagar os micromódulos', async () => {
    const autor = await criarAutor()
    const micro = await criarMicromoduloPublicado()
    const { body: formacao } = await post('/formacoes', autor.token, { titulo: 'F' })
    await post(`/formacoes/${formacao.id}/micromodulos`, autor.token, { micromoduloId: micro.id })

    const r = await patch(`/formacoes/${formacao.id}`, autor.token, { descricao: null })
    expect(r.status).toBe(200)
    expect(r.body.descricao).toBeNull()
    expect((await patch(`/formacoes/${formacao.id}`, autor.token, {})).status).toBe(422)

    expect((await del(`/formacoes/${formacao.id}`, autor.token)).status).toBe(204)
    expect(await prisma.micromodulo.count({ where: { id: micro.id } })).toBe(1)
  })
})

describe('Formações — micromódulos e ordem recomendada (RF20/RF21)', () => {
  async function cenario() {
    const autor = await criarAutor()
    const [m1, m2, m3] = await Promise.all([
      criarMicromoduloPublicado(undefined, 'M1'),
      criarMicromoduloPublicado(undefined, 'M2'),
      criarMicromoduloPublicado(undefined, 'M3'),
    ])
    const { body: formacao } = await post('/formacoes', autor.token, { titulo: 'F' })
    return { autor, formacao, m1, m2, m3 }
  }

  it('associa no fim ou na posição pedida', async () => {
    const { autor, formacao, m1, m2 } = await cenario()

    await post(`/formacoes/${formacao.id}/micromodulos`, autor.token, { micromoduloId: m1.id })
    const r = await post(`/formacoes/${formacao.id}/micromodulos`, autor.token, {
      micromoduloId: m2.id,
      ordem: 5,
    })

    expect(r.status).toBe(201)
    expect(r.body.micromodulos.map((m: { id: string; ordem: number }) => [m.id, m.ordem])).toEqual([
      [m1.id, 1],
      [m2.id, 5],
    ])
  })

  it('recusa associação repetida ou em posição ocupada (409)', async () => {
    const { autor, formacao, m1, m2 } = await cenario()
    await post(`/formacoes/${formacao.id}/micromodulos`, autor.token, { micromoduloId: m1.id })

    const repetida = await post(`/formacoes/${formacao.id}/micromodulos`, autor.token, {
      micromoduloId: m1.id,
    })
    const ocupada = await post(`/formacoes/${formacao.id}/micromodulos`, autor.token, {
      micromoduloId: m2.id,
      ordem: 1,
    })
    expect(repetida.status).toBe(409)
    expect(ocupada.status).toBe(409)
  })

  it('reordena com a lista completa e recusa lista incompleta', async () => {
    const { autor, formacao, m1, m2, m3 } = await cenario()
    for (const m of [m1, m2, m3]) {
      await post(`/formacoes/${formacao.id}/micromodulos`, autor.token, { micromoduloId: m.id })
    }

    const incompleta = await put(`/formacoes/${formacao.id}/micromodulos/ordem`, autor.token, {
      micromoduloIds: [m3.id, m1.id],
    })
    expect(incompleta.status).toBe(400)

    const r = await put(`/formacoes/${formacao.id}/micromodulos/ordem`, autor.token, {
      micromoduloIds: [m3.id, m1.id, m2.id],
    })
    expect(r.status).toBe(200)
    expect(r.body.micromodulos.map((m: { id: string }) => m.id)).toEqual([m3.id, m1.id, m2.id])
  })

  it('desassocia e fecha a lacuna na ordem', async () => {
    const { autor, formacao, m1, m2, m3 } = await cenario()
    for (const m of [m1, m2, m3]) {
      await post(`/formacoes/${formacao.id}/micromodulos`, autor.token, { micromoduloId: m.id })
    }

    const r = await del(`/formacoes/${formacao.id}/micromodulos/${m2.id}`, autor.token)
    expect(r.status).toBe(200)
    expect(r.body.micromodulos.map((m: { id: string; ordem: number }) => [m.id, m.ordem])).toEqual([
      [m1.id, 1],
      [m3.id, 2],
    ])
  })
})

describe('Formações — estado editorial e visibilidade (RF22)', () => {
  it('só associa micromódulos publicados', async () => {
    const autor = await criarAutor()
    const { body: rascunho } = await post('/micromodulos', autor.token, { titulo: 'Rascunho' })
    const { body: formacao } = await post('/formacoes', autor.token, { titulo: 'F' })

    const r = await post(`/formacoes/${formacao.id}/micromodulos`, autor.token, {
      micromoduloId: rascunho.id,
    })
    expect(r.status).toBe(409)
  })

  it('publicar exige ao menos um micromódulo', async () => {
    const autor = await criarAutor()
    const micro = await criarMicromoduloPublicado()
    const { body: formacao } = await post('/formacoes', autor.token, { titulo: 'F' })

    expect(
      (await patch(`/formacoes/${formacao.id}/status`, autor.token, { status: 'PUBLICADO' }))
        .status,
    ).toBe(409)

    await post(`/formacoes/${formacao.id}/micromodulos`, autor.token, { micromoduloId: micro.id })
    const r = await patch(`/formacoes/${formacao.id}/status`, autor.token, { status: 'PUBLICADO' })
    expect(r.status).toBe(200)
    expect(r.body.status).toBe('PUBLICADO')
  })

  it('recusa estado inválido (422) e o mesmo estado (400)', async () => {
    const autor = await criarAutor()
    const { body: formacao } = await post('/formacoes', autor.token, { titulo: 'F' })

    expect(
      (await patch(`/formacoes/${formacao.id}/status`, autor.token, { status: 'ARQUIVADO' }))
        .status,
    ).toBe(422)
    expect(
      (await patch(`/formacoes/${formacao.id}/status`, autor.token, { status: 'RASCUNHO' })).status,
    ).toBe(400)
  })

  it('participante só vê formações publicadas e não muda o estado', async () => {
    const autor = await criarAutor()
    const participante = await criarParticipante()
    const micro = await criarMicromoduloPublicado()
    const { body: publicada } = await post('/formacoes', autor.token, { titulo: 'Publicada' })
    const { body: rascunho } = await post('/formacoes', autor.token, { titulo: 'Rascunho' })
    await post(`/formacoes/${publicada.id}/micromodulos`, autor.token, { micromoduloId: micro.id })
    await patch(`/formacoes/${publicada.id}/status`, autor.token, { status: 'PUBLICADO' })

    const lista = await get('/formacoes', participante.token)
    expect(lista.body.map((f: { id: string }) => f.id)).toEqual([publicada.id])
    expect((await get(`/formacoes/${rascunho.id}`, participante.token)).status).toBe(404)
    expect((await get(`/formacoes/${publicada.id}`, participante.token)).status).toBe(200)
    expect(
      (await patch(`/formacoes/${publicada.id}/status`, participante.token, { status: 'RASCUNHO' }))
        .status,
    ).toBe(403)

    const doAutor = await get('/formacoes', autor.token)
    expect(doAutor.body).toHaveLength(2)
  })
})
