import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import QuestionFlow from '../src/components/QuestionFlow'

for (const rotuloFinal of ['Concluir diagnóstico', 'Finalizar avaliação']) {
  test(`${rotuloFinal}: mantém questão identificada, grupo nomeado e seleção obrigatória`, () => {
    const html = renderToStaticMarkup(createElement(QuestionFlow, {
      questoes: [{ id: 'q', enunciado: 'Questão de teste', alternativas: [{ id: 'a', texto: 'A' }, { id: 'b', texto: 'B' }] }],
      rotuloFinal, onEnviar: async () => {}, lateral: null,
    }))
    assert.match(html, /<h2[^>]*tabindex="-1"[^>]*id="titulo-q"/)
    assert.match(html, /<fieldset[^>]*aria-labelledby="titulo-q"/)
    assert.match(html, /type="radio"[^>]*required/)
    assert.match(html, /type="submit"[^>]*disabled/)
    assert.ok(html.includes(rotuloFinal))
  })
}
test('QuestionFlow vazio continua seguro para os dois consumidores', () => {
  const html = renderToStaticMarkup(createElement(QuestionFlow, { questoes: [], rotuloFinal: 'Enviar', onEnviar: async () => {}, lateral: null }))
  assert.match(html, /Nenhuma questão disponível/)
  assert.doesNotMatch(html, /<form/)
})
