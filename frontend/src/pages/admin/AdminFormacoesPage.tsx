import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'

import { Link, useNavigate, useParams } from 'react-router'

import AdminShell from './AdminShell'

import { Carregando, Erro } from '../../components/Feedback'

import { useToast } from '../../context/toast-context'

import { api, mensagemDeErro } from '../../lib/api'

import type { Formacao, MicromoduloLista } from '../../lib/types'

type EstadoEditorial = 'RASCUNHO' | 'EM_REVISAO' | 'PUBLICADO'

type FormacaoDetalhe = Formacao & {

  status: EstadoEditorial

  descricao: string | null

  micromodulos: (MicromoduloLista & {

    ordem: number

    status: EstadoEditorial

  })[]

}

type MicromoduloDisponivel = MicromoduloLista & {

  status: EstadoEditorial

}

const ESTADOS: { valor: EstadoEditorial; rotulo: string }[] = [

  { valor: 'RASCUNHO', rotulo: 'Rascunho' },

  { valor: 'EM_REVISAO', rotulo: 'Em revisão' },

  { valor: 'PUBLICADO', rotulo: 'Publicado' },

]

function nomeEstado(status: string) {

  return ESTADOS.find((estado) => estado.valor === status)?.rotulo ?? status

}

export default function AdminFormacoesPage() {

  const { id } = useParams()

  const navigate = useNavigate()

  const toast = useToast()

  const [formacoes, setFormacoes] = useState<Formacao[]>([])

  const [formacao, setFormacao] = useState<FormacaoDetalhe | null>(null)

  const [micromodulos, setMicromodulos] = useState<MicromoduloDisponivel[]>([])

  const [titulo, setTitulo] = useState('')

  const [descricao, setDescricao] = useState('')

  const [micromoduloSelecionado, setMicromoduloSelecionado] = useState('')

  const [loading, setLoading] = useState(true)

  const [salvando, setSalvando] = useState(false)

  const [erro, setErro] = useState('')

  const carregar = useCallback(async () => {
    setLoading(true)
    setErro('')

    try {
      const [lista, modulos] = await Promise.all([
        api<Formacao[]>('/formacoes'),
        api<MicromoduloDisponivel[]>('/micromodulos'),
      ])

      setFormacoes(lista)
      setMicromodulos(modulos)

      if (id && id !== 'nova') {
        const detalhe = await api<FormacaoDetalhe>(`/formacoes/${id}`)
        setFormacao(detalhe)
        setTitulo(detalhe.titulo)
        setDescricao(detalhe.descricao ?? '')
      } else {
        setFormacao(null)
        setTitulo('')
        setDescricao('')
      }
    } catch (error) {
      setErro(mensagemDeErro(error))
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    // Agenda o carregamento para depois da execução síncrona do effect.
    void Promise.resolve().then(() => carregar())
  }, [carregar])

  const idsAssociados = useMemo(

    () => new Set(formacao?.micromodulos.map((modulo) => modulo.id) ?? []),

    [formacao],

  )

  const disponiveis = micromodulos.filter(

    (modulo) => modulo.status === 'PUBLICADO' && !idsAssociados.has(modulo.id),

  )

  async function salvarDados(event: FormEvent) {

    event.preventDefault()

    setSalvando(true)

    setErro('')

    const body = {

      titulo: titulo.trim(),

      descricao: descricao.trim() || null,

    }

    try {

      if (id && id !== 'nova') {

        const atualizada = await api<FormacaoDetalhe>(`/formacoes/${id}`, {

          method: 'PATCH',

          body,

        })

        setFormacao(atualizada)

        toast('Formação atualizada.')

      } else {

        const criada = await api<FormacaoDetalhe>('/formacoes', {

          method: 'POST',

          body,

        })

        toast('Formação criada como rascunho.')

        navigate(`/admin/formacoes/${criada.id}`, { replace: true })

        return

      }

      await carregar()

    } catch (error) {

      setErro(mensagemDeErro(error))

    } finally {

      setSalvando(false)

    }

  }

  async function associarMicromodulo(event: FormEvent) {

    event.preventDefault()

    if (!id || !micromoduloSelecionado) return

    setSalvando(true)

    setErro('')

    try {

      const atualizada = await api<FormacaoDetalhe>(

        `/formacoes/${id}/micromodulos`,

        {

          method: 'POST',

          body: { micromoduloId: micromoduloSelecionado },

        },

      )

      setFormacao(atualizada)

      setMicromoduloSelecionado('')

      toast('Micromódulo associado à formação.')

    } catch (error) {

      setErro(mensagemDeErro(error))

    } finally {

      setSalvando(false)

    }

  }

  async function removerMicromodulo(micromoduloId: string) {

    if (

      !id ||

      !window.confirm(

        'Remover este micromódulo da formação? O conteúdo continuará cadastrado.',

      )

    ) {

      return

    }

    setErro('')

    try {

      const atualizada = await api<FormacaoDetalhe>(

        `/formacoes/${id}/micromodulos/${micromoduloId}`,

        { method: 'DELETE' },

      )

      setFormacao(atualizada)

      toast('Micromódulo removido da formação.')

    } catch (error) {

      setErro(mensagemDeErro(error))

    }

  }

  async function moverMicromodulo(index: number, deslocamento: number) {

    if (!id || !formacao) return

    const lista = [...formacao.micromodulos]

    const destino = index + deslocamento

    if (destino < 0 || destino >= lista.length) return

    ;[lista[index], lista[destino]] = [lista[destino], lista[index]]

    setFormacao({

      ...formacao,

      micromodulos: lista.map((item, i) => ({

        ...item,

        ordem: i + 1,

      })),

    })

    try {

      const atualizada = await api<FormacaoDetalhe>(

        `/formacoes/${id}/micromodulos/ordem`,

        {

          method: 'PUT',

          body: { micromoduloIds: lista.map((item) => item.id) },

        },

      )

      setFormacao(atualizada)

    } catch (error) {

      setErro(mensagemDeErro(error))

      await carregar()

    }

  }

  async function alterarEstado(status: EstadoEditorial) {

    if (!id || !formacao || status === formacao.status) return

    if (status === 'PUBLICADO' && formacao.micromodulos.length === 0) {

      setErro(

        'Associe ao menos um micromódulo publicado antes de publicar a formação.',

      )

      return

    }

    setErro('')

    try {

      const atualizada = await api<FormacaoDetalhe>(`/formacoes/${id}/status`, {

        method: 'PATCH',

        body: { status },

      })

      setFormacao(atualizada)

      toast(`Formação alterada para ${nomeEstado(status).toLowerCase()}.`)

    } catch (error) {

      setErro(mensagemDeErro(error))

    }

  }

  async function excluirFormacao() {

    if (

      !id ||

      !window.confirm(

        'Excluir esta formação? Os micromódulos associados não serão excluídos.',

      )

    ) {

      return

    }

    try {

      await api(`/formacoes/${id}`, { method: 'DELETE' })

      toast('Formação excluída.')

      navigate('/admin/formacoes')

    } catch (error) {

      setErro(mensagemDeErro(error))

    }

  }

  return (

    <AdminShell>

      <div className="admin-toolbar">

        <div>

          <span className="eyebrow">Organização dos conteúdos</span>

          <h1 style={{ fontSize: 'clamp(2rem,5vw,3.3rem)' }}>

            Gestão de formações

          </h1>

          <p>

            Crie trilhas de aprendizagem e organize os micromódulos publicados.

          </p>

        </div>

        <Link className="btn btn-primary" to="/admin/formacoes/nova">

          Nova formação

        </Link>

      </div>

      <Erro erro={erro} />

      {loading && <Carregando />}

      {!loading && !id && (

        <section

          className="table-card table-scroll"

          aria-label="Formações cadastradas"

        >

          <table>

            <thead>

              <tr>

                <th>Formação</th>

                <th>Estado</th>

                <th>Micromódulos</th>

                <th>Ação</th>

              </tr>

            </thead>

            <tbody>

              {formacoes.map((item) => (

                <tr key={item.id}>

                  <td>

                    <strong>{item.titulo}</strong>

                  </td>

                  <td>

                    {'status' in item

                      ? nomeEstado(String(item.status))

                      : '—'}

                  </td>

                  <td>{item.totalMicromodulos ?? 0}</td>

                  <td>

                    <Link

                      className="text-link"

                      to={`/admin/formacoes/${item.id}`}

                    >

                      Gerenciar

                    </Link>

                  </td>

                </tr>

              ))}

              {formacoes.length === 0 && (

                <tr>

                  <td colSpan={4}>Nenhuma formação cadastrada ainda.</td>

                </tr>

              )}

            </tbody>

          </table>

        </section>

      )}

      {!loading && id && (id === 'nova' || formacao) && (

        <div className="admin-grid">

          <form className="card editor-card" onSubmit={salvarDados}>

            <div className="admin-toolbar">

              <div>

                <h2>

                  {id === 'nova' ? 'Criar formação' : 'Dados da formação'}

                </h2>

                {formacao && (

                  <p>

                    Estado atual: <strong>{nomeEstado(formacao.status)}</strong>

                  </p>

                )}

              </div>

              {formacao && (

                <button

                  className="btn btn-danger"

                  type="button"

                  onClick={excluirFormacao}

                >

                  Excluir

                </button>

              )}

            </div>

            <div className="form-grid">

              <div className="field full">

                <label htmlFor="formacao-titulo">Título</label>

                <input

                  id="formacao-titulo"

                  value={titulo}

                  onChange={(event) => setTitulo(event.target.value)}

                  maxLength={150}

                  required

                />

              </div>

              <div className="field full">

                <label htmlFor="formacao-descricao">Descrição</label>

                <textarea

                  id="formacao-descricao"

                  value={descricao}

                  onChange={(event) => setDescricao(event.target.value)}

                  rows={5}

                />

              </div>

            </div>

            <button

              className="btn btn-primary"

              type="submit"

              disabled={salvando}

              style={{ marginTop: '1rem' }}

            >

              {salvando

                ? 'Salvando...'

                : id === 'nova'

                  ? 'Criar formação'

                  : 'Salvar alterações'}

            </button>

            {formacao && (

              <div style={{ marginTop: '1.5rem' }}>

                <h3>Publicação</h3>

                <p>

                  Uma formação só pode ser publicada depois de receber pelo

                  menos um micromódulo publicado.

                </p>

                <div className="form-grid">

                  <div className="field full">

                    <label htmlFor="formacao-status">Estado editorial</label>

                    <select

                      id="formacao-status"

                      value={formacao.status}

                      onChange={(event) =>

                        void alterarEstado(

                          event.target.value as EstadoEditorial,

                        )

                      }

                    >

                      {ESTADOS.map((estado) => (

                        <option key={estado.valor} value={estado.valor}>

                          {estado.rotulo}

                        </option>

                      ))}

                    </select>

                  </div>

                </div>

              </div>

            )}

          </form>

          {formacao && (

            <aside className="card editor-card">

              <h2 style={{ fontSize: '1.5rem' }}>

                Micromódulos da formação

              </h2>

              <p>

                Associe somente micromódulos que já estejam publicados. Use as

                setas para definir a ordem recomendada.

              </p>

              <ol className="editor-list">

                {formacao.micromodulos.map((modulo, index) => (

                  <li key={modulo.id}>

                    <span>

                      <strong>{String(index + 1).padStart(2, '0')}</strong> ·{' '}

                      {modulo.titulo}

                    </span>

                    <span>

                      <button

                        className="text-link"

                        type="button"

                        disabled={index === 0}

                        onClick={() => void moverMicromodulo(index, -1)}

                        aria-label={`Mover ${modulo.titulo} para cima`}

                      >

                        ↑

                      </button>{' '}

                      <button

                        className="text-link"

                        type="button"

                        disabled={

                          index === formacao.micromodulos.length - 1

                        }

                        onClick={() => void moverMicromodulo(index, 1)}

                        aria-label={`Mover ${modulo.titulo} para baixo`}

                      >

                        ↓

                      </button>{' '}

                      <button

                        className="text-link"

                        type="button"

                        onClick={() => void removerMicromodulo(modulo.id)}

                      >

                        Remover

                      </button>

                    </span>

                  </li>

                ))}

                {formacao.micromodulos.length === 0 && (

                  <li>Nenhum micromódulo associado.</li>

                )}

              </ol>

              <form

                onSubmit={associarMicromodulo}

                style={{ marginTop: '1.25rem' }}

              >

                <div className="field">

                  <label htmlFor="micromodulo-disponivel">

                    Adicionar micromódulo publicado

                  </label>

                  <select

                    id="micromodulo-disponivel"

                    value={micromoduloSelecionado}

                    onChange={(event) =>

                      setMicromoduloSelecionado(event.target.value)

                    }

                    required

                  >

                    <option value="">Selecione um micromódulo</option>

                    {disponiveis.map((modulo) => (

                      <option key={modulo.id} value={modulo.id}>

                        {modulo.titulo}

                      </option>

                    ))}

                  </select>

                </div>

                <button

                  className="btn btn-primary"

                  type="submit"

                  disabled={!micromoduloSelecionado || salvando}

                  style={{ marginTop: '.75rem' }}

                >

                  Adicionar à formação

                </button>

                {disponiveis.length === 0 && (

                  <p style={{ marginTop: '.75rem' }}>

                    Não há outros micromódulos publicados disponíveis.

                  </p>

                )}

              </form>

            </aside>

          )}

        </div>

      )}

      {!loading && id && id !== 'nova' && !formacao && (

        <p>

          Não foi possível carregar esta formação.{' '}

          <Link className="text-link" to="/admin/formacoes">

            Voltar para a lista

          </Link>

          .

        </p>

      )}

    </AdminShell>

  )

}
