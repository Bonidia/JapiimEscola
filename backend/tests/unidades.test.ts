import { describe, expect, it } from 'vitest'
import { del, get, patch, post, put } from './helpers/api.js'
import { criarAutor, criarParticipante, criarQuestaoNoBanco } from './helpers/banco.js'

async function cenario() {
  const autor = await criarAutor()
  const { body: micro } = await post('/micromodulos', autor.token, {
    titulo: 'M',
    duracaoEstimadaMinutos: 15,
  })
  const rota = `/micromodulos/${micro.id}/unidades`
  return { autor, micro, rota }
}

describe('Unidades de conteúdo (RF04/RF12)', () => {
  it('cria no fim quando a ordem não é informada', async () => {
    const { autor, rota } = await cenario()

    const primeira = await post(rota, autor.token, { tipoConteudo: 'TEXTO', conteudoTexto: 'A' })
    const segunda = await post(rota, autor.token, {
      tipoConteudo: 'VIDEO',
      urlMidia: 'https://video.test/1',
    })

    expect(primeira.status).toBe(201)
    expect(primeira.body.ordem).toBe(1)
    expect(segunda.body).toMatchObject({
      ordem: 2,
      tipoConteudo: 'VIDEO',
      urlMidia: 'https://video.test/1',
    })
  })

  it('exige texto para TEXTO e mídia http(s) para os demais tipos', async () => {
    const { autor, rota } = await cenario()

    expect((await post(rota, autor.token, { tipoConteudo: 'TEXTO' })).status).toBe(422)
    expect(
      (await post(rota, autor.token, { tipoConteudo: 'IMAGEM', conteudoTexto: 'legenda' })).status,
    ).toBe(422)
    expect(
      (await post(rota, autor.token, { tipoConteudo: 'SLIDE', urlMidia: 'ftp://x.test/a' })).status,
    ).toBe(422)
    expect(
      (await post(rota, autor.token, { tipoConteudo: 'AUDIO', urlMidia: 'https://x.test' })).status,
    ).toBe(422)
  })

  it('recusa posição ocupada (409)', async () => {
    const { autor, rota } = await cenario()
    await post(rota, autor.token, { tipoConteudo: 'TEXTO', conteudoTexto: 'A', ordem: 3 })

    const r = await post(rota, autor.token, { tipoConteudo: 'TEXTO', conteudoTexto: 'B', ordem: 3 })
    expect(r.status).toBe(409)
  })

  it('aplica a regra do tipo sobre o resultado da atualização', async () => {
    const { autor, rota } = await cenario()
    const { body: unidade } = await post(rota, autor.token, {
      tipoConteudo: 'TEXTO',
      conteudoTexto: 'A',
    })

    // Trocar para vídeo sem informar a mídia deixaria a unidade incompleta.
    expect(
      (await patch(`${rota}/${unidade.id}`, autor.token, { tipoConteudo: 'VIDEO' })).status,
    ).toBe(422)

    const r = await patch(`${rota}/${unidade.id}`, autor.token, {
      tipoConteudo: 'VIDEO',
      urlMidia: 'https://video.test/2',
    })
    expect(r.status).toBe(200)
    expect(r.body).toMatchObject({ tipoConteudo: 'VIDEO', conteudoTexto: 'A' })
  })

  it('reordena com a lista completa e remove fechando a lacuna', async () => {
    const { autor, rota } = await cenario()
    const ids: string[] = []
    for (const texto of ['A', 'B', 'C']) {
      ids.push(
        (await post(rota, autor.token, { tipoConteudo: 'TEXTO', conteudoTexto: texto })).body.id,
      )
    }

    expect((await put(`${rota}/ordem`, autor.token, { unidadeIds: [ids[0], ids[1]] })).status).toBe(
      400,
    )
    expect(
      (await put(`${rota}/ordem`, autor.token, { unidadeIds: [ids[0], ids[0], ids[1]] })).status,
    ).toBe(422)

    const reordenadas = await put(`${rota}/ordem`, autor.token, {
      unidadeIds: [ids[2], ids[0], ids[1]],
    })
    expect(reordenadas.body.map((u: { conteudoTexto: string }) => u.conteudoTexto)).toEqual([
      'C',
      'A',
      'B',
    ])

    expect((await del(`${rota}/${ids[0]}`, autor.token)).status).toBe(204)
    const restantes = await get(rota, autor.token)
    expect(
      restantes.body.map((u: { conteudoTexto: string; ordem: number }) => [
        u.conteudoTexto,
        u.ordem,
      ]),
    ).toEqual([
      ['C', 1],
      ['B', 2],
    ])
  })

  it('participante consulta, mas não altera, as unidades de um micromódulo publicado', async () => {
    const { autor, micro, rota } = await cenario()
    const participante = await criarParticipante()
    await post(rota, autor.token, { tipoConteudo: 'TEXTO', conteudoTexto: 'A' })
    await criarQuestaoNoBanco(micro.id)
    await patch(`/micromodulos/${micro.id}/status`, autor.token, { status: 'PUBLICADO' })

    expect((await get(rota, participante.token)).body).toHaveLength(1)
    expect(
      (await post(rota, participante.token, { tipoConteudo: 'TEXTO', conteudoTexto: 'X' })).status,
    ).toBe(403)
  })

  it('unidade de outro micromódulo responde 404', async () => {
    const a = await cenario()
    const b = await cenario()
    const { body: unidade } = await post(a.rota, a.autor.token, {
      tipoConteudo: 'TEXTO',
      conteudoTexto: 'A',
    })

    expect((await get(`${b.rota}/${unidade.id}`, b.autor.token)).status).toBe(404)
  })
})
