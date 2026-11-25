import { afterEach, test } from 'node:test'
import assert from 'node:assert/strict'
import { carregarModulo } from '../src/lib/carregarModulo'
import { carregarDiagnostico } from '../src/lib/diagnostico'
import { api, ApiError } from '../src/lib/api'
import { indiceRetomada } from '../src/lib/retomada'
import type { ProgressoDetalhe } from '../src/lib/types'

const fetchOriginal = globalThis.fetch
afterEach(() => { globalThis.fetch = fetchOriginal })

function simular(respostas: Record<string, { status?: number; body: unknown }>) {
  const chamadas: string[] = []
  globalThis.fetch = async (input) => {
    const path = String(input).replace('/api/v1', '')
    chamadas.push(path)
    const resposta = respostas[path]
    assert.ok(resposta, `Consulta inesperada: ${path}`)
    return Response.json(resposta.body, { status: resposta.status ?? 200 })
  }
  return chamadas
}

const diagnostico = '/micromodulos/m/diagnostico'
const modulo = '/micromodulos/m'
const progresso = '/me/micromodulos/m/progresso'
const atividade = '/micromodulos/m/atividade'
const semDiagnostico = { status: 404, body: { message: 'Este micromódulo não possui diagnóstico configurado.' } }
const semAtividade = { status: 404, body: { message: 'Este micromódulo não possui atividade.' } }

test('diagnóstico pendente impede consultas de conteúdo, progresso e atividade', async () => {
  const chamadas = simular({ [diagnostico]: { body: { jaRealizado: false, questoes: [{ id: 'q' }] } } })
  assert.deepEqual(await carregarModulo('m'), { etapa: 'diagnostico' })
  assert.deepEqual(chamadas, [diagnostico])
})

test('questões vazias continuam pendentes; não liberam estudo nem significam conclusão', async () => {
  const chamadas = simular({ [diagnostico]: { body: { jaRealizado: false, questoes: [] } } })
  assert.deepEqual(await carregarModulo('m'), { etapa: 'diagnostico' })
  assert.deepEqual(chamadas, [diagnostico])
})

for (const estado of [{ body: { jaRealizado: true, nota: '100' } }, semDiagnostico]) {
  test(`estudo após ${estado === semDiagnostico ? 'ausência específica' : 'conclusão explícita'} confirma catálogo antes das demais consultas`, async () => {
    const primeira = { id: 'u', ordem: 1, tipoConteudo: 'TEXTO', conteudoTexto: 'Linha 1\nLinha 2', urlMidia: null }
    const chamadas = simular({
      [diagnostico]: estado,
      [modulo]: { body: { id: 'm', titulo: 'Teste', unidadesConteudo: [primeira] } },
      [progresso]: { body: { unidadesConcluidas: 0, unidadeRetomada: { id: 'u', ordem: 1 } } },
      [atividade]: semAtividade,
    })
    const dados = await carregarModulo('m')
    assert.equal(dados.etapa, 'estudo')
    if (dados.etapa !== 'estudo') assert.fail('Estudo não carregado')
    assert.deepEqual(dados.modulo.unidadesConteudo[0], primeira)
    assert.equal(dados.progresso.unidadesConcluidas, 0)
    assert.equal(dados.atividade, null)
    assert.deepEqual(chamadas, [diagnostico, modulo, progresso, atividade])
  })
}

for (const status of [401, 403, 404, 409, 422, 500]) {
  test(`erro ${status} genérico de diagnóstico não libera conteúdo`, async () => {
    const chamadas = simular({ [diagnostico]: { status, body: { message: 'Falha' } } })
    await assert.rejects(carregarModulo('m'), (e) => e instanceof ApiError && e.status === status)
    assert.deepEqual(chamadas, [diagnostico])
  })
}

test('módulo inexistente preserva a mensagem e não consulta conteúdo', async () => {
  const chamadas = simular({ [diagnostico]: { status: 404, body: { message: 'Micromódulo não encontrado.' } } })
  await assert.rejects(carregarDiagnostico('m'), { message: 'Micromódulo não encontrado.' })
  assert.deepEqual(chamadas, [diagnostico])
})

test('ausência de diagnóstico não supera 404 de catálogo não publicado', async () => {
  const chamadas = simular({
    [diagnostico]: semDiagnostico,
    [modulo]: { status: 404, body: { message: 'Micromódulo não encontrado.' } },
  })
  await assert.rejects(carregarModulo('m'), { status: 404 })
  assert.deepEqual(chamadas, [diagnostico, modulo])
})

test('404 genérico de atividade não é convertido em ausência', async () => {
  simular({
    [diagnostico]: semDiagnostico,
    [modulo]: { body: {} },
    [progresso]: { body: {} },
    [atividade]: { status: 404, body: { message: 'Rota não encontrada.' } },
  })
  await assert.rejects(carregarModulo('m'), { status: 404 })
})

test('falha de conexão do diagnóstico não inicia outras consultas', async () => {
  let consultas = 0
  globalThis.fetch = async () => { consultas++; throw new TypeError('offline') }
  await assert.rejects(carregarModulo('m'), TypeError)
  assert.equal(consultas, 1)
})

test('reentrada usa ID devolvido pelo GET após confirmação do POST, sem percentual como índice', async () => {
  const unidades = ['u1', 'u2', 'u3'].map((id, i) => ({ id, ordem: i + 1, tipoConteudo: 'TEXTO', conteudoTexto: 'Teste', urlMidia: null }))
  let salvo = false
  globalThis.fetch = async (input, opcoes) => {
    const path = String(input).replace('/api/v1', '')
    if (path === '/me/micromodulos/m/unidades/u1/concluir') {
      assert.equal(opcoes?.method, 'POST')
      assert.equal(opcoes?.body, undefined)
      salvo = true
      return Response.json({ unidadeRetomada: { id: 'u2', ordem: 2 } })
    }
    if (path === diagnostico) return Response.json({ jaRealizado: true, nota: '100' })
    if (path === modulo) return Response.json({ id: 'm', titulo: 'Teste', unidadesConteudo: unidades })
    if (path === atividade) return Response.json(semAtividade.body, { status: 404 })
    if (path === progresso) return Response.json({
      totalUnidades: 3, unidadesConcluidas: 2, percentualProgresso: 67,
      unidadeRetomada: { id: salvo ? 'u2' : 'u1', ordem: salvo ? 2 : 1 }, atividade: null, concluido: false,
    })
    assert.fail(`Consulta inesperada: ${path}`)
  }
  await api<ProgressoDetalhe>('/me/micromodulos/m/unidades/u1/concluir', { method: 'POST' })
  const reentrada = await carregarModulo('m')
  if (reentrada.etapa !== 'estudo') assert.fail('Deveria abrir estudo')
  const indice = indiceRetomada(reentrada.modulo.unidadesConteudo, reentrada.progresso, false)
  assert.equal(indice, 1)
  assert.equal(reentrada.modulo.unidadesConteudo[indice!].id, 'u2')
})
