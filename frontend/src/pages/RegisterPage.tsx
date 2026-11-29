import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router'
import { useAuth } from '../context/useAuth'
import { useToast } from '../context/toast-context'
import type { DadosCadastro } from '../context/auth-context'
import { Erro } from '../components/Feedback'
import AuthAside from './AuthAside'

const ESTADOS = [
  'Acre', 'Alagoas', 'Amapá', 'Amazonas', 'Bahia', 'Ceará', 'Distrito Federal', 'Espírito Santo',
  'Goiás', 'Maranhão', 'Mato Grosso', 'Mato Grosso do Sul', 'Minas Gerais', 'Pará', 'Paraíba',
  'Paraná', 'Pernambuco', 'Piauí', 'Rio de Janeiro', 'Rio Grande do Norte', 'Rio Grande do Sul',
  'Rondônia', 'Roraima', 'Santa Catarina', 'São Paulo', 'Sergipe', 'Tocantins',
]
const REDES = ['Municipal', 'Estadual', 'Federal', 'Privada', 'Outra']

type Categoria = DadosCadastro['categoria']

function RegisterPage() {
  const { usuario, cadastrar } = useAuth()
  const toast = useToast()
  const navigate = useNavigate()
  // Todos os campos num objeto só; o nome do campo é o mesmo que o back espera.
  const [f, setF] = useState<Record<string, string>>({ categoria: 'EDUCADOR' })
  const [confirmacao, setConfirmacao] = useState('')
  const [mostrarSenha, setMostrarSenha] = useState(false)
  const [mostrarConfirmacao, setMostrarConfirmacao] = useState(false)
  const [aceite, setAceite] = useState(false)
  const [erro, setErro] = useState<unknown>(null)
  const [aviso, setAviso] = useState('')
  const [enviando, setEnviando] = useState(false)

  if (usuario) return <Navigate to="/painel" replace />

  const categoria = f.categoria as Categoria
  const campo = (nome: string) => ({
    value: f[nome] ?? '',
    onChange: (e: { target: { value: string } }) => setF({ ...f, [nome]: e.target.value }),
  })

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setErro(null)
    setAviso('')

    if (!f.nomeCompleto?.trim() || !f.municipio?.trim()) {
      return setAviso('Preencha todos os campos obrigatórios sem deixar apenas espaços.')
    }
    if (!/^[0-9]{11}$/.test(f.cpf ?? '')) {
      return setAviso('O CPF deve ter exatamente 11 números.')
    }
    if ((f.senha ?? '').length < 8 || !/[A-Za-z]/.test(f.senha) || !/[0-9]/.test(f.senha)) {
      return setAviso('A senha precisa ter ao menos 8 caracteres, com letras e números.')
    }
    if (f.senha !== confirmacao) {
      return setAviso('As senhas precisam ser iguais.')
    }

    // Só envia os campos da categoria escolhida (e os vazios ficam de fora).
    const dados = Object.fromEntries(
      Object.entries(f)
        .map(([k, v]) => [k, k === 'senha' ? v : v.trim()])
        .filter(([, v]) => v !== ''),
    ) as unknown as DadosCadastro
    dados.consentimentoPrivacidade = true

    setEnviando(true)
    try {
      await cadastrar(dados)
      toast('Conta criada com sucesso! Bem-vindo(a).')
      navigate('/painel', { replace: true })
    } catch (err) {
      setErro(err)
      setEnviando(false)
    }
  }

  return (
    <section className="auth-page">
      <AuthAside />
      <div className="auth-main">
        <form className="form-card" onSubmit={handleSubmit} aria-busy={enviando}>
          <span className="eyebrow">Primeiro acesso</span>
          <h1 style={{ fontSize: 'clamp(2rem,5vw,3.1rem)' }}>Crie sua conta</h1>
          <p>Conte um pouco sobre você para organizarmos sua formação e seu certificado.</p>
          <div className="form-grid">
            <div className="field full">
              <label htmlFor="nome">Nome completo</label>
              <input id="nome" autoComplete="name" required {...campo('nomeCompleto')} />
            </div>
            <div className="field">
              <label htmlFor="email">E-mail</label>
              <input id="email" type="email" autoComplete="email" required {...campo('email')} />
            </div>
            <div className="field">
              <label htmlFor="cpf">CPF (só números)</label>
              <input
                id="cpf"
                inputMode="numeric"
                maxLength={11}
                required
                value={f.cpf ?? ''}
                onChange={(e) => setF({ ...f, cpf: e.target.value.replace(/\D/g, '').slice(0, 11) })}
              />
            </div>
            <div className="field">
              <label htmlFor="telefone">Telefone (opcional)</label>
              <input id="telefone" type="tel" autoComplete="tel" {...campo('telefone')} />
            </div>
            <div className="field">
              <label htmlFor="categoria">Você é</label>
              <select id="categoria" required {...campo('categoria')}>
                <option value="EDUCADOR">Educador(a)</option>
                <option value="ESTUDANTE">Estudante</option>
                <option value="OUTRO">Outro</option>
              </select>
            </div>
            <div className="field">
              <label htmlFor="estado">Estado</label>
              <select id="estado" required {...campo('estado')}>
                <option value="">Selecione</option>
                {ESTADOS.map((uf) => (
                  <option key={uf}>{uf}</option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="municipio">Município</label>
              <input id="municipio" autoComplete="address-level2" required {...campo('municipio')} />
            </div>

            {/* Campos extras mudam conforme a categoria (regra do back, RF01) */}
            {categoria !== 'OUTRO' && (
              <>
                <div className="field">
                  <label htmlFor="instituicao">Instituição</label>
                  <input id="instituicao" required {...campo('instituicao')} />
                </div>
                <div className="field">
                  <label htmlFor="rede">Rede de ensino</label>
                  <select id="rede" required {...campo('redeEnsino')}>
                    <option value="">Selecione</option>
                    {REDES.map((r) => (
                      <option key={r}>{r}</option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label htmlFor="comunidade">Perfil da comunidade escolar</label>
                  <input id="comunidade" required {...campo('perfilComunidade')} />
                </div>
              </>
            )}
            {categoria === 'EDUCADOR' && (
              <>
                <div className="field">
                  <label htmlFor="atuacao">Nível de atuação</label>
                  <input id="atuacao" placeholder="Ex.: Ensino Fundamental" required {...campo('nivelAtuacao')} />
                </div>
                <div className="field">
                  <label htmlFor="experiencia">Tempo de experiência</label>
                  <input id="experiencia" placeholder="Ex.: 5 anos" required {...campo('tempoExperiencia')} />
                </div>
              </>
            )}
            {categoria === 'ESTUDANTE' && (
              <div className="field">
                <label htmlFor="nivelEnsino">Nível de ensino</label>
                <input id="nivelEnsino" required {...campo('nivelEnsino')} />
              </div>
            )}
            {categoria === 'OUTRO' && (
              <div className="field full">
                <label htmlFor="contexto">Conte seu contexto</label>
                <textarea id="contexto" required {...campo('contextoLivre')} />
              </div>
            )}

            <div className="field">
              <label htmlFor="senha">Senha</label>
              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                <input
                  id="senha"
                  type={mostrarSenha ? 'text' : 'password'}
                  minLength={8}
                  autoComplete="new-password"
                  aria-describedby="regra-senha"
                  required
                  style={{ flex: 1 }}
                  {...campo('senha')}
                />
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setMostrarSenha((v) => !v)}
                  aria-pressed={mostrarSenha}
                  aria-label={mostrarSenha ? 'Ocultar senha' : 'Mostrar senha'}
                >
                  {mostrarSenha ? 'Ocultar' : 'Mostrar'}
                </button>
              </div>
            </div>
            <div className="field">
              <label htmlFor="confirmar">Confirmar senha</label>
              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                <input
                  id="confirmar"
                  type={mostrarConfirmacao ? 'text' : 'password'}
                  minLength={8}
                  autoComplete="new-password"
                  value={confirmacao}
                  onChange={(e) => setConfirmacao(e.target.value)}
                  required
                  style={{ flex: 1 }}
                />
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setMostrarConfirmacao((v) => !v)}
                  aria-pressed={mostrarConfirmacao}
                  aria-label={mostrarConfirmacao ? 'Ocultar confirmação de senha' : 'Mostrar confirmação de senha'}
                >
                  {mostrarConfirmacao ? 'Ocultar' : 'Mostrar'}
                </button>
              </div>
            </div>
            <label className="checkbox-field field full">
              <input type="checkbox" checked={aceite} onChange={(e) => setAceite(e.target.checked)} required />
              <span>
                Li as informações de privacidade e concordo com o uso dos dados para acompanhamento da formação.
              </span>
            </label>
          </div>
          <p id="regra-senha" className="form-note">
            A senha precisa ter ao menos 8 caracteres, com letras e números.
          </p>
          {aviso && (
            <div className="alert" role="alert">
              {aviso}
            </div>
          )}
          <Erro erro={erro} />
          <div className="form-actions">
            <Link className="text-link" to="/entrar">
              Já tenho cadastro
            </Link>
            <button className="btn btn-primary" type="submit" disabled={enviando}>
              {enviando ? 'Criando conta…' : (
                <>
                  Criar conta e continuar <span aria-hidden="true">→</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </section>
  )
}

export default RegisterPage