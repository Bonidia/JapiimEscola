import type { Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterEach, describe, expect, it } from 'vitest'
import { get, post } from './helpers/api.js'

const ORIGEM_PERMITIDA = 'http://localhost:5173'
const ORIGEM_ESTRANHA = 'https://site-malicioso.example'

let extra: Server | undefined

// Sobe uma instância própria da API, com o ambiente que o teste precisa. Usada
// para o limite por IP, que na suíte fica alto de propósito.
async function subirApi(variaveis: Record<string, string>) {
  const anteriores = Object.entries(variaveis).map(([chave]) => [chave, process.env[chave]] as const)
  Object.assign(process.env, variaveis)

  const { createApp } = await import('../src/app.js')
  extra = createApp().listen(0)
  await new Promise<void>((resolve) => extra!.once('listening', resolve))

  for (const [chave, valor] of anteriores) {
    if (valor === undefined) delete process.env[chave]
    else process.env[chave] = valor
  }

  // A origem, sem prefixo: /health fica na raiz e o resto sob /api/v1.
  return `http://localhost:${(extra.address() as AddressInfo).port}`
}

afterEach(async () => {
  await new Promise<void>((resolve) => (extra ? extra.close(() => resolve()) : resolve()))
  extra = undefined
})

describe('CORS', () => {
  it('responde normalmente a uma chamada sem Origin', async () => {
    const { headers, status } = await get('/micromodulos')

    // Chamada de servidor (sem navegador): segue o fluxo normal e cai no 401 por falta de token.
    expect(status).toBe(401)
    // Sem cabeçalho Origin (chamada de servidor, não de navegador) a API responde normalmente.
    expect(headers.get('access-control-allow-origin')).toBeNull()
  })

  it('responde ao preflight da origem permitida', async () => {
    const origem = await subirApi({ APP_URL: ORIGEM_PERMITIDA })
    const resposta = await fetch(`${origem}/api/v1/auth/login`, {
      method: 'OPTIONS',
      headers: {
        Origin: ORIGEM_PERMITIDA,
        'Access-Control-Request-Method': 'POST',
        'Access-Control-Request-Headers': 'content-type',
      },
    })

    expect(resposta.status).toBeLessThan(300)
    expect(resposta.headers.get('access-control-allow-origin')).toBe(ORIGEM_PERMITIDA)
  })

  it('não autoriza uma origem de fora da lista', async () => {
    const origem = await subirApi({ APP_URL: ORIGEM_PERMITIDA })
    const resposta = await fetch(`${origem}/health`, { headers: { Origin: ORIGEM_ESTRANHA } })

    // Sem o cabeçalho de liberação, o navegador recusa a resposta.
    expect(resposta.headers.get('access-control-allow-origin')).toBeNull()
  })

  it('aceita mais de uma origem em CORS_ORIGINS', async () => {
    const outra = 'https://japiim.utfpr.edu.br'
    const base = await subirApi({ CORS_ORIGINS: `${ORIGEM_PERMITIDA}, ${outra}` })

    for (const permitida of [ORIGEM_PERMITIDA, outra]) {
      const resposta = await fetch(`${base}/health`, { headers: { Origin: permitida } })
      expect(resposta.headers.get('access-control-allow-origin')).toBe(permitida)
    }
  })
})

describe('Cabeçalhos de segurança', () => {
  it('o helmet responde com os cabeçalhos padrão', async () => {
    const { headers } = await get('/micromodulos')

    expect(headers.get('x-content-type-options')).toBe('nosniff')
    expect(headers.get('x-frame-options')).toBe('SAMEORIGIN')
    // O helmet também remove a assinatura do Express.
    expect(headers.get('x-powered-by')).toBeNull()
  })
})

describe('Limite por IP nas rotas de autenticação (RNF05)', () => {
  it('bloqueia o excesso de tentativas de login e libera as outras rotas', async () => {
    const base = await subirApi({ RATE_LIMIT_AUTH_MAX: '3' })

    const tentar = () =>
      fetch(`${base}/api/v1/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'ninguem@teste.local', senha: 'SenhaErrada1' }),
      })

    // As 3 primeiras passam pelo limite e falham na autenticação (401).
    for (let i = 0; i < 3; i++) expect((await tentar()).status).toBe(401)

    const bloqueada = await tentar()
    expect(bloqueada.status).toBe(429)
    expect((await bloqueada.json()).message).toContain('Muitas tentativas')

    // O limite é só das rotas de autenticação: o resto da API continua respondendo.
    expect((await fetch(`${base}/health`)).status).toBe(200)
  })

  it('a recuperação de senha também é limitada', async () => {
    const base = await subirApi({ RATE_LIMIT_AUTH_MAX: '2' })

    const pedir = () =>
      fetch(`${base}/api/v1/auth/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'ninguem@teste.local' }),
      })

    for (let i = 0; i < 2; i++) expect((await pedir()).status).toBeLessThan(300)
    expect((await pedir()).status).toBe(429)
  })

  it('na suíte o limite fica alto, para não atrapalhar os outros testes', async () => {
    // Confirma que a configuração do vitest está valendo: muitos logins seguidos
    // na instância compartilhada continuam chegando ao 401, e não ao 429.
    for (let i = 0; i < 12; i++) {
      const { status } = await post('/auth/login', undefined, {
        email: 'ninguem@teste.local',
        senha: 'SenhaErrada1',
      })
      expect(status).toBe(401)
    }
  })
})
