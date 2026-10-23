// Cliente HTTP do back. Todas as chamadas passam por aqui.
// '/api/v1' é repassado ao back pelo proxy do Vite (ver vite.config.ts).

const BASE = '/api/v1'
const TOKEN_KEY = 'japiim_token'

export function getToken() {
  try {
    return localStorage.getItem(TOKEN_KEY)
  } catch {
    return null
  }
}

export function setToken(token: string | null) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token)
    else localStorage.removeItem(TOKEN_KEY)
  } catch {
    /* navegador sem localStorage: segue sem salvar */
  }
}

export interface ErroCampo {
  campo: string
  mensagem: string
}

// Erro padrão do back: { message, details? }.
export class ApiError extends Error {
  status: number
  details: ErroCampo[]
  constructor(status: number, message: string, details: ErroCampo[] = []) {
    super(message)
    this.status = status
    this.details = details
  }
}

// O AuthContext registra aqui o que fazer quando a sessão expira (401).
let aoExpirarSessao: (() => void) | null = null
export function onSessaoExpirada(fn: (() => void) | null) {
  aoExpirarSessao = fn
}

interface Opcoes {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  body?: unknown
}

async function enviar(path: string, { method = 'GET', body }: Opcoes) {
  const headers: Record<string, string> = {}
  const token = getToken()
  if (token) headers.Authorization = `Bearer ${token}`
  if (body !== undefined) headers['Content-Type'] = 'application/json'

  const resposta = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })

  if (!resposta.ok) {
    let dados: { message?: string; details?: ErroCampo[] } = {}
    try {
      dados = await resposta.json()
    } catch {
      /* resposta sem JSON */
    }
    // 401 com token guardado = sessão vencida. (No login o token ainda não existe.)
    if (resposta.status === 401 && token) aoExpirarSessao?.()
    throw new ApiError(
      resposta.status,
      dados.message ?? 'Não foi possível concluir a ação.',
      dados.details ?? [],
    )
  }
  return resposta
}

export async function api<T>(path: string, opcoes: Opcoes = {}): Promise<T> {
  const resposta = await enviar(path, opcoes)
  if (resposta.status === 204) return undefined as T
  return (await resposta.json()) as T
}

// Download de arquivo (exportação CSV/JSON): precisa do token, então não dá para usar <a href>.
export async function baixarArquivo(path: string, nomePadrao: string) {
  const resposta = await enviar(path, {})
  const blob = await resposta.blob()
  const disposicao = resposta.headers.get('Content-Disposition') ?? ''
  const nome = /filename="?([^";]+)"?/.exec(disposicao)?.[1] ?? nomePadrao
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = nome
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

// Mensagem pronta para mostrar na tela (inclui os campos inválidos do 422).
export function mensagemDeErro(erro: unknown) {
  if (erro instanceof ApiError) return erro.message
  return 'Não foi possível conectar ao servidor. Verifique se o back está rodando.'
}

export function detalhesDeErro(erro: unknown): string[] {
  return erro instanceof ApiError ? erro.details.map((d) => d.mensagem) : []
}
