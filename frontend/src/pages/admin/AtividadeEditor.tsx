import { useEffect, useState, type FormEvent } from 'react'
import { ApiError, api } from '../../lib/api'
import { useToast } from '../../context/toast-context'

interface AtividadeAdmin {
  id: string
  micromoduloId: string
  enunciado: string
  obrigatoria: boolean
  possuiRespostas: boolean
}

interface Props {
  micromoduloId: string
}

export default function AtividadeEditor({ micromoduloId }: Props) {
  const toast = useToast()
  const [atividade, setAtividade] = useState<AtividadeAdmin | null>(null)
  const [enunciado, setEnunciado] = useState('')
  const [carregando, setCarregando] = useState(true)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')

  useEffect(() => {
    let ativo = true

    void (async () => {
      setCarregando(true)
      setErro('')
      try {
        const resultado = await api<AtividadeAdmin>(`/micromodulos/${micromoduloId}/atividade`)
        if (!ativo) return
        setAtividade(resultado)
        setEnunciado(resultado.enunciado)
      } catch (e) {
        if (!ativo) return
        // O back retorna 404 quando o micromódulo ainda não possui atividade.
        if (e instanceof ApiError && e.status === 404) {
          setAtividade(null)
          setEnunciado('')
        } else {
          setErro(e instanceof Error ? e.message : 'Não foi possível carregar a atividade.')
        }
      } finally {
        if (ativo) setCarregando(false)
      }
    })()

    // Troca de micromódulo durante a busca: a resposta antiga é descartada.
    return () => {
      ativo = false
    }
  }, [micromoduloId])

  async function salvar(e: FormEvent) {
    e.preventDefault()
    setErro('')
    if (!enunciado.trim()) {
      setErro('Informe o enunciado da atividade.')
      return
    }

    setSalvando(true)
    try {
      const resultado = await api<AtividadeAdmin>(
        `/micromodulos/${micromoduloId}/atividade`,
        { method: 'PUT', body: { enunciado: enunciado.trim() } },
      )
      setAtividade(resultado)
      setEnunciado(resultado.enunciado)
      toast(atividade ? 'Atividade atualizada.' : 'Atividade cadastrada.')
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível salvar a atividade.')
    } finally {
      setSalvando(false)
    }
  }

  async function excluir() {
    if (!window.confirm('Deseja realmente excluir a atividade deste micromódulo?')) return
    setErro('')
    try {
      await api(`/micromodulos/${micromoduloId}/atividade`, { method: 'DELETE' })
      setAtividade(null)
      setEnunciado('')
      toast('Atividade excluída.')
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível excluir a atividade.')
    }
  }

  const bloqueada = atividade?.possuiRespostas === true

  return (
    <section className="card editor-card" style={{ marginTop: '1.5rem' }}>
      <div className="admin-toolbar">
        <div>
          <span className="eyebrow">Aprendizagem e reflexão</span>
          <h2 style={{ fontSize: '1.7rem' }}>Atividade do micromódulo</h2>
          <p className="prototype-note">
            Cadastre uma atividade reflexiva para o participante responder após concluir o conteúdo.
          </p>
        </div>
        {atividade && (
          <span className="prototype-note">{atividade.obrigatoria ? 'Obrigatória' : 'Opcional'}</span>
        )}
      </div>

      {erro && <p role="alert" className="form-error">{erro}</p>}

      {carregando ? (
        <p>Carregando atividade...</p>
      ) : (
        <form onSubmit={salvar}>
          {atividade && (
            <p className="prototype-note">
              {bloqueada
                ? 'Esta atividade já possui respostas de participantes. Por isso, não pode ser alterada ou excluída.'
                : 'A atividade poderá ser editada enquanto nenhum participante tiver respondido.'}
            </p>
          )}

          <div className="field">
            <label htmlFor="atividade-enunciado">Enunciado da atividade</label>
            <textarea
              id="atividade-enunciado"
              value={enunciado}
              onChange={(e) => setEnunciado(e.target.value)}
              rows={5}
              maxLength={5000}
              required
              disabled={bloqueada}
              placeholder="Escreva a proposta de reflexão para o participante..."
            />
            <small>{enunciado.length}/5000 caracteres</small>
          </div>

          <div className="button-row" style={{ marginTop: '1rem' }}>
            {!bloqueada && (
              <button className="btn btn-primary" type="submit" disabled={salvando}>
                {salvando ? 'Salvando...' : atividade ? 'Salvar alterações' : 'Cadastrar atividade'}
              </button>
            )}
            {atividade && !bloqueada && (
              <button className="btn btn-danger" type="button" onClick={excluir}>
                Excluir atividade
              </button>
            )}
          </div>
        </form>
      )}
    </section>
  )
}
