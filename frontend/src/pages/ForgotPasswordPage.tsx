import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { api } from '../lib/api'
import { Erro } from '../components/Feedback'
import AuthAside from './AuthAside'

// RF13 — pede o e-mail de recuperação. O back responde igual exista ou não o e-mail.
function ForgotPasswordPage() {
  const [email, setEmail] = useState('')
  const [mensagem, setMensagem] = useState('')
  const [tokenDev, setTokenDev] = useState('')
  const [erro, setErro] = useState<unknown>(null)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setErro(null)
    try {
      const r = await api<{ mensagem: string; token?: string }>('/auth/forgot-password', {
        method: 'POST',
        body: { email },
      })
      setMensagem(r.mensagem)
      // O back só devolve o token em desenvolvimento e sem SMTP configurado.
      setTokenDev(r.token ?? '')
    } catch (err) {
      setErro(err)
    }
  }

  return (
    <section className="auth-page">
      <AuthAside />
      <div className="auth-main">
        <form className="form-card narrow" onSubmit={handleSubmit}>
          <span className="eyebrow">Recuperar acesso</span>
          <h1 style={{ fontSize: 'clamp(2rem,5vw,3.1rem)' }}>Esqueci minha senha</h1>
          <p>Informe seu e-mail e enviaremos as instruções.</p>
          <div className="field">
            <label htmlFor="fp-email">E-mail</label>
            <input id="fp-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </div>
          <Erro erro={erro} />
          {mensagem && <div className="alert info">{mensagem}</div>}
          {tokenDev && (
            <div className="alert info">
              Modo desenvolvimento (sem e-mail configurado):{' '}
              <Link className="text-link" to={`/redefinir-senha?token=${tokenDev}`}>
                abrir link de redefinição
              </Link>
            </div>
          )}
          <button className="btn btn-primary" style={{ width: '100%', marginTop: '1.4rem' }} type="submit">
            Enviar instruções
          </button>
          <p className="form-note">
            <Link className="text-link" to="/entrar">
              Voltar para o login
            </Link>
          </p>
        </form>
      </div>
    </section>
  )
}

export default ForgotPasswordPage
