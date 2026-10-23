import { useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import { useAuth } from '../context/useAuth'
import { Erro } from '../components/Feedback'
import AuthAside from './AuthAside'

function LoginPage() {
  const { usuario, login } = useAuth()
  const navigate = useNavigate()
  const local = useLocation()
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState<unknown>(null)
  const [enviando, setEnviando] = useState(false)

  // Já logado? Vai direto para o painel.
  if (usuario) return <Navigate to="/painel" replace />

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setEnviando(true)
    setErro(null)
    try {
      await login(email, senha)
      // Volta para a página que o usuário tentou abrir antes (se houver).
      navigate((local.state as { de?: string } | null)?.de ?? '/painel', { replace: true })
    } catch (err) {
      setErro(err)
      setEnviando(false)
    }
  }

  return (
    <section className="auth-page">
      <AuthAside />
      <div className="auth-main">
        <form className="form-card narrow" onSubmit={handleSubmit}>
          <span className="eyebrow">Bem-vindo(a) de volta</span>
          <h1 style={{ fontSize: 'clamp(2rem,5vw,3.1rem)' }}>Entre na sua formação</h1>
          <p>Use o e-mail e a senha cadastrados para continuar de onde parou.</p>
          <div className="field">
            <label htmlFor="login-email">E-mail</label>
            <input
              id="login-email"
              type="email"
              placeholder="voce@exemplo.com"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div className="field" style={{ marginTop: '1rem' }}>
            <label htmlFor="login-password">Senha</label>
            <input
              id="login-password"
              type="password"
              placeholder="Digite sua senha"
              autoComplete="current-password"
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              required
            />
          </div>
          <Erro erro={erro} />
          <button
            className="btn btn-primary"
            style={{ width: '100%', marginTop: '1.4rem' }}
            type="submit"
            disabled={enviando}
          >
            Entrar
          </button>
          <p className="form-note">
            <Link className="text-link" to="/esqueci-senha">
              Esqueci minha senha
            </Link>
          </p>
          <p className="form-note">
            Ainda não tem cadastro?{' '}
            <Link className="text-link" to="/cadastro">
              Crie sua conta
            </Link>
            .
          </p>
        </form>
      </div>
    </section>
  )
}

export default LoginPage
