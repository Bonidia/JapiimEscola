import type { Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { createApp } from '../../src/app.js'
import { prisma } from '../../src/lib/prisma.js'

let servidor: Server | undefined
let base = ''

export async function iniciarApi() {
  servidor = createApp().listen(0)
  await new Promise<void>((resolve) => servidor!.once('listening', resolve))
  base = `http://localhost:${(servidor.address() as AddressInfo).port}/api/v1`
}

export async function encerrarApi() {
  await new Promise<void>((resolve) => (servidor ? servidor.close(() => resolve()) : resolve()))
  await prisma.$disconnect()
}

interface Opcoes {
  token?: string
  corpo?: unknown
}

// Chama a API e devolve o status, os cabeçalhos, o texto bruto e o corpo em JSON
// (quando houver).
export async function api(metodo: string, caminho: string, { token, corpo }: Opcoes = {}) {
  const resposta = await fetch(base + caminho, {
    method: metodo,
    headers: {
      ...(corpo !== undefined ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: corpo !== undefined ? JSON.stringify(corpo) : undefined,
  })
  // ignoreBOM mantém o BOM do CSV no texto, para que os testes possam conferi-lo.
  const texto = new TextDecoder('utf-8', { ignoreBOM: true }).decode(await resposta.arrayBuffer())
  const json =
    (resposta.headers.get('content-type') ?? '').includes('json') && texto
      ? JSON.parse(texto)
      : null

  return { status: resposta.status, headers: resposta.headers, texto, body: json }
}

export const get = (caminho: string, token?: string) => api('GET', caminho, { token })
export const post = (caminho: string, token: string | undefined, corpo?: unknown) =>
  api('POST', caminho, { token, corpo })
export const patch = (caminho: string, token: string | undefined, corpo?: unknown) =>
  api('PATCH', caminho, { token, corpo })
export const put = (caminho: string, token: string | undefined, corpo?: unknown) =>
  api('PUT', caminho, { token, corpo })
export const del = (caminho: string, token?: string) => api('DELETE', caminho, { token })
