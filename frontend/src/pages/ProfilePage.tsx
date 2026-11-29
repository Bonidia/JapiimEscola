import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { api } from '../lib/api'
import { useLoad } from '../lib/useLoad'
import { useAuth } from '../context/useAuth'
import { useToast } from '../context/toast-context'
import { Carregando, Erro } from '../components/Feedback'
import { formatarCpf } from '../lib/certificado'

type PerfilResposta = {
  usuario: { nomeCompleto: string; email: string }
  participante: {
    cpf: string
    categoria: string
    estado: string
    municipio: string
    telefone: string | null
    instituicao: string | null
    redeEnsino: string | null
    nivelAtuacao: string | null
    nivelEnsino: string | null
    tempoExperiencia: string | null
    perfilComunidade: string | null
    contextoLivre: string | null
  } | null
}

const CATEGORIA_ROTULO: Record<string, string> = {
  EDUCADOR: 'Educador(a)',
  ESTUDANTE: 'Estudante',
  OUTRO: 'Outro perfil',
}

export default function ProfilePage() {
  const { sair } = useAuth()
  const navigate = useNavigate()
  const toast = useToast()
  const { data, error, loading, reload } = useLoad(() => api<PerfilResposta>('/me'), [])

  const [nomeCompleto, setNome] = useState<string | null>(null)
  const [telefone, setTelefone] = useState<string | null>(null)
  const [estado, setEstado] = useState<string | null>(null)
  const [municipio, setMunicipio] = useState<string | null>(null)
  const [instituicao, setInstituicao] = useState<string | null>(null)
  const [redeEnsino, setRede] = useState<string | null>(null)
  const [nivelAtuacao, setNivelAtuacao] = useState<string | null>(null)
  const [nivelEnsino, setNivelEnsino] = useState<string | null>(null)
  const [tempoExperiencia, setTempo] = useState<string | null>(null)
  const [perfilComunidade, setComunidade] = useState<string | null>(null)
  const [contextoLivre, setContexto] = useState<string | null>(null)

  const [salvando, setSalvando] = useState(false)
  const [erroSalvar, setErroSalvar] = useState<unknown>(null)

  // Confirmação acessível de exclusão de conta (sem window.prompt/confirm)
  const [confirmandoExclusao, setConfirmandoExclusao] = useState(false)
  const [textoConfirmacao, setTextoConfirmacao] = useState('')
  const [excluindo, setExcluindo] = useState(false)

  if (loading) return <Carregando />
  if (error || !data) {
    return (
      <section className="page-shell">
        <Erro erro={error} />
        <button className="btn btn-secondary" type="button" onClick={reload} style={{ marginTop: '1rem' }}>
          Tentar novamente
        </button>
      </section>
    )
  }

  const p = data.participante

  async function salvar(e: FormEvent) {
    e.preventDefault()
    setSalvando(true)
    setErroSalvar(null)
    const body = {
      ...(nomeCompleto !== null ? { nomeCompleto: nomeCompleto.trim() } : {}),
      ...(telefone !== null ? { telefone: telefone.trim() || null } : {}),
      ...(estado !== null ? { estado: estado.trim() } : {}),
      ...(municipio !== null ? { municipio: municipio.trim() } : {}),
      ...(instituicao !== null ? { instituicao: instituicao.trim() || null } : {}),
      ...(redeEnsino !== null ? { redeEnsino: redeEnsino.trim() || null } : {}),
      ...(nivelAtuacao !== null ? { nivelAtuacao: nivelAtuacao.trim() || null } : {}),
      ...(nivelEnsino !== null ? { nivelEnsino: nivelEnsino.trim() || null } : {}),
      ...(tempoExperiencia !== null ? { tempoExperiencia: tempoExperiencia.trim() || null } : {}),
      ...(perfilComunidade !== null ? { perfilComunidade: perfilComunidade.trim() || null } : {}),
      ...(contextoLivre !== null ? { contextoLivre: contextoLivre.trim() || null } : {}),
    }
    try {
      await api('/me', { method: 'PATCH', body })
      toast('Perfil atualizado com sucesso.')
      reload()
    } catch (err) {
      setErroSalvar(err)
    } finally {
      setSalvando(false)
    }
  }

  async function confirmarExclusaoConta(e: FormEvent) {
    e.preventDefault()
    if (textoConfirmacao.trim().toUpperCase() !== 'EXCLUIR') return
    setExcluindo(true)
    setErroSalvar(null)
    try {
      await api('/me', { method: 'DELETE' })
      await sair()
      toast('Sua conta foi excluída.')
      navigate('/', { replace: true })
    } catch (err) {
      setErroSalvar(err)
      setExcluindo(false)
    }
  }

  return (
    <section className="page-shell">
      <div className="page-heading">
        <div>
          <span className="eyebrow">Conta</span>
          <h1>Meu perfil</h1>
          <p>Atualize seus dados de participante. E-mail, CPF e categoria são protegidos e não podem ser alterados nesta tela.</p>
        </div>
        <Link className="btn btn-secondary" to="/painel">Voltar ao painel</Link>
      </div>

      <form className="card editor-card" onSubmit={salvar} aria-busy={salvando}>
        <Erro erro={erroSalvar} />
        <div className="form-grid">
          <div className="field full">
            <label htmlFor="perfil-nome">Nome completo</label>
            <input
              id="perfil-nome"
              defaultValue={data.usuario.nomeCompleto}
              onChange={(e) => setNome(e.target.value)}
              required
            />
          </div>

          <div className="field">
            <label htmlFor="perfil-email">E-mail (não editável)</label>
            <input id="perfil-email" value={data.usuario.email} readOnly aria-readonly="true" />
          </div>

          <div className="field">
            <label htmlFor="perfil-cpf">CPF (não editável)</label>
            <input
              id="perfil-cpf"
              value={p?.cpf ? formatarCpf(p.cpf) : 'Não informado'}
              readOnly
              aria-readonly="true"
            />
          </div>

          {p?.categoria && (
            <div className="field">
              <label htmlFor="perfil-categoria">Categoria (não editável)</label>
              <input
                id="perfil-categoria"
                value={CATEGORIA_ROTULO[p.categoria] ?? p.categoria}
                readOnly
                aria-readonly="true"
              />
            </div>
          )}

          <div className="field">
            <label htmlFor="perfil-telefone">Telefone</label>
            <input
              id="perfil-telefone"
              defaultValue={p?.telefone ?? ''}
              onChange={(e) => setTelefone(e.target.value)}
            />
          </div>

          <div className="field">
            <label htmlFor="perfil-estado">Estado</label>
            <input
              id="perfil-estado"
              defaultValue={p?.estado ?? ''}
              onChange={(e) => setEstado(e.target.value)}
              required
            />
          </div>

          <div className="field">
            <label htmlFor="perfil-municipio">Município</label>
            <input
              id="perfil-municipio"
              defaultValue={p?.municipio ?? ''}
              onChange={(e) => setMunicipio(e.target.value)}
              required
            />
          </div>

          <div className="field">
            <label htmlFor="perfil-instituicao">Instituição</label>
            <input
              id="perfil-instituicao"
              defaultValue={p?.instituicao ?? ''}
              onChange={(e) => setInstituicao(e.target.value)}
            />
          </div>

          <div className="field">
            <label htmlFor="perfil-rede">Rede de ensino</label>
            <input
              id="perfil-rede"
              defaultValue={p?.redeEnsino ?? ''}
              onChange={(e) => setRede(e.target.value)}
            />
          </div>

          {p?.categoria === 'EDUCADOR' && (
            <>
              <div className="field">
                <label htmlFor="perfil-nivel-atuacao">Nível de atuação</label>
                <input
                  id="perfil-nivel-atuacao"
                  defaultValue={p.nivelAtuacao ?? ''}
                  onChange={(e) => setNivelAtuacao(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="perfil-tempo">Tempo de experiência</label>
                <input
                  id="perfil-tempo"
                  defaultValue={p.tempoExperiencia ?? ''}
                  onChange={(e) => setTempo(e.target.value)}
                />
              </div>
            </>
          )}

          {p?.categoria === 'ESTUDANTE' && (
            <div className="field">
              <label htmlFor="perfil-nivel-ensino">Nível de ensino</label>
              <input
                id="perfil-nivel-ensino"
                defaultValue={p.nivelEnsino ?? ''}
                onChange={(e) => setNivelEnsino(e.target.value)}
              />
            </div>
          )}

          <div className="field">
            <label htmlFor="perfil-comunidade">Perfil da comunidade</label>
            <input
              id="perfil-comunidade"
              defaultValue={p?.perfilComunidade ?? ''}
              onChange={(e) => setComunidade(e.target.value)}
            />
          </div>

          {p?.categoria === 'OUTRO' && (
            <div className="field full">
              <label htmlFor="perfil-contexto">Conte um pouco sobre seu contexto</label>
              <textarea
                id="perfil-contexto"
                defaultValue={p.contextoLivre ?? ''}
                onChange={(e) => setContexto(e.target.value)}
              />
            </div>
          )}
        </div>

        <button className="btn btn-primary" type="submit" disabled={salvando}>
          {salvando ? 'Salvando…' : 'Salvar alterações'}
        </button>
      </form>

      <div className="card editor-card" style={{ marginTop: '1.5rem' }}>
        <h2>Exclusão da conta</h2>
        <p>
          A solicitação remove sua conta e os dados associados, incluindo progresso, respostas e certificados. Essa ação não pode ser desfeita.
        </p>

        {!confirmandoExclusao ? (
          <button
            className="btn btn-danger"
            type="button"
            onClick={() => {
              setConfirmandoExclusao(true)
              setTextoConfirmacao('')
            }}
          >
            Solicitar exclusão da conta
          </button>
        ) : (
          <form onSubmit={confirmarExclusaoConta} style={{ marginTop: '1rem' }} aria-busy={excluindo}>
            <div className="alert" role="alert">
              <strong>Atenção:</strong> esta ação é permanente. Digite <strong>EXCLUIR</strong> no campo abaixo para confirmar.
            </div>
            <div className="field" style={{ maxWidth: '22rem', marginTop: '0.75rem' }}>
              <label htmlFor="confirmar-exclusao-input">Confirmação</label>
              <input
                id="confirmar-exclusao-input"
                value={textoConfirmacao}
                onChange={(e) => setTextoConfirmacao(e.target.value)}
                placeholder="Digite EXCLUIR"
                autoComplete="off"
                disabled={excluindo}
              />
            </div>
            <div className="button-row" style={{ marginTop: '0.75rem' }}>
              <button
                className="btn btn-danger"
                type="submit"
                disabled={excluindo || textoConfirmacao.trim().toUpperCase() !== 'EXCLUIR'}
              >
                {excluindo ? 'Excluindo conta…' : 'Confirmar exclusão permanente'}
              </button>
              <button
                className="btn btn-secondary"
                type="button"
                disabled={excluindo}
                onClick={() => {
                  setConfirmandoExclusao(false)
                  setTextoConfirmacao('')
                }}
              >
                Cancelar
              </button>
            </div>
          </form>
        )}
      </div>
    </section>
  )
}