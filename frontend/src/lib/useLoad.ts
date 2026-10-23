import { useCallback, useEffect, useState } from 'react'

// Busca dados quando a tela abre (e de novo quando as dependências mudam).
// Devolve { data, error, loading, reload }.
export function useLoad<T>(loader: () => Promise<T>, deps: unknown[]) {
  const [estado, setEstado] = useState<{ data: T | null; error: unknown; loading: boolean }>({
    data: null,
    error: null,
    loading: true,
  })
  const [versao, setVersao] = useState(0)

  useEffect(() => {
    let ativo = true
    loader().then(
      (data) => ativo && setEstado({ data, error: null, loading: false }),
      (error) => ativo && setEstado({ data: null, error, loading: false }),
    )
    return () => {
      ativo = false
    }
    // loader muda a cada render; quem controla a busca são as deps passadas.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, versao])

  const reload = useCallback(() => {
    setEstado((s) => ({ ...s, loading: true }))
    setVersao((v) => v + 1)
  }, [])

  return { ...estado, reload }
}
