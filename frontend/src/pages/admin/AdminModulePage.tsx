import { useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router'
import { api } from '../../lib/api'
import { useLoad } from '../../lib/useLoad'
import { useToast } from '../../context/toast-context'
import type { Micromodulo, Unidade } from '../../lib/types'
import { Carregando, Erro } from '../../components/Feedback'
import AdminShell from './AdminShell'
import QuestaoEditor from './QuestaoEditor'
import AtividadeEditor from './AtividadeEditor'
import EditorialPanel from './EditorialPanel'

const TIPOS: Unidade['tipoConteudo'][] = ['TEXTO', 'IMAGEM', 'SLIDE', 'VIDEO']

// Editor de micromódulo (TL12): título, duração e unidades de conteúdo.
function AdminModulePage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const toast = useToast()
  const { data, error, loading, reload } = useLoad(
    () => (id ? api<Micromodulo>(`/micromodulos/${id}`) : Promise.resolve(null)),
    [id],
  )

  // null = ainda não editado: mostra o valor que veio do back.
  const [tituloEditado, setTitulo] = useState<string | null>(null)
  const [duracaoEditada, setDuracao] = useState<string | null>(null)
  const titulo = tituloEditado ?? data?.titulo ?? ''
  const duracao = duracaoEditada ?? data?.duracaoEstimadaMinutos?.toString() ?? ''
  const [erro, setErro] = useState<unknown>(null)

  // Unidade em edição (null = formulário de nova unidade)
  const [editando, setEditando] = useState<Unidade | null>(null)
  const [tipo, setTipo] = useState<Unidade['tipoConteudo']>('TEXTO')
  const [conteudo, setConteudo] = useState('')
  const [url, setUrl] = useState('')

  async function salvarModulo(e: FormEvent) {
    e.preventDefault()
    setErro(null)
    const body = { titulo, duracaoEstimadaMinutos: duracao ? Number(duracao) : null }
    try {
      if (id) {
        await api(`/micromodulos/${id}`, { method: 'PATCH', body })
        toast('Micromódulo salvo.')
        reload()
      } else {
        const criado = await api<Micromodulo>('/micromodulos', { method: 'POST', body })
        toast('Micromódulo criado.')
        navigate(`/admin/modulo/${criado.id}`, { replace: true })
      }
    } catch (err) {
      setErro(err)
    }
  }

  async function excluirModulo() {
    if (!id || !window.confirm('Excluir este micromódulo?')) return
    setErro(null)
    try {
      await api(`/micromodulos/${id}`, { method: 'DELETE' })
      toast('Micromódulo excluído.')
      navigate('/admin')
    } catch (err) {
      // O back recusa (409) se há formação ou dados de participantes ligados.
      setErro(err)
    }
  }

  function limparUnidade() {
    setEditando(null)
    setTipo('TEXTO')
    setConteudo('')
    setUrl('')
  }

  function editarUnidade(u: Unidade) {
    setEditando(u)
    setTipo(u.tipoConteudo)
    setConteudo(u.conteudoTexto ?? '')
    setUrl(u.urlMidia ?? '')
  }

  async function salvarUnidade(e: FormEvent) {
    e.preventDefault()
    setErro(null)
    const body = {
      tipoConteudo: tipo,
      conteudoTexto: conteudo || null,
      urlMidia: tipo === 'TEXTO' ? null : url || null,
    }
    try {
      if (editando) await api(`/micromodulos/${id}/unidades/${editando.id}`, { method: 'PATCH', body })
      else await api(`/micromodulos/${id}/unidades`, { method: 'POST', body })
      toast('Unidade salva.')
      limparUnidade()
      reload()
    } catch (err) {
      setErro(err)
    }
  }

  async function excluirUnidade(u: Unidade) {
    if (!window.confirm(`Excluir a unidade ${u.ordem}?`)) return
    setErro(null)
    try {
      await api(`/micromodulos/${id}/unidades/${u.id}`, { method: 'DELETE' })
      reload()
    } catch (err) {
      setErro(err)
    }
  }

  // Troca a unidade de posição: manda a lista inteira na nova ordem.
  async function mover(i: number, delta: number) {
    if (!data) return
    const ids = data.unidadesConteudo.map((u) => u.id)
    ;[ids[i], ids[i + delta]] = [ids[i + delta], ids[i]]
    setErro(null)
    try {
      await api(`/micromodulos/${id}/unidades/ordem`, { method: 'PUT', body: { unidadeIds: ids } })
      reload()
    } catch (err) {
      setErro(err)
    }
  }

  return (
    <AdminShell>
      <div className="admin-toolbar">
        <div>
          <span className="eyebrow">Gerenciar conteúdo</span>
          <h1 style={{ fontSize: 'clamp(2rem,5vw,3.3rem)' }}>{id ? 'Editar micromódulo' : 'Novo micromódulo'}</h1>
        </div>
        {id && (
          <button className="btn btn-danger" type="button" onClick={excluirModulo}>Excluir</button>
        )}
      </div>

      {id && loading && <Carregando />}
      <Erro erro={error} />
      <Erro erro={erro} />

      <div className="admin-grid">
        <form className="card editor-card" onSubmit={salvarModulo}>
          <div className="form-grid">
            <div className="field full">
              <label htmlFor="m-titulo">Título</label>
              <input id="m-titulo" value={titulo} onChange={(e) => setTitulo(e.target.value)} required />
            </div>
            <div className="field">
              <label htmlFor="m-duracao">Duração estimada (min)</label>
              <input id="m-duracao" type="number" min={1} value={duracao} onChange={(e) => setDuracao(e.target.value)} />
            </div>
          </div>
          <button className="btn btn-primary" type="submit" style={{ marginTop: '1.2rem' }}>
            {id ? 'Salvar' : 'Criar micromódulo'}
          </button>
        </form>

        {id && data && (
          <aside className="card editor-card">
            <h2 style={{ fontSize: '1.5rem' }}>Estrutura</h2>
            <ol className="editor-list">
              {data.unidadesConteudo.map((u, i) => (
                <li key={u.id}>
                  <span>
                    <strong>{String(u.ordem).padStart(2, '0')}</strong> · {u.tipoConteudo}
                    {u.conteudoTexto ? ` — ${u.conteudoTexto.slice(0, 30)}` : ''}
                  </span>
                  <span>
                    <button className="text-link" type="button" disabled={i === 0} onClick={() => mover(i, -1)} aria-label="Subir">↑</button>{' '}
                    <button className="text-link" type="button" disabled={i === data.unidadesConteudo.length - 1} onClick={() => mover(i, 1)} aria-label="Descer">↓</button>{' '}
                    <button className="text-link" type="button" onClick={() => editarUnidade(u)}>Editar</button>{' '}
                    <button className="text-link" type="button" onClick={() => excluirUnidade(u)}>Excluir</button>
                  </span>
                </li>
              ))}
            </ol>

            <form onSubmit={salvarUnidade} style={{ marginTop: '1rem' }}>
              <h3>{editando ? `Editar unidade ${editando.ordem}` : 'Nova unidade'}</h3>
              <div className="field">
                <label htmlFor="u-tipo">Tipo</label>
                <select id="u-tipo" value={tipo} onChange={(e) => setTipo(e.target.value as Unidade['tipoConteudo'])}>
                  {TIPOS.map((t) => <option key={t}>{t}</option>)}
                </select>
              </div>
              <div className="field">
                <label htmlFor="u-texto">{tipo === 'TEXTO' ? 'Texto' : 'Legenda (opcional)'}</label>
                <textarea id="u-texto" value={conteudo} onChange={(e) => setConteudo(e.target.value)} required={tipo === 'TEXTO'} />
              </div>
              {tipo !== 'TEXTO' && (
                <div className="field">
                  <label htmlFor="u-url">URL da mídia (http/https)</label>
                  <input id="u-url" type="url" value={url} onChange={(e) => setUrl(e.target.value)} required />
                </div>
              )}
              <div className="button-row" style={{ marginTop: '1rem' }}>
                <button className="btn btn-secondary" type="submit">{editando ? 'Salvar unidade' : '+ Adicionar unidade'}</button>
                {editando && <button className="btn btn-secondary" type="button" onClick={limparUnidade}>Cancelar</button>}
              </div>
            </form>

          </aside>
        )}
      </div>

      {id && data && (
        <>
          <QuestaoEditor micromoduloId={id} unidades={data.unidadesConteudo} />
          <AtividadeEditor micromoduloId={id} />
          <EditorialPanel micromoduloId={id} statusAtual={(data as Micromodulo & { status?: 'RASCUNHO' | 'EM_REVISAO' | 'PUBLICADO' }).status} aoAtualizar={reload} />
        </>
      )}
    </AdminShell>
  )
}

export default AdminModulePage
