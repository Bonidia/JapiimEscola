import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { api } from '../lib/api'
import { useLoad } from '../lib/useLoad'
import { useAuth } from '../context/useAuth'
import { useToast } from '../context/toast-context'
import { Carregando, Erro } from '../components/Feedback'

type PerfilResposta = { usuario: { nomeCompleto: string; email: string }; participante: { cpf: string; categoria: string; estado: string; municipio: string; telefone: string | null; instituicao: string | null; redeEnsino: string | null; nivelAtuacao: string | null; nivelEnsino: string | null; tempoExperiencia: string | null; perfilComunidade: string | null; contextoLivre: string | null } | null }
export default function ProfilePage() {
  const { sair } = useAuth(); const navigate = useNavigate(); const toast = useToast()
  const { data, error, loading } = useLoad(() => api<PerfilResposta>('/me'), [])
  const [nomeCompleto, setNome] = useState<string | null>(null); const [telefone, setTelefone] = useState<string | null>(null)
  const [estado, setEstado] = useState<string | null>(null); const [municipio, setMunicipio] = useState<string | null>(null)
  const [instituicao, setInstituicao] = useState<string | null>(null); const [redeEnsino, setRede] = useState<string | null>(null)
  const [nivelAtuacao, setNivelAtuacao] = useState<string | null>(null); const [nivelEnsino, setNivelEnsino] = useState<string | null>(null)
  const [tempoExperiencia, setTempo] = useState<string | null>(null); const [perfilComunidade, setComunidade] = useState<string | null>(null); const [contextoLivre, setContexto] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false); const [erroSalvar, setErroSalvar] = useState<unknown>(null)
  if (loading) return <Carregando />
  if (error || !data) return <section className="page-shell"><Erro erro={error} /></section>
  const p = data.participante
  async function salvar(e: FormEvent) {
    e.preventDefault(); setSalvando(true); setErroSalvar(null)
    const body = { ...(nomeCompleto !== null ? { nomeCompleto } : {}), ...(telefone !== null ? { telefone: telefone || null } : {}), ...(estado !== null ? { estado } : {}), ...(municipio !== null ? { municipio } : {}), ...(instituicao !== null ? { instituicao: instituicao || null } : {}), ...(redeEnsino !== null ? { redeEnsino: redeEnsino || null } : {}), ...(nivelAtuacao !== null ? { nivelAtuacao: nivelAtuacao || null } : {}), ...(nivelEnsino !== null ? { nivelEnsino: nivelEnsino || null } : {}), ...(tempoExperiencia !== null ? { tempoExperiencia: tempoExperiencia || null } : {}), ...(perfilComunidade !== null ? { perfilComunidade: perfilComunidade || null } : {}), ...(contextoLivre !== null ? { contextoLivre: contextoLivre || null } : {}) }
    try { await api('/me', { method: 'PATCH', body }); toast('Perfil atualizado.'); window.location.reload() }
    catch (e) { setErroSalvar(e) } finally { setSalvando(false) }
  }
  async function excluirConta() {
    const confirmado = window.confirm('Tem certeza de que deseja solicitar a exclusão da sua conta? Esta ação é permanente e remove também seu progresso, respostas e certificados.')
    if (!confirmado) return
    const segunda = window.prompt('Para confirmar, digite EXCLUIR')
    if (segunda !== 'EXCLUIR') return
    try { await api('/me', { method: 'DELETE' }); await sair(); navigate('/', { replace: true }) }
    catch (e) { setErroSalvar(e) }
  }
  return <section className="page-shell"><div className="page-heading"><div><span className="eyebrow">Conta</span><h1>Meu perfil</h1><p>Atualize seus dados de participante. E-mail, CPF e categoria não podem ser alterados nesta tela.</p></div><Link className="btn btn-secondary" to="/painel">Voltar</Link></div>
    <form className="card editor-card" onSubmit={salvar}><Erro erro={erroSalvar} /><div className="form-grid">
      <div className="field full"><label htmlFor="perfil-nome">Nome completo</label><input id="perfil-nome" defaultValue={data.usuario.nomeCompleto} onChange={(e) => setNome(e.target.value)} required /></div>
      <div className="field"><label>E-mail</label><input value={data.usuario.email} readOnly /></div><div className="field"><label>CPF</label><input value={p?.cpf ?? 'Não informado'} readOnly /></div>
      <div className="field"><label htmlFor="perfil-telefone">Telefone</label><input id="perfil-telefone" defaultValue={p?.telefone ?? ''} onChange={(e) => setTelefone(e.target.value)} /></div>
      <div className="field"><label htmlFor="perfil-estado">Estado</label><input id="perfil-estado" defaultValue={p?.estado ?? ''} onChange={(e) => setEstado(e.target.value)} required /></div>
      <div className="field"><label htmlFor="perfil-municipio">Município</label><input id="perfil-municipio" defaultValue={p?.municipio ?? ''} onChange={(e) => setMunicipio(e.target.value)} required /></div>
      <div className="field"><label htmlFor="perfil-instituicao">Instituição</label><input id="perfil-instituicao" defaultValue={p?.instituicao ?? ''} onChange={(e) => setInstituicao(e.target.value)} /></div>
      <div className="field"><label htmlFor="perfil-rede">Rede de ensino</label><input id="perfil-rede" defaultValue={p?.redeEnsino ?? ''} onChange={(e) => setRede(e.target.value)} /></div>
      {p?.categoria === 'EDUCADOR' && <><div className="field"><label htmlFor="perfil-nivel-atuacao">Nível de atuação</label><input id="perfil-nivel-atuacao" defaultValue={p.nivelAtuacao ?? ''} onChange={(e) => setNivelAtuacao(e.target.value)} /></div><div className="field"><label htmlFor="perfil-tempo">Tempo de experiência</label><input id="perfil-tempo" defaultValue={p.tempoExperiencia ?? ''} onChange={(e) => setTempo(e.target.value)} /></div></>}
      {p?.categoria === 'ESTUDANTE' && <div className="field"><label htmlFor="perfil-nivel-ensino">Nível de ensino</label><input id="perfil-nivel-ensino" defaultValue={p.nivelEnsino ?? ''} onChange={(e) => setNivelEnsino(e.target.value)} /></div>}
      <div className="field"><label htmlFor="perfil-comunidade">Perfil da comunidade</label><input id="perfil-comunidade" defaultValue={p?.perfilComunidade ?? ''} onChange={(e) => setComunidade(e.target.value)} /></div>
      {p?.categoria === 'OUTRO' && <div className="field full"><label htmlFor="perfil-contexto">Conte um pouco sobre seu contexto</label><textarea id="perfil-contexto" defaultValue={p.contextoLivre ?? ''} onChange={(e) => setContexto(e.target.value)} /></div>}
    </div><button className="btn btn-primary" disabled={salvando}>{salvando ? 'Salvando…' : 'Salvar alterações'}</button></form>
    <div className="card editor-card" style={{ marginTop: '1.5rem' }}><h2>Exclusão da conta</h2><p>A solicitação remove sua conta e os dados associados, incluindo progresso, respostas e certificados. Essa ação não pode ser desfeita.</p><button className="btn btn-danger" type="button" onClick={() => void excluirConta()}>Solicitar exclusão da conta</button></div>
  </section>
}
