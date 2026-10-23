import { Link, useNavigate, useParams } from 'react-router'
import { api, ApiError } from '../lib/api'
import { useLoad } from '../lib/useLoad'
import type { AvaliacaoEstado, Resposta, ResultadoAvaliacao } from '../lib/types'
import { Carregando, Erro } from '../components/Feedback'
import QuestionFlow from '../components/QuestionFlow'

// Avaliação final (TL07): até 3 tentativas, nota mínima 60 (valores vêm do back).
function AssessmentPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()
  const { data, error, loading } = useLoad(
    () => api<AvaliacaoEstado>(`/micromodulos/${id}/avaliacao`),
    [id],
  )

  if (loading) return <Carregando />
  if (error instanceof ApiError && error.status === 404) {
    return (
      <section className="page-shell">
        <div className="card question-card">
          <h2>Este micromódulo não tem avaliação final.</h2>
          <Link className="btn btn-secondary" to="/painel">Voltar ao painel</Link>
        </div>
      </section>
    )
  }
  if (error || !data) return <section className="page-shell"><Erro erro={error} /></section>

  async function enviar(respostas: Resposta[]) {
    const resultado = await api<ResultadoAvaliacao>(`/micromodulos/${id}/avaliacao`, {
      method: 'POST',
      body: { respostas },
    })
    // O resultado vai junto na navegação; a tela de resultado também consulta o back.
    navigate(`/modulo/${id}/resultado`, { state: { resultado } })
  }

  const cabecalho = (
    <div className="page-heading">
      <div>
        <span className="eyebrow">Avaliação final</span>
        <h1 style={{ fontSize: 'clamp(2.2rem,5vw,3.8rem)' }}>Vamos revisar o que você aprendeu</h1>
        <p>Responda às questões e confira o resultado ao final.</p>
      </div>
    </div>
  )

  // Ainda não liberada: diz o que falta.
  if (!data.liberada) {
    return (
      <section className="page-shell">
        {cabecalho}
        <div className="card question-card">
          <h2>Avaliação ainda bloqueada</h2>
          <ul>
            {!data.requisitos.diagnosticoRealizado && <li>Faça o diagnóstico do micromódulo.</li>}
            {!data.requisitos.conteudoConcluido && <li>Conclua o conteúdo (e a atividade obrigatória, se houver).</li>}
          </ul>
          <Link className="btn btn-primary" to={`/modulo/${id}`}>Ir para o conteúdo</Link>
        </div>
      </section>
    )
  }

  // Sem tentativas sobrando: só mostra o resumo.
  if (!data.podeTentar || data.questoes.length === 0) {
    return (
      <section className="page-shell">
        {cabecalho}
        <div className="card question-card">
          <h2>Você usou as {data.maxTentativas} tentativas</h2>
          <p>Melhor nota: {data.melhorNota ?? 0}%.</p>
          <Link className="btn btn-primary" to={`/modulo/${id}/resultado`}>Ver resultado</Link>
        </div>
      </section>
    )
  }

  return (
    <section className="page-shell">
      {cabecalho}
      <QuestionFlow
        questoes={data.questoes}
        rotuloFinal="Finalizar avaliação"
        onEnviar={enviar}
        voltar={<Link className="btn btn-secondary" to={`/modulo/${id}`}>Rever conteúdo</Link>}
        lateral={
          <>
            <strong>Tentativas</strong>
            <p>
              Você já fez {data.tentativasRealizadas} de {data.maxTentativas}. Vale a maior nota.
            </p>
            <strong>Critério de aprovação</strong>
            <p>Nota mínima de {data.notaMinimaAprovacao}%.</p>
          </>
        }
      />
    </section>
  )
}

export default AssessmentPage
