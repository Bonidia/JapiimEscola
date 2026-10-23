import { useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router'
import { api } from '../lib/api'
import { Erro } from '../components/Feedback'
import AuthAside from './AuthAside'

// Abre pelo link do e-mail: /redefinir-senha?token=...
function ResetPasswordPage() {
  const [params] = useSearchParams()
  const token = params.get('token') ?? ''
  const [novaSenha, setNovaSenha] = useState('')
  const [pronto, setPronto] = useState(false)
  const [erro, setErro] = useState<unknown>(null)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setErro(null)
    try {
      await api('/auth/reset-password', { method: 'POST', body: { token, novaSenha } })
      setPronto(true)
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
          <h1 style={{ fontSize: 'clamp(2rem,5vw,3.1rem)' }}>Nova senha</h1>
          {!token && <div className="alert">Link inválido: falta o token de recuperação.</div>}
          {pronto ? (
            <div className="alert info">
              Senha redefinida com sucesso.{' '}
              <Link className="text-link" to="/entrar">
                Entrar
              </Link>
            </div>
          ) : (
            <>
              <div className="field">
                <label htmlFor="rs-senha">Nova senha</label>
                <input
                  id="rs-senha"
                  type="password"
                  minLength={8}
                  autoComplete="new-password"
                  value={novaSenha}
                  onChange={(e) => setNovaSenha(e.target.value)}
                  required
                />
              </div>
              <p className="form-note">Ao menos 8 caracteres, com letras e números.</p>
              <Erro erro={erro} />
              <button className="btn btn-primary" style={{ width: '100%', marginTop: '1.4rem' }} type="submit" disabled={!token}>
                Salvar nova senha
              </button>
            </>
          )}
        </form>
      </div>
    </section>
  )
}

export default ResetPasswordPage
