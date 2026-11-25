import { test } from 'node:test'
import assert from 'node:assert/strict'
import { classificarMidia } from '../src/lib/midia'
import type { Unidade } from '../src/lib/types'

const unidade: Unidade = { id: 'u', ordem: 1, tipoConteudo: 'IMAGEM', conteudoTexto: null, urlMidia: null }
test('texto exige conteúdo não vazio', () => {
  assert.equal(classificarMidia({ ...unidade, tipoConteudo: 'TEXTO', conteudoTexto: '  ' }), 'invalida')
  assert.equal(classificarMidia({ ...unidade, tipoConteudo: 'TEXTO', conteudoTexto: 'Texto\nLinha 2' }), 'texto')
})
test('mídia ausente ou URL malformada/insegura não é renderizada', () => {
  for (const urlMidia of [null, '', 'invalida', 'javascript:alert(1)', 'file:///video.mp4', 'https://usuario:senha@example.test/a']) {
    assert.equal(classificarMidia({ ...unidade, urlMidia }), 'invalida')
  }
})
test('imagem http(s) mantém o renderizador de imagem', () => {
  assert.equal(classificarMidia({ ...unidade, urlMidia: 'https://example.test/imagem.png' }), 'imagem')
})
test('vídeo direto aceita query e fragmento sem perder o player nativo', () => {
  for (const formato of ['mp4', 'webm', 'ogg']) {
    assert.equal(classificarMidia({ ...unidade, tipoConteudo: 'VIDEO', urlMidia: `https://example.test/video.${formato}?v=1#t=10` }), 'video')
  }
})
test('vídeo de plataforma e slides preservam abertura externa', () => {
  assert.equal(classificarMidia({ ...unidade, tipoConteudo: 'VIDEO', urlMidia: 'https://www.youtube.com/watch?v=exemplo' }), 'externa')
  assert.equal(classificarMidia({ ...unidade, tipoConteudo: 'SLIDE', urlMidia: 'https://example.test/slides.pdf' }), 'externa')
})
