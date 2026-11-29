import { useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { api } from '../lib/api'
import { useLoad } from '../lib/useLoad'
import { useToast } from '../context/toast-context'
import type { AvaliacaoEstado, ResultadoAvaliacao } from '../lib/types'
import { Carregando, Erro } from '../components/Feedback'

function ResultPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const toast = useToast()
  const ultimo = (useLocation().state as { resultado?: ResultadoAvaliacao } | null)?.resultado

  const { data, error, loading, reload } = useLoad(
    () => api<AvaliacaoEstado>(`/micromodulos/${id}/avaliacao`),
    [id],
  )

  const [erroCert, setErroCert] = useState<unknown>(null)
  const [emitindo, setEmitindo] = useState(false)

  if (loading) return <Carregando />
  if (error || !data) {
    return (
      <section className="page-shell">
        <Erro erro={error} />
        <div className="button-row" style={{ marginTop: '1rem' }}>
          <button className="btn btn-secondary" type="button" onClick={reload}>
            Tentar novamente
          </button>
          <Link className="btn btn-secondary" to="/painel">
            Voltar ao painel
          </Link>
        </div>
      </section>
    )
  }

  const podeEmitir = data.aprovado || data.tentativasRestantes === 0
  const nota = ultimo ? ultimo.nota : (data.melhorNota ?? 0)

  async function emitir() {
    if (emitindo) return

    setErroCert(null)
    setEmitindo(true)

    try {
      await api(`/micromodulos/${id}/certificado`, {
        method: 'POST',
        body: { encerrarAvaliacao: true },
      })

      toast('Certificado disponível.')
      navigate(`/certificados?micromodulo=${id}`)
    } catch (e) {
      setErroCert(e)
    } finally {
      setEmitindo(false)
    }
  }

  return (
    <section className="page-shell">
      <div className="page-heading">
        <div>
          <span className="eyebrow">Resultado</span>
          <h1 style={{ fontSize: 'clamp(2.2rem,5vw,3.8rem)' }}>
            {data.aprovado ? 'Micromódulo concluído' : 'Avaliação enviada'}
          </h1>
          <p>Confira seu desempenho e as opções disponíveis.</p>
        </div>
      </div>

      <article className="card result-card" aria-busy={emitindo}>
        <div className="score-ring" role="img" aria-label={`Nota ${nota}%`}>
          {ultimo ? `${ultimo.acertos}/${ultimo.totalQuestoes}` : `${nota}%`}
        </div>

        <div>
          <span className={`status ${data.aprovado ? '' : 'in-progress'}`}>
            {data.aprovado
              ? 'Aprovado(a)'
              : `Ainda não atingiu a nota mínima (${data.notaMinimaAprovacao}%)`}
          </span>

          <h2 style={{ marginTop: '1rem' }}>
            {ultimo
              ? `Tentativa ${ultimo.numeroTentativa}: ${ultimo.nota}% (${ultimo.acertos} de ${ultimo.totalQuestoes} acertos)`
              : `Melhor nota: ${nota}%`}
          </h2>

          <p>
            Nota mínima para aprovação: <strong>{data.notaMinimaAprovacao}%</strong>. Tentativas usadas:{' '}
            <strong>{data.tentativasRealizadas} de {data.maxTentativas}</strong>. Prevalece a maior nota
            {data.melhorNota !== null && ` (${data.melhorNota}%)`}.
          </p>

          {data.encerrada && (
            <p className="prototype-note" role="status">
              Esta avaliação já foi encerrada e não permite novas tentativas.
            </p>
          )}

          <Erro erro={erroCert} />

          <div className="button-row" style={{ marginTop: '1.5rem' }}>
            {data.encerrada && (
              <Link className="btn btn-primary" to={`/certificados?micromodulo=${id}`}>
                Ver certificado
              </Link>
            )}

            {podeEmitir && !data.encerrada && (
              <button
                className="btn btn-primary"
                type="button"
                disabled={emitindo}
                onClick={() => void emitir()}
              >
                {emitindo
                  ? 'Emitindo…'
                  : data.tentativasRestantes > 0
                    ? 'Encerrar avaliação e emitir certificado'
                    : 'Emitir certificado'}
              </button>
            )}

            {data.podeTentar && !data.encerrada && (
              <Link className="btn btn-primary" to={`/modulo/${id}/avaliacao`}>
                {data.aprovado ? 'Tentar melhorar a nota' : 'Tentar novamente'}
                {' '}({data.tentativasRestantes} restante{data.tentativasRestantes === 1 ? '' : 's'})
              </Link>
            )}

            <Link className="btn btn-secondary" to={`/modulo/${id}`}>
              Revisar conteúdo
            </Link>

            <Link className="btn btn-secondary" to="/painel">
              Voltar à formação
            </Link>
          </div>

          {data.podeTentar && !data.encerrada && (
            <p className="prototype-note">
              Você pode usar as tentativas restantes para tentar melhorar sua nota.
              A emissão do certificado encerra novas tentativas.
            </p>
          )}
        </div>
      </article>
    </section>
  )
}

export default ResultPage