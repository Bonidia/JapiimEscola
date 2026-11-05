import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import ConteudoUnidade from '../src/components/ConteudoUnidade'
import type { Unidade } from '../src/lib/types'

const base: Unidade = { id: 'u', ordem: 2, tipoConteudo: 'TEXTO', conteudoTexto: 'Texto <script>\nLinha 2', urlMidia: null }
const render = (unidade: Unidade) => renderToStaticMarkup(createElement(ConteudoUnidade, { unidade, onDisponibilidade: () => {} }))

test('texto é renderizado como texto, sem interpretar HTML', () => {
  const html = render(base)
  assert.match(html, /Texto &lt;script&gt;/)
  assert.doesNotMatch(html, /<script>/)
})
test('texto ausente mostra erro em vez de conteúdo vazio', () => {
  assert.match(render({ ...base, conteudoTexto: null }), /role="alert"/)
})
test('imagem oferece descrição e estado inicial de carregamento', () => {
  const html = render({ ...base, tipoConteudo: 'IMAGEM', urlMidia: 'https://example.test/a.png' })
  assert.match(html, /role="status"/)
  assert.match(html, /<img/)
  assert.match(html, /alt=/)
})
test('URL inválida não gera imagem ou link ativo', () => {
  const html = render({ ...base, tipoConteudo: 'IMAGEM', urlMidia: 'javascript:alert(1)' })
  assert.match(html, /Mídia ausente ou endereço inválido/)
  assert.doesNotMatch(html, /<img|href=/)
})
test('vídeo direto preserva controles nativos', () => {
  assert.match(render({ ...base, tipoConteudo: 'VIDEO', urlMidia: 'https://example.test/a.mp4' }), /<video[^>]*controls/)
})
test('slides preservam link externo identificado como nova aba', () => {
  const html = render({ ...base, tipoConteudo: 'SLIDE', urlMidia: 'https://example.test/a.pdf' })
  assert.match(html, /target="_blank"/)
  assert.match(html, /rel="noreferrer"/)
  assert.match(html, /nova aba/)
})
