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
  const [salvandoModulo, setSalvandoModulo] = useState(false)
  const [salvandoUnidade, setSalvandoUnidade] = useState(false)
  const [reordenando, setReordenando] = useState(false)
  const [confirmandoExclusaoModulo, setConfirmandoExclusaoModulo] = useState(false)

  // Unidade em edição (null = formulário de nova unidade)
  const [editando, setEditando] = useState<Unidade | null>(null)
  const [tipo, setTipo] = useState<Unidade['tipoConteudo']>('TEXTO')
  const [conteudo, setConteudo] = useState('')
  const [url, setUrl] = useState('')

  async function salvarModulo(e: FormEvent) {
    e.preventDefault()
    if (!titulo.trim() || salvandoModulo) return

    setErro(null)
    setSalvandoModulo(true)
    const body = { titulo: titulo.trim(), duracaoEstimadaMinutos: duracao ? Number(duracao) : null }
    try {
      if (id) {
        await api(`/micromodulos/${id}`, { method: 'PATCH', body })
        setTitulo(null)
        setDuracao(null)
        toast('Micromódulo salvo.')
        reload()
      } else {
        const criado = await api<Micromodulo>('/micromodulos', { method: 'POST', body })
        toast('Micromódulo criado.')
        navigate(`/admin/modulo/${criado.id}`, { replace: true })
      }
    } catch (err) {
      setErro(err)
    } finally {
      setSalvandoModulo(false)
    }
  }

  async function excluirModulo() {
    if (!id || salvandoModulo) return
    setErro(null)
    setSalvandoModulo(true)
    try {
      await api(`/micromodulos/${id}`, { method: 'DELETE' })
      toast('Micromódulo excluído.')
      navigate('/admin')
    } catch (err) {
      // O back recusa (409) se há formação ou dados de participantes ligados.
      setErro(err)
      setSalvandoModulo(false)
      setConfirmandoExclusaoModulo(false)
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
    if (salvandoUnidade) return
    if (tipo === 'TEXTO' && !conteudo.trim()) return

    setErro(null)
    setSalvandoUnidade(true)
    const body = {
      tipoConteudo: tipo,
      conteudoTexto: conteudo.trim() || null,
      urlMidia: tipo === 'TEXTO' ? null : url.trim() || null,
    }
    try {
      if (editando) await api(`/micromodulos/${id}/unidades/${editando.id}`, { method: 'PATCH', body })
      else await api(`/micromodulos/${id}/unidades`, { method: 'POST', body })
      toast('Unidade salva.')
      limparUnidade()
      reload()
    } catch (err) {
      setErro(err)
    } finally {
      setSalvandoUnidade(false)
    }
  }

  async function excluirUnidade(u: Unidade) {
    if (salvandoUnidade || reordenando) return
    setErro(null)
    setSalvandoUnidade(true)
    try {
      await api(`/micromodulos/${id}/unidades/${u.id}`, { method: 'DELETE' })
      if (editando?.id === u.id) limparUnidade()
      toast(`Unidade ${u.ordem} excluída.`)
      reload()
    } catch (err) {
      setErro(err)
    } finally {
      setSalvandoUnidade(false)
    }
  }

  // Troca a unidade de posição: manda a lista inteira na nova ordem.
  async function mover(i: number, delta: number) {
    if (!data || reordenando || salvandoUnidade) return
    const ids = data.unidadesConteudo.map((u) => u.id)
    ;[ids[i], ids[i + delta]] = [ids[i + delta], ids[i]]
    setErro(null)
    setReordenando(true)
    try {
      await api(`/micromodulos/${id}/unidades/ordem`, { method: 'PUT', body: { unidadeIds: ids } })
      reload()
    } catch (err) {
      setErro(err)
    } finally {
      setReordenando(false)
    }
  }

  return (
    <AdminShell>
      <div className="admin-toolbar">
        <div>
          <span className="eyebrow">Gerenciar conteúdo</span>
          <h1 style={{ fontSize: 'clamp(2rem,5vw,3.3rem)' }}>{id ? 'Editar micromódulo' : 'Novo micromódulo'}</h1>
        </div>
        {id && !confirmandoExclusaoModulo && (
          <button
            className="btn btn-danger"
            type="button"
            disabled={salvandoModulo}
            onClick={() => setConfirmandoExclusaoModulo(true)}
          >
            Excluir micromódulo
          </button>
        )}
      </div>

      {confirmandoExclusaoModulo && (
        <div className="alert" role="alert" style={{ marginBottom: '1rem' }}>
          <p>
            <strong>Excluir este micromódulo?</strong> Esta ação remove permanentemente o micromódulo e suas unidades (se não estiver vinculado a formações ou participantes).
          </p>
          <div className="button-row" style={{ marginTop: '0.5rem' }}>
            <button
              className="btn btn-danger btn-small"
              type="button"
              disabled={salvandoModulo}
              onClick={() => void excluirModulo()}
            >
              {salvandoModulo ? 'Excluindo…' : 'Confirmar exclusão'}
            </button>
            <button
              className="btn btn-secondary btn-small"
              type="button"
              disabled={salvandoModulo}
              onClick={() => setConfirmandoExclusaoModulo(false)}
            >
              Cancelar
            </button>
          </div>
        </div>
      )}

      {id && loading && <Carregando />}
      {Boolean(error) && (
        <>
          <Erro erro={error} />
          <button className="btn btn-secondary" type="button" onClick={reload} style={{ marginBottom: '1rem' }}>
            Tentar novamente
          </button>
        </>
      )}
      <Erro erro={erro} />

      <div className="admin-grid">
        <form className="card editor-card" onSubmit={salvarModulo} aria-busy={salvandoModulo}>
          <div className="form-grid">
            <div className="field full">
              <label htmlFor="m-titulo">Título</label>
              <input
                id="m-titulo"
                value={titulo}
                onChange={(e) => setTitulo(e.target.value)}
                disabled={salvandoModulo}
                required
              />
            </div>
            <div className="field">
              <label htmlFor="m-duracao">Duração estimada (min)</label>
              <input
                id="m-duracao"
                type="number"
                min={1}
                value={duracao}
                onChange={(e) => setDuracao(e.target.value)}
                disabled={salvandoModulo}
              />
            </div>
          </div>
          <button className="btn btn-primary" type="submit" disabled={salvandoModulo} style={{ marginTop: '1.2rem' }}>
            {salvandoModulo ? 'Salvando…' : id ? 'Salvar' : 'Criar micromódulo'}
          </button>
        </form>

        {id && data && (
          <aside className="card editor-card" aria-label="Unidades de conteúdo do micromódulo">
            <h2 style={{ fontSize: '1.5rem' }}>Estrutura ({data.unidadesConteudo.length})</h2>
            <ol className="editor-list">
              {data.unidadesConteudo.map((u, i) => (
                <li key={u.id}>
                  <span>
                    <strong>{String(u.ordem).padStart(2, '0')}</strong> · {u.tipoConteudo}
                    {u.conteudoTexto ? ` — ${u.conteudoTexto.slice(0, 30)}` : ''}
                  </span>
                  <span>
                    <button
                      className="text-link"
                      type="button"
                      disabled={i === 0 || reordenando || salvandoUnidade}
                      onClick={() => void mover(i, -1)}
                      aria-label={`Mover unidade ${u.ordem} para cima`}
                    >
                      ↑
                    </button>{' '}
                    <button
                      className="text-link"
                      type="button"
                      disabled={i === data.unidadesConteudo.length - 1 || reordenando || salvandoUnidade}
                      onClick={() => void mover(i, 1)}
                      aria-label={`Mover unidade ${u.ordem} para baixo`}
                    >
                      ↓
                    </button>{' '}
                    <button
                      className="text-link"
                      type="button"
                      disabled={salvandoUnidade || reordenando}
                      aria-label={`Editar unidade ${u.ordem}`}
                      onClick={() => editarUnidade(u)}
                    >
                      Editar
                    </button>{' '}
                    <button
                      className="text-link"
                      type="button"
                      disabled={salvandoUnidade || reordenando}
                      aria-label={`Excluir unidade ${u.ordem}`}
                      onClick={() => void excluirUnidade(u)}
                    >
                      Excluir
                    </button>
                  </span>
                </li>
              ))}
              {data.unidadesConteudo.length === 0 && (
                <li>Nenhuma unidade cadastrada ainda.</li>
              )}
            </ol>

            <form onSubmit={salvarUnidade} style={{ marginTop: '1rem' }} aria-busy={salvandoUnidade}>
              <h3>{editando ? `Editar unidade ${editando.ordem}` : 'Nova unidade'}</h3>
              <div className="field">
                <label htmlFor="u-tipo">Tipo</label>
                <select
                  id="u-tipo"
                  value={tipo}
                  disabled={salvandoUnidade}
                  onChange={(e) => setTipo(e.target.value as Unidade['tipoConteudo'])}
                >
                  {TIPOS.map((t) => <option key={t}>{t}</option>)}
                </select>
              </div>
              <div className="field">
                <label htmlFor="u-texto">{tipo === 'TEXTO' ? 'Texto' : 'Legenda (opcional)'}</label>
                <textarea
                  id="u-texto"
                  value={conteudo}
                  disabled={salvandoUnidade}
                  onChange={(e) => setConteudo(e.target.value)}
                  required={tipo === 'TEXTO'}
                />
              </div>
              {tipo !== 'TEXTO' && (
                <div className="field">
                  <label htmlFor="u-url">URL da mídia (http/https)</label>
                  <input
                    id="u-url"
                    type="url"
                    value={url}
                    disabled={salvandoUnidade}
                    onChange={(e) => setUrl(e.target.value)}
                    required
                  />
                </div>
              )}
              <div className="button-row" style={{ marginTop: '1rem' }}>
                <button className="btn btn-secondary" type="submit" disabled={salvandoUnidade}>
                  {salvandoUnidade ? 'Salvando…' : editando ? 'Salvar unidade' : '+ Adicionar unidade'}
                </button>
                {editando && (
                  <button className="btn btn-secondary" type="button" disabled={salvandoUnidade} onClick={limparUnidade}>
                    Cancelar
                  </button>
                )}
              </div>
            </form>
          </aside>
        )}
      </div>

      {id && data && (
        <>
          <QuestaoEditor micromoduloId={id} unidades={data.unidadesConteudo} />
          <AtividadeEditor micromoduloId={id} />
          <EditorialPanel
            micromoduloId={id}
            statusAtual={(data as Micromodulo & { status?: 'RASCUNHO' | 'EM_REVISAO' | 'PUBLICADO' }).status}
            aoAtualizar={reload}
          />
        </>
      )}
    </AdminShell>
  )
}

export default AdminModulePage