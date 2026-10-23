import { Navigate, Outlet, useLocation } from 'react-router'
import { useAuth } from '../context/useAuth'
import type { Perfil } from '../lib/types'
import { Carregando } from './Feedback'

// Protege rotas: exige login e, se informado, um dos perfis (ex.: só admin/autor).
export default function RequireAuth({ perfis }: { perfis?: Perfil[] }) {
  const { usuario, carregando } = useAuth()
  const local = useLocation()

  if (carregando) return <Carregando />
  if (!usuario) return <Navigate to="/entrar" replace state={{ de: local.pathname }} />
  if (perfis && !perfis.includes(usuario.perfilAcesso)) return <Navigate to="/painel" replace />
  return <Outlet />
}
