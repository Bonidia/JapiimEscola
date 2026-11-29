import { useEffect, useState } from 'react'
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

  useEffect(() => {
    if (!menuAberto) return
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') setMenuAberto(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [menuAberto])

  const links: [string, string, boolean?][] = ehAdmin
    ? [
        ['/admin', 'Visão geral', true],
        ['/admin/formacoes', 'Formações', false],
        ['/admin/modulo', 'Micromódulos', false],
        ...(usuario?.perfilAcesso === 'ADMINISTRADOR'
          ? ([
              ['/admin/usuarios', 'Usuários', true],
              ['/admin/dados', 'Dados', true],
            ] as [string, string, boolean?][])
          : []),
      ]
    : usuario
      ? [
          ['/painel', 'Minha formação', true],
          ['/certificados', 'Certificados', true],
          ['/perfil', 'Meu perfil', true],
          ['/validar-certificado', 'Validar certificado', true],
        ]
      : [
          ['/', 'Início', true],
          ['/cadastro', 'Começar formação', true],
          ['/validar-certificado', 'Validar certificado', true],
        ]

  async function handleSair() {
    setMenuAberto(false)
    await sair()
    navigate('/')
  }

  return (
    <>
      <a className="skip-link" href="#app">
        Pular para o conteúdo
      </a>

      <header
        className={`site-header ${menuAberto ? 'menu-open' : ''}`}
        onClick={(e) => {
          if ((e.target as HTMLElement).closest('a')) setMenuAberto(false)
        }}
      >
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
          aria-label={menuAberto ? 'Fechar menu' : 'Abrir menu'}
          aria-expanded={menuAberto}
          aria-controls="navegacao-principal"
          onClick={() => setMenuAberto((a) => !a)}
        >
          <span></span>
          <span></span>
          <span></span>
        </button>

        <nav id="navegacao-principal" className="main-nav" aria-label="Navegação principal">
          {links.map(([to, label, exact]) => (
            <NavLink key={to} to={to} end={exact}>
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
              <span className="status" title={`${usuario.nomeCompleto} (${usuario.perfilAcesso})`}>
                {usuario.nomeCompleto.split(' ')[0]}
                {ehAdmin ? ` · ${usuario.perfilAcesso === 'ADMINISTRADOR' ? 'Admin' : 'Autor'}` : ''}
              </span>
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