import { test } from 'node:test'
import assert from 'node:assert/strict'
import { formatarCargaHoraria, formatarCpf } from '../src/lib/certificado'

test('CPF com 11 números ganha pontuação; outro formato fica como veio', () => {
  assert.equal(formatarCpf('11122233344'), '111.222.333-44')
  assert.equal(formatarCpf('123'), '123')
})

test('carga horária em minutos, horas ou ambos; sem duração, nada', () => {
  assert.equal(formatarCargaHoraria(15), '15 min')
  assert.equal(formatarCargaHoraria(60), '1 h')
  assert.equal(formatarCargaHoraria(90), '1 h 30 min')
  assert.equal(formatarCargaHoraria(null), null)
})
