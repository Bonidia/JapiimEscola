import { Link, useNavigate, useParams } from 'react-router'
import { api, ApiError } from '../lib/api'
import { useLoad } from '../lib/useLoad'
import { useToast } from '../context/toast-context'
import type { DiagnosticoEstado, Resposta } from '../lib/types'
import { Carregando, Erro } from '../components/Feedback'
import QuestionFlow from '../components/QuestionFlow'

// Diagnóstico (TL04): feito uma única vez por micromódulo, antes do conteúdo.
function DiagnosticPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const toast = useToast()
  const { data, error, loading } = useLoad(
    () => api<DiagnosticoEstado>(`/micromodulos/${id}/diagnostico`),
    [id],
  )

  // Módulo sem diagnóstico configurado (404): segue direto para o conteúdo.
  if (error instanceof ApiError && error.status === 404) {
    navigate(`/modulo/${id}`, { replace: true })
    return null
  }
  if (loading) return <Carregando />
  if (error || !data) return <section className="page-shell"><Erro erro={error} /></section>

  async function enviar(respostas: Resposta[]) {
    await api(`/micromodulos/${id}/diagnostico`, { method: 'POST', body: { respostas } })
    toast('Diagnóstico concluído e progresso registrado.')
    navigate(`/modulo/${id}`, { replace: true })
  }

  return (
    <section className="page-shell">
      <div className="page-heading">
        <div>
          <span className="eyebrow">Diagnóstico inicial</span>
          <h1 style={{ fontSize: 'clamp(2.2rem,5vw,3.8rem)' }}>Vamos conhecer seu ponto de partida</h1>
          <p>Esta etapa não vale nota. Suas respostas ajudam a acompanhar a evolução da formação.</p>
        </div>
      </div>

      {data.jaRealizado || !data.questoes?.length ? (
        <div className="card question-card">
          <h2>Diagnóstico já realizado</h2>
          <p>Ele é aplicado uma única vez. Você pode seguir para o conteúdo.</p>
          <Link className="btn btn-primary" to={`/modulo/${id}`}>
            Ir para o conteúdo
          </Link>
        </div>
      ) : (
        <QuestionFlow
          questoes={data.questoes}
          rotuloFinal="Concluir diagnóstico"
          onEnviar={enviar}
          voltar={<Link className="btn btn-secondary" to="/painel">Painel</Link>}
          lateral={
            <>
              <strong>Por que fazemos este diagnóstico?</strong>
              <p>Para comparar conhecimentos antes e depois da formação e melhorar os conteúdos.</p>
              <strong>Privacidade</strong>
              <p>As respostas devem ser tratadas de acordo com as regras definidas no projeto.</p>
            </>
          }
        />
      )}
    </section>
  )
}

export default DiagnosticPage
