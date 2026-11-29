import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { api } from '../../lib/api'
import { useAuth } from '../../context/useAuth'
import { useToast } from '../../context/toast-context'

type Estado = 'RASCUNHO' | 'EM_REVISAO' | 'PUBLICADO'
type Historico = { id: string; acao: string; estadoAnterior: string | null; estadoNovo: string | null; detalhe: string | null; registradoEm: string; usuario: { id: string; nomeCompleto: string } | null }
type Autor = { id: string; nomeCompleto: string; email: string; perfilAcesso: string; atribuidoEm: string }
type UsuarioLista = { itens: { id: string; nomeCompleto: string; email: string; perfilAcesso: string }[] }

export default function EditorialPanel({ micromoduloId, statusAtual, aoAtualizar }: { micromoduloId: string; statusAtual?: Estado; aoAtualizar: () => void }) {
  const { usuario } = useAuth()
  const toast = useToast()
  const [status, setStatus] = useState<Estado>(statusAtual ?? 'RASCUNHO')
  const [statusAnterior, setStatusAnterior] = useState<Estado | undefined>(statusAtual)
  const [historico, setHistorico] = useState<Historico[]>([])
  const [autores, setAutores] = useState<Autor[]>([])
  const [usuarios, setUsuarios] = useState<UsuarioLista['itens']>([])
  const [usuarioId, setUsuarioId] = useState('')
  const [erro, setErro] = useState('')
  const [carregando, setCarregando] = useState(true)
  const [salvando, setSalvando] = useState(false)
  const administrador = usuario?.perfilAcesso === 'ADMINISTRADOR'

  if (statusAtual !== statusAnterior) {
    setStatusAnterior(statusAtual)
    if (statusAtual) setStatus(statusAtual)
  }

  const carregar = useCallback(async () => {
    setCarregando(true); setErro('')
    try {
      const [h, a] = await Promise.all([
        api<Historico[]>(`/micromodulos/${micromoduloId}/historico`),
        api<Autor[]>(`/micromodulos/${micromoduloId}/autores`),
      ])
      setHistorico(h); setAutores(a)
      if (administrador) {
        const u = await api<UsuarioLista>('/admin/usuarios?pagina=1&porPagina=100&perfil=AUTOR&ativo=true')
        setUsuarios(u.itens)
      }
    } catch (e) { setErro(e instanceof Error ? e.message : 'Não foi possível carregar os dados editoriais.') }
    finally { setCarregando(false) }
  }, [micromoduloId, administrador])

  useEffect(() => {
    let ativo = true
    async function iniciar() {
      try {
        const [h, a] = await Promise.all([
          api<Historico[]>(`/micromodulos/${micromoduloId}/historico`),
          api<Autor[]>(`/micromodulos/${micromoduloId}/autores`),
        ])
        if (ativo) {
          setHistorico(h)
          setAutores(a)
          setErro('')
        }
        if (administrador) {
          const u = await api<UsuarioLista>('/admin/usuarios?pagina=1&porPagina=100&perfil=AUTOR&ativo=true')
          if (ativo) setUsuarios(u.itens)
        }
      } catch (e) {
        if (ativo) setErro(e instanceof Error ? e.message : 'Não foi possível carregar os dados editoriais.')
      } finally {
        if (ativo) setCarregando(false)
      }
    }
    void iniciar()
    return () => { ativo = false }
  }, [micromoduloId, administrador])

  async function mudarStatus(e: FormEvent) {
    e.preventDefault(); setSalvando(true); setErro('')
    try {
      await api(`/micromodulos/${micromoduloId}/status`, { method: 'PATCH', body: { status } })
      toast('Estado editorial atualizado.'); aoAtualizar(); await carregar()
    } catch (e) { setErro(e instanceof Error ? e.message : 'Não foi possível alterar o estado.') }
    finally { setSalvando(false) }
  }

  async function adicionarAutor(e: FormEvent) {
    e.preventDefault(); if (!usuarioId) return
    setSalvando(true); setErro('')
    try {
      const atualizados = await api<Autor[]>(`/micromodulos/${micromoduloId}/autores`, { method: 'POST', body: { usuarioId } })
      setAutores(atualizados); setUsuarioId(''); toast('Autor associado ao micromódulo.'); await carregar()
    } catch (e) { setErro(e instanceof Error ? e.message : 'Não foi possível adicionar o autor.') }
    finally { setSalvando(false) }
  }

  async function removerAutor(id: string) {
    if (!window.confirm('Remover este autor do micromódulo?')) return
    setErro('')
    try {
      const atualizados = await api<Autor[]>(`/micromodulos/${micromoduloId}/autores/${id}`, { method: 'DELETE' })
      setAutores(atualizados); toast('Autoria removida.'); await carregar()
    } catch (e) { setErro(e instanceof Error ? e.message : 'Não foi possível remover o autor.') }
  }

  const disponiveis = usuarios.filter((u) => !autores.some((a) => a.id === u.id))
  return <section className="card editor-card" style={{ marginTop: '1.5rem' }}>
    <span className="eyebrow">Governança do conteúdo</span><h2>Publicação, histórico e autoria</h2>
    {erro && <p className="form-error" role="alert">{erro}</p>}
    {carregando ? <p>Carregando informações editoriais…</p> : <>
      <form onSubmit={mudarStatus} className="form-grid">
        <div className="field"><label htmlFor="estado-editorial">Estado do micromódulo</label>
          <select id="estado-editorial" value={status} onChange={(e) => setStatus(e.target.value as Estado)}>
            <option value="RASCUNHO">Rascunho</option><option value="EM_REVISAO">Em revisão</option><option value="PUBLICADO">Publicado</option>
          </select>
        </div>
        <div className="field" style={{ alignSelf: 'end' }}><button className="btn btn-primary" disabled={salvando}>Salvar estado</button></div>
      </form>
      <p className="prototype-note">A publicação exige unidades, questões e duração estimada. Se houver atividade, ela também precisa ter perguntas.</p>
      <div className="divider" />
      <h3>Autores responsáveis</h3>
      {autores.length ? <ul className="editor-list">{autores.map((a) => <li key={a.id}><span><strong>{a.nomeCompleto}</strong> · {a.email}</span>{administrador && <button className="text-link" type="button" onClick={() => void removerAutor(a.id)}>Remover</button>}</li>)}</ul> : <p>Nenhum autor associado.</p>}
      {administrador && <form onSubmit={adicionarAutor} className="form-grid" style={{ marginTop: '1rem' }}>
        <div className="field"><label htmlFor="autor-micromodulo">Adicionar autor</label><select id="autor-micromodulo" value={usuarioId} onChange={(e) => setUsuarioId(e.target.value)}><option value="">Selecione um autor</option>{disponiveis.map((u) => <option key={u.id} value={u.id}>{u.nomeCompleto} — {u.email}</option>)}</select></div>
        <div className="field" style={{ alignSelf: 'end' }}><button className="btn btn-secondary" disabled={!usuarioId || salvando}>Adicionar</button></div>
      </form>}
      {!administrador && <p className="prototype-note">Somente administradores podem alterar a lista de autores.</p>}
      <div className="divider" />
      <h3>Histórico de alterações</h3>
      {historico.length ? <ol className="editor-list">{historico.map((h) => <li key={h.id} style={{ display: 'block' }}><strong>{h.acao}</strong> · {new Date(h.registradoEm).toLocaleString('pt-BR')}<p>{h.detalhe || (h.estadoAnterior || h.estadoNovo ? `${h.estadoAnterior ?? '—'} → ${h.estadoNovo ?? '—'}` : 'Alteração registrada')}</p><small>{h.usuario?.nomeCompleto ?? 'Usuário não disponível'}</small></li>)}</ol> : <p>Nenhuma alteração registrada ainda.</p>}
    </>}
  </section>
}