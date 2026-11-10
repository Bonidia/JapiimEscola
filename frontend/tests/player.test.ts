import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter } from 'react-router'
import { Player } from '../src/pages/ModulePage'
import type { ProgressoDetalhe, Unidade } from '../src/lib/types'

const unidades: Unidade[] = ['primeira', 'retomada', 'terceira'].map((id, i) => ({
  id, ordem: i + 1, tipoConteudo: 'TEXTO', conteudoTexto: `conteudo-${id}`, urlMidia: null,
}))
const progresso: ProgressoDetalhe = {
  totalUnidades: 3, unidadesConcluidas: 2, percentualProgresso: 67,
  unidadeRetomada: { id: 'retomada', ordem: 2 }, atividade: null, concluido: false,
}
function render(visao: ProgressoDetalhe) {
  return renderToStaticMarkup(createElement(MemoryRouter, null, createElement(Player, {
    id: 'm', dados: { etapa: 'estudo', modulo: { id: 'm', titulo: 'Teste', duracaoEstimadaMinutos: 5, unidadesConteudo: unidades }, progresso: visao, atividade: null }, recarregar: () => {},
  })))
}
test('player usa o ID registrado apesar da contagem e de percentuais divergentes', () => {
  // Divergências intencionais isolam a origem da seleção: o ID, não os resumos.
  for (const percentualProgresso of [0, 50, 67, 100]) {
    const html = render({ ...progresso, percentualProgresso })
    assert.match(html, /conteudo-retomada/)
    assert.doesNotMatch(html, /conteudo-primeira|conteudo-terceira/)
    assert.match(html, /aria-label="Unidade 2"/)
  }
})
test('player não renderiza outra unidade para mascarar ID de retomada inexistente', () => {
  const html = render({ ...progresso, unidadeRetomada: { id: 'ausente', ordem: 1 } })
  assert.match(html, /não identifica uma unidade de retomada válida/)
  assert.doesNotMatch(html, /conteudo-primeira|conteudo-retomada|conteudo-terceira/)
})
