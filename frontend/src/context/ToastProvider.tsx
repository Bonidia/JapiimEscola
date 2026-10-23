import { useCallback, useState, type ReactNode } from 'react'
import { ToastContext } from './toast-context'

// Aviso rápido no canto da tela (usa as classes .toast do protótipo).
export function ToastProvider({ children }: { children: ReactNode }) {
  const [avisos, setAvisos] = useState<{ id: number; texto: string }[]>([])

  const mostrar = useCallback((texto: string) => {
    const id = Date.now() + Math.random()
    setAvisos((a) => [...a, { id, texto }])
    window.setTimeout(() => setAvisos((a) => a.filter((x) => x.id !== id)), 3200)
  }, [])

  return (
    <ToastContext.Provider value={mostrar}>
      {children}
      <div className="toast-region" aria-live="polite" aria-atomic="true">
        {avisos.map((a) => (
          <div key={a.id} className="toast">
            {a.texto}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}
