import { describe, expect, it } from 'vitest'
import { del, get, patch, post } from './helpers/api.js'
import {
  criarAdmin,
  criarAutor,
  criarMicromoduloPublicado,
  criarParticipante,
  criarQuestaoNoBanco,
  prisma,
} from './helpers/banco.js'

const comUnidade = (autorToken: string, micromoduloId: string) =>
  post(`/micromodulos/${micromoduloId}/unidades`, autorToken, {
    tipoConteudo: 'TEXTO',
    conteudoTexto: 'Conteúdo',
  })

describe('Micromódulos — cadastro e autoria (RF10/RF22)', () => {
  it('autor cria em rascunho e passa a ser autor', async () => {
    const autor = await criarAutor()
    const r = await post('/micromodulos', autor.token, {
      titulo: 'Prompts',
      duracaoEstimadaMinutos: 12,
    })

    expect(r.status).toBe(201)
    expect(r.body).toMatchObject({
      titulo: 'Prompts',
      duracaoEstimadaMinutos: 12,
      status: 'RASCUNHO',
    })
    expect(r.body.autores).toEqual([{ id: autor.id, nomeCompleto: autor.nomeCompleto }])
  })

  it('participante não cria e duração precisa ser positiva', async () => {
    const participante = await criarParticipante()
    const autor = await criarAutor()
    expect((await post('/micromodulos', participante.token, { titulo: 'X' })).status).toBe(403)
    expect(
      (await post('/micromodulos', autor.token, { titulo: 'X', duracaoEstimadaMinutos: 0 })).status,
    ).toBe(422)
  })

  it('só autores do micromódulo ou administradores alteram', async () => {
    const autor = await criarAutor()
    const outroAutor = await criarAutor()
    const admin = await criarAdmin()
    const { body: micro } = await post('/micromodulos', autor.token, { titulo: 'Original' })

    expect(
      (await patch(`/micromodulos/${micro.id}`, outroAutor.token, { titulo: 'X' })).status,
    ).toBe(403)
    expect((await del(`/micromodulos/${micro.id}`, outroAutor.token)).status).toBe(403)
    expect((await comUnidade(outroAutor.token, micro.id)).status).toBe(403)

    const doAutor = await patch(`/micromodulos/${micro.id}`, autor.token, { titulo: 'Do autor' })
    const doAdmin = await patch(`/micromodulos/${micro.id}`, admin.token, {
      duracaoEstimadaMinutos: 15,
    })
    expect(doAutor.status).toBe(200)
    expect(doAdmin.status).toBe(200)
    expect(doAdmin.body).toMatchObject({ titulo: 'Do autor', duracaoEstimadaMinutos: 15 })
  })

  it('administrador gerencia os autores', async () => {
    const autor = await criarAutor()
    const outroAutor = await criarAutor()
    const participante = await criarParticipante()
    const admin = await criarAdmin()
    const { body: micro } = await post('/micromodulos', autor.token, { titulo: 'M' })
    const rota = `/micromodulos/${micro.id}/autores`

    expect((await post(rota, autor.token, { usuarioId: outroAutor.id })).status).toBe(403)
    expect((await post(rota, admin.token, { usuarioId: participante.id })).status).toBe(400)
    expect((await post(rota, admin.token, { usuarioId: crypto.randomUUID() })).status).toBe(404)

    const adicionado = await post(rota, admin.token, { usuarioId: outroAutor.id })
    expect(adicionado.status).toBe(201)
    expect(adicionado.body.map((a: { id: string }) => a.id).sort()).toEqual(
      [autor.id, outroAutor.id].sort(),
    )
    expect((await post(rota, admin.token, { usuarioId: outroAutor.id })).status).toBe(409)
    expect(
      (await patch(`/micromodulos/${micro.id}`, outroAutor.token, { titulo: 'Agora pode' })).status,
    ).toBe(200)

    const removido = await del(`${rota}/${outroAutor.id}`, admin.token)
    expect(removido.status).toBe(200)
    expect(removido.body).toHaveLength(1)
    expect((await del(`${rota}/${outroAutor.id}`, admin.token)).status).toBe(404)
    expect(
      (await patch(`/micromodulos/${micro.id}`, outroAutor.token, { titulo: 'Não pode' })).status,
    ).toBe(403)
  })
})

describe('Micromódulos — estados editoriais (RF22)', () => {
  it('publicar exige ao menos uma unidade de conteúdo', async () => {
    const autor = await criarAutor()
    const { body: micro } = await post('/micromodulos', autor.token, {
      titulo: 'M',
      duracaoEstimadaMinutos: 15,
    })
    const rota = `/micromodulos/${micro.id}/status`

    expect((await patch(rota, autor.token, { status: 'PUBLICADO' })).status).toBe(409)
    await comUnidade(autor.token, micro.id)
    await criarQuestaoNoBanco(micro.id)
    expect((await patch(rota, autor.token, { status: 'EM_REVISAO' })).body.status).toBe(
      'EM_REVISAO',
    )
    expect((await patch(rota, autor.token, { status: 'PUBLICADO' })).body.status).toBe('PUBLICADO')
  })

  it('publicar exige a duração estimada, que o micromódulo publicado não pode perder (RF19)', async () => {
    const autor = await criarAutor()
    const { body: micro } = await post('/micromodulos', autor.token, { titulo: 'Sem duração' })
    await comUnidade(autor.token, micro.id)
    await criarQuestaoNoBanco(micro.id)
    const rota = `/micromodulos/${micro.id}/status`

    expect((await patch(rota, autor.token, { status: 'PUBLICADO' })).status).toBe(409)
    await patch(`/micromodulos/${micro.id}`, autor.token, { duracaoEstimadaMinutos: 12 })
    expect((await patch(rota, autor.token, { status: 'PUBLICADO' })).status).toBe(200)

    const semDuracao = await patch(`/micromodulos/${micro.id}`, autor.token, {
      duracaoEstimadaMinutos: null,
    })
    expect(semDuracao.status).toBe(409)
  })

  it('recusa estado inválido, mesmo estado e quem não é autor', async () => {
    const autor = await criarAutor()
    const outroAutor = await criarAutor()
    const { body: micro } = await post('/micromodulos', autor.token, { titulo: 'M' })
    const rota = `/micromodulos/${micro.id}/status`

    expect((await patch(rota, autor.token, { status: 'ARQUIVADO' })).status).toBe(422)
    expect((await patch(rota, autor.token, { status: 'RASCUNHO' })).status).toBe(400)
    expect((await patch(rota, outroAutor.token, { status: 'EM_REVISAO' })).status).toBe(403)
  })

  it('não tira de publicação um micromódulo associado a formação', async () => {
    const autor = await criarAutor()
    const micro = await criarMicromoduloPublicado(autor.id)
    const { body: formacao } = await post('/formacoes', autor.token, { titulo: 'F' })
    await post(`/formacoes/${formacao.id}/micromodulos`, autor.token, { micromoduloId: micro.id })

    const r = await patch(`/micromodulos/${micro.id}/status`, autor.token, { status: 'RASCUNHO' })
    expect(r.status).toBe(409)
  })
})

describe('Micromódulos — visibilidade para o participante (RF22)', () => {
  it('rascunho não aparece no catálogo e responde 404', async () => {
    const autor = await criarAutor()
    const participante = await criarParticipante()
    const publicado = await criarMicromoduloPublicado(autor.id)
    const { body: rascunho } = await post('/micromodulos', autor.token, { titulo: 'Rascunho' })

    const lista = await get('/micromodulos', participante.token)
    expect(lista.body.map((m: { id: string }) => m.id)).toEqual([publicado.id])
    expect((await get(`/micromodulos/${rascunho.id}`, participante.token)).status).toBe(404)
    expect((await get(`/micromodulos/${rascunho.id}/unidades`, participante.token)).status).toBe(
      404,
    )
    expect((await get('/micromodulos', autor.token)).body).toHaveLength(2)
  })

  it('publicado aparece sem a lista de autores', async () => {
    const autor = await criarAutor()
    const participante = await criarParticipante()
    const micro = await criarMicromoduloPublicado(autor.id)

    const r = await get(`/micromodulos/${micro.id}`, participante.token)
    expect(r.status).toBe(200)
    expect(r.body.autores).toBeUndefined()
    expect(r.body.unidadesConteudo).toHaveLength(1)
  })
})

describe('Micromódulos — histórico editorial (RF22)', () => {
  it('registra criação, edições, autoria e mudanças de estado', async () => {
    const autor = await criarAutor()
    const outroAutor = await criarAutor()
    const admin = await criarAdmin()
    const participante = await criarParticipante()
    const { body: micro } = await post('/micromodulos', autor.token, {
      titulo: 'M',
      duracaoEstimadaMinutos: 15,
    })

    await patch(`/micromodulos/${micro.id}`, autor.token, { titulo: 'M2' })
    await post(`/micromodulos/${micro.id}/autores`, admin.token, { usuarioId: outroAutor.id })
    await comUnidade(outroAutor.token, micro.id)
    await criarQuestaoNoBanco(micro.id)
    await patch(`/micromodulos/${micro.id}/status`, autor.token, { status: 'PUBLICADO' })

    expect((await get(`/micromodulos/${micro.id}/historico`, participante.token)).status).toBe(403)

    const r = await get(`/micromodulos/${micro.id}/historico`, outroAutor.token)
    expect(r.status).toBe(200)
    expect(r.body.map((h: { acao: string }) => h.acao).reverse()).toEqual([
      'CRIACAO',
      'EDICAO',
      'AUTORIA',
      'EDICAO',
      'MUDANCA_ESTADO',
    ])
    expect(r.body[0]).toMatchObject({
      estadoAnterior: 'RASCUNHO',
      estadoNovo: 'PUBLICADO',
      usuario: { id: autor.id },
    })
    expect(r.body[1]).toMatchObject({ acao: 'EDICAO', usuario: { id: outroAutor.id } })
  })
})

describe('Micromódulos — exclusão', () => {
  it('recusa quando está em formação ou tem registros de participantes', async () => {
    const autor = await criarAutor()
    const micro = await criarMicromoduloPublicado(autor.id)
    const { body: formacao } = await post('/formacoes', autor.token, { titulo: 'F' })
    await post(`/formacoes/${formacao.id}/micromodulos`, autor.token, { micromoduloId: micro.id })
    expect((await del(`/micromodulos/${micro.id}`, autor.token)).status).toBe(409)

    await del(`/formacoes/${formacao.id}/micromodulos/${micro.id}`, autor.token)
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
    await prisma.progressoUsuario.create({
      data: { identidadeLongitudinalId: identidade.id, micromoduloId: micro.id },
    })
    expect((await del(`/micromodulos/${micro.id}`, autor.token)).status).toBe(409)
  })

  it('exclui micromódulo sem uso', async () => {
    const autor = await criarAutor()
    const { body: micro } = await post('/micromodulos', autor.token, { titulo: 'M' })

    expect((await del(`/micromodulos/${micro.id}`, autor.token)).status).toBe(204)
    expect((await get(`/micromodulos/${micro.id}`, autor.token)).status).toBe(404)
  })
})
