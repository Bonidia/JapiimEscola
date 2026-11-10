import { test } from 'node:test'
import assert from 'node:assert/strict'
import { indiceRetomada, limiteNavegacao } from '../src/lib/retomada'
import type { ProgressoDetalhe, Unidade } from '../src/lib/types'

const unidades: Unidade[] = ['u3', 'u1', 'u2'].map((id, i) => ({
  id, ordem: i + 1, tipoConteudo: 'TEXTO', conteudoTexto: 'Teste', urlMidia: null,
}))
const base: ProgressoDetalhe = {
  totalUnidades: 3, unidadesConcluidas: 2, percentualProgresso: 67,
  unidadeRetomada: { id: 'u1', ordem: 2 }, atividade: null, concluido: false,
}

test('abre no ID retornado mesmo com contagem e percentual apontando outro índice', () => {
  assert.equal(indiceRetomada(unidades, base, false), 1)
  assert.equal(limiteNavegacao(unidades, base), 1)
  assert.equal(indiceRetomada(unidades, { ...base, percentualProgresso: 0 }, false), 1)
})
test('retomada segue ID após reordenação, sem usar a ordem antiga retornada', () => {
  assert.equal(indiceRetomada([...unidades].reverse(), base, false), 1)
  assert.equal(indiceRetomada([unidades[1], unidades[0], unidades[2]], base, false), 0)
})
test('ID ausente no catálogo ou retomada nula com unidades pendentes expõem inconsistência', () => {
  for (const unidadeRetomada of [null, { id: 'inexistente', ordem: 1 }]) {
    assert.equal(indiceRetomada(unidades, { ...base, unidadeRetomada }, false), null)
    assert.equal(limiteNavegacao(unidades, { ...base, unidadeRetomada }), null)
  }
})
test('todas as unidades concluídas abrem a atividade quando existe, ou a última unidade', () => {
  const concluido = { ...base, unidadesConcluidas: 3, unidadeRetomada: null }
  assert.equal(indiceRetomada(unidades, concluido, true), 3)
  assert.equal(indiceRetomada(unidades, concluido, false), 2)
  assert.equal(limiteNavegacao(unidades, concluido), 3)
})
test('catálogo vazio válido permite apresentar ausência de conteúdo sem inferir uma unidade', () => {
  assert.equal(indiceRetomada([], { ...base, unidadesConcluidas: 0, unidadeRetomada: null }, false), 0)
})
