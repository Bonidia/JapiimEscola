import type { ReactNode } from 'react'
import { NavLink } from 'react-router'
import { useAuth } from '../../context/useAuth'

// Moldura da área administrativa (menu lateral).
export default function AdminShell({ children }: { children: ReactNode }) {
  const { usuario } = useAuth()
  return (
    <section className="admin-shell">
      <aside className="admin-sidebar">
        <span className="eyebrow" style={{ color: '#9cf2f7' }}>Área restrita</span>
        <h2>Administração</h2>
        <nav className="admin-nav" aria-label="Navegação administrativa">
          <NavLink to="/admin" end>Visão geral</NavLink>
          <NavLink to="/admin/modulo">Micromódulos</NavLink>
          <NavLink to="/admin/formacoes">Formações</NavLink>
          {usuario?.perfilAcesso === 'ADMINISTRADOR' && <NavLink to="/admin/usuarios">Usuários</NavLink>}
          {/* Exportação é só do administrador no back */}
          {usuario?.perfilAcesso === 'ADMINISTRADOR' && <NavLink to="/admin/dados">Dados da pesquisa</NavLink>}
        </nav>
      </aside>
      <div className="admin-main">{children}</div>
    </section>
  )
}
