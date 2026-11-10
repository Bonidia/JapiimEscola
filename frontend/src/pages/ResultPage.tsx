import { useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { api } from '../lib/api'
import { useLoad } from '../lib/useLoad'
import { useToast } from '../context/toast-context'
import type { AvaliacaoEstado, ResultadoAvaliacao } from '../lib/types'
import { Carregando, Erro } from '../components/Feedback'

// Resultado (TL08). O back só devolve nota e acertos (não mostra gabarito por questão).
function ResultPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const toast = useToast()
  const ultimo = (useLocation().state as { resultado?: ResultadoAvaliacao } | null)?.resultado
  const { data, error, loading } = useLoad(
    () => api<AvaliacaoEstado>(`/micromodulos/${id}/avaliacao`),
    [id],
  )
  const [erroCert, setErroCert] = useState<unknown>(null)

  if (loading) return <Carregando />
  if (error || !data) return <section className="page-shell"><Erro erro={error} /></section>

  // Certificado sai com a aprovação ou quando as tentativas acabam (regra do back, RF07).
  const podeEmitir = data.aprovado || data.tentativasRestantes === 0

  async function emitir() {
    setErroCert(null)
    try {
      // Com tentativas restantes, emitir encerra a avaliação (o back exige a confirmação).
      await api(`/micromodulos/${id}/certificado`, {
        method: 'POST',
        body: { encerrarAvaliacao: true },
      })
      toast('Certificado disponível.')
      navigate(`/certificados?micromodulo=${id}`)
    } catch (e) {
      setErroCert(e)
    }
  }

  const nota = ultimo ? ultimo.nota : (data.melhorNota ?? 0)

  return (
    <section className="page-shell">
      <div className="page-heading">
        <div>
          <span className="eyebrow">Resultado</span>
          <h1 style={{ fontSize: 'clamp(2.2rem,5vw,3.8rem)' }}>
            {data.aprovado ? 'Micromódulo concluído' : 'Avaliação enviada'}
          </h1>
          <p>Confira seu desempenho.</p>
        </div>
      </div>
      <article className="card result-card">
        <div className="score-ring" aria-label={`Nota ${nota}%`}>
          {ultimo ? `${ultimo.acertos}/${ultimo.totalQuestoes}` : `${nota}%`}
        </div>
        <div>
          <span className={`status ${data.aprovado ? '' : 'in-progress'}`}>
            {data.aprovado ? 'Aprovado(a)' : 'Ainda não atingiu a nota mínima'}
          </span>
          <h2 style={{ marginTop: '1rem' }}>
            {ultimo ? `Tentativa ${ultimo.numeroTentativa}: ${ultimo.nota}%` : `Melhor nota: ${nota}%`}
          </h2>
          <p>
            Nota mínima: {data.notaMinimaAprovacao}%. Tentativas usadas: {data.tentativasRealizadas} de{' '}
            {data.maxTentativas}. Vale a maior nota
            {data.melhorNota !== null && ` (${data.melhorNota}%)`}.
          </p>
          <Erro erro={erroCert} />
          <div className="button-row" style={{ marginTop: '1.5rem' }}>
            {podeEmitir && (
              <button className="btn btn-primary" type="button" onClick={emitir}>
                {data.tentativasRestantes > 0 ? 'Encerrar avaliação e ver certificado' : 'Ver certificado'}
              </button>
            )}
            {!data.aprovado && data.podeTentar && (
              <Link className="btn btn-primary" to={`/modulo/${id}/avaliacao`}>
                Tentar novamente ({data.tentativasRestantes} restante(s))
              </Link>
            )}
            <Link className="btn btn-secondary" to={`/modulo/${id}`}>Revisar conteúdo</Link>
            <Link className="btn btn-secondary" to="/painel">Voltar à formação</Link>
          </div>
          {!podeEmitir && (
            <p className="prototype-note">
              O certificado é emitido quando você for aprovado(a) ou ao fim das {data.maxTentativas} tentativas.
            </p>
          )}
        </div>
      </article>
    </section>
  )
}

export default ResultPage
