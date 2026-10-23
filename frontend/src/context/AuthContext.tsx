import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api, getToken, onSessaoExpirada, setToken } from '../lib/api'
import type { Usuario } from '../lib/types'
import { AuthContext, type DadosCadastro } from './auth-context'

interface RespostaAuth {
  usuario: Usuario
  token: string
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [usuario, setUsuario] = useState<Usuario | null>(null)
  // Só "carrega" se já existe token guardado (precisa confirmar com o back).
  const [carregando, setCarregando] = useState(() => getToken() !== null)

  // Ao abrir o site com token salvo, confirma quem é o usuário.
  useEffect(() => {
    if (!getToken()) return
    api<{ usuario: Usuario }>('/me')
      .then((r) => setUsuario(r.usuario))
      .catch(() => setToken(null))
      .finally(() => setCarregando(false))
  }, [])

  // Token vencido no meio do uso: volta para o estado deslogado.
  useEffect(() => {
    onSessaoExpirada(() => {
      setToken(null)
      setUsuario(null)
    })
    return () => onSessaoExpirada(null)
  }, [])

  const entrar = useCallback((r: RespostaAuth) => {
    setToken(r.token)
    setUsuario(r.usuario)
  }, [])

  const login = useCallback(
    async (email: string, senha: string) => {
      entrar(await api<RespostaAuth>('/auth/login', { method: 'POST', body: { email, senha } }))
    },
    [entrar],
  )

  const cadastrar = useCallback(
    async (dados: DadosCadastro) => {
      entrar(await api<RespostaAuth>('/auth/register', { method: 'POST', body: dados }))
    },
    [entrar],
  )

  const sair = useCallback(async () => {
    // O logout do back não faz nada (token é só descartado), mas mantemos a chamada.
    await api('/auth/logout', { method: 'POST' }).catch(() => undefined)
    setToken(null)
    setUsuario(null)
  }, [])

  const valor = useMemo(
    () => ({ usuario, carregando, login, cadastrar, sair }),
    [usuario, carregando, login, cadastrar, sair],
  )

  return <AuthContext.Provider value={valor}>{children}</AuthContext.Provider>
}
