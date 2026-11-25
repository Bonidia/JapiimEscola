import { useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router'
import { useAuth } from '../context/useAuth'
import logo from '../assets/logo-page-2.png'

export default function Layout() {
  const { usuario, sair } = useAuth()
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const [menuAberto, setMenuAberto] = useState(false)

  const ehAdmin = pathname.startsWith('/admin')
  const podeAdministrar = usuario?.perfilAcesso === 'AUTOR' || usuario?.perfilAcesso === 'ADMINISTRADOR'
  // Rodapé some na tela do módulo (tela cheia) e na administração, como no protótipo.
  const esconderRodape = ehAdmin || /^\/modulo\/[^/]+$/.test(pathname)

  const links = ehAdmin
    ? [
        ['/admin', 'Visão geral'],
        ['/admin/modulo', 'Conteúdos'],
        ...(usuario?.perfilAcesso === 'ADMINISTRADOR'
          ? [['/admin/usuarios', 'Usuários'], ['/admin/dados', 'Dados']]
          : []),
      ]
    : usuario
      ? [
          ['/painel', 'Minha formação'],
          ['/certificados', 'Certificados'],
          ['/perfil', 'Meu perfil'],
          ['/validar-certificado', 'Validar certificado'],
        ]
      : [
          ['/', 'Início'],
          ['/cadastro', 'Começar formação'],
          ['/validar-certificado', 'Validar certificado'],
        ]

  async function handleSair() {
    await sair()
    navigate('/')
  }

  return (
    <>
      <a className="skip-link" href="#app">
        Pular para o conteúdo
      </a>

      <header className={`site-header ${menuAberto ? 'menu-open' : ''}`} onClick={(e) => {
        if ((e.target as HTMLElement).closest('a')) setMenuAberto(false)
      }}>
        <Link className="brand" to="/" aria-label="Japiim Educadores — página inicial">
          <span className="brand-mark" aria-hidden="true">
            <img src={logo} alt="" />
          </span>
          <span className="brand-wordmark">
            JAPIIM
            <br />
            EDUCADORES
          </span>
        </Link>

        <button
          className="mobile-menu-button"
          type="button"
          aria-label="Abrir menu"
          aria-expanded={menuAberto}
          onClick={() => setMenuAberto((a) => !a)}
        >
          <span></span>
          <span></span>
          <span></span>
        </button>

        <nav className="main-nav" aria-label="Navegação principal">
          {links.map(([to, label]) => (
            <NavLink key={to} to={to} end>
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="header-actions">
          {usuario ? (
            <>
              {podeAdministrar && !ehAdmin && (
                <Link className="btn btn-secondary btn-small" to="/admin">
                  Administração
                </Link>
              )}
              {ehAdmin && (
                <Link className="btn btn-secondary btn-small" to="/painel">
                  Área do participante
                </Link>
              )}
              <span className="status">{usuario.nomeCompleto.split(' ')[0]}</span>
              <button className="btn btn-secondary btn-small" type="button" onClick={handleSair}>
                Sair
              </button>
            </>
          ) : (
            <>
              <Link className="btn btn-secondary btn-small" to="/entrar">
                Entrar
              </Link>
              <Link className="btn btn-primary btn-small" to="/cadastro">
                Criar conta
              </Link>
            </>
          )}
        </div>
      </header>

      <main id="app" tabIndex={-1}>
        <Outlet />
      </main>

      {!esconderRodape && (
        <footer className="site-footer">
          <div>
            <strong>Japiim Educadores</strong>
            <p>Inteligência Artificial crítica, ética e acessível para professores.</p>
          </div>
          <nav aria-label="Links do rodapé">
            <Link to="/">Início</Link>
            <Link to="/validar-certificado">Validar certificado</Link>
          </nav>
        </footer>
      )}
    </>
  )
}
