import { Link, Navigate, useNavigate, useParams } from 'react-router'
import { api, ApiError } from '../lib/api'
import { useLoad } from '../lib/useLoad'
import { useToast } from '../context/toast-context'
import type { Resposta } from '../lib/types'
import { carregarDiagnostico } from '../lib/diagnostico'
import { Carregando, Erro } from '../components/Feedback'
import QuestionFlow from '../components/QuestionFlow'

// Diagnóstico (TL04): feito uma única vez por micromódulo, antes do conteúdo.
function DiagnosticPage() {
  const { id = '' } = useParams()
  return <Diagnostico key={id} id={id} />
}

function Diagnostico({ id }: { id: string }) {
  const navigate = useNavigate()
  const toast = useToast()
  const { data, error, loading, reload } = useLoad(
    () => carregarDiagnostico(id),
    [id],
  )

  if (loading) return <Carregando />
  if (error) return (
    <section className="page-shell">
      <Erro erro={error} />
      <div className="button-row" style={{ marginTop: '1rem' }}>
        <button className="btn btn-secondary" type="button" onClick={reload}>Tentar novamente</button>
        <Link className="btn btn-secondary" to="/painel">Voltar ao painel</Link>
      </div>
    </section>
  )
  // A página de estudo ainda verifica a visibilidade/existência do catálogo.
  if (!data) return <Navigate to={`/modulo/${id}`} replace />

  async function enviar(respostas: Resposta[]) {
    try {
      await api(`/micromodulos/${id}/diagnostico`, { method: 'POST', body: { respostas } })
    } catch (erro) {
      // Outra aba pode ter concluído, ou a resposta do primeiro envio se perdido.
      // Só confirmamos a conclusão após consultar o estado persistido.
      if (!(erro instanceof ApiError && erro.status === 409)) throw erro
      const estado = await carregarDiagnostico(id)
      if (!estado?.jaRealizado) throw erro
    }
    toast('Diagnóstico concluído. Você pode iniciar o estudo.')
    navigate(`/modulo/${id}`, { replace: true })
  }

  const totalQuestoes = !data.jaRealizado ? data.questoes.length : 0

  return (
    <section className="page-shell">
      <div className="page-heading">
        <div>
          <span className="eyebrow">Diagnóstico inicial</span>
          <h1 style={{ fontSize: 'clamp(2.2rem,5vw,3.8rem)' }}>Vamos conhecer seu ponto de partida</h1>
          <p>
            Esta etapa não vale nota{totalQuestoes > 0 ? ` e possui ${totalQuestoes} ${totalQuestoes === 1 ? 'questão' : 'questões'}` : ''}. Suas respostas ajudam a acompanhar a evolução da formação.
          </p>
        </div>
      </div>

      {data.jaRealizado ? (
        <div className="card question-card">
          <h2>Diagnóstico já realizado</h2>
          <p>Ele é aplicado uma única vez. Você pode seguir para o conteúdo do micromódulo.</p>
          <Link className="btn btn-primary" to={`/modulo/${id}`}>
            Ir para o conteúdo
          </Link>
        </div>
      ) : data.questoes.length === 0 ? (
        <div className="card question-card">
          <h2>Diagnóstico sem questões disponíveis</h2>
          <p>O diagnóstico está configurado, mas precisa de questões para ser realizado. Informe a equipe responsável pelo conteúdo.</p>
          <div className="button-row" style={{ marginTop: '1rem' }}>
            <button className="btn btn-secondary" type="button" onClick={reload}>Consultar novamente</button>
            <Link className="btn btn-secondary" to="/painel">Voltar ao painel</Link>
          </div>
        </div>
      ) : (
        <QuestionFlow
          questoes={data.questoes}
          rotuloFinal="Concluir diagnóstico"
          onEnviar={enviar}
          voltar={<Link className="btn btn-secondary" to="/painel">Voltar ao painel</Link>}
          lateral={
            <>
              <strong>Por que fazemos este diagnóstico?</strong>
              <p>Para comparar conhecimentos antes e depois da formação e melhorar os conteúdos.</p>
              <strong>Como funciona?</strong>
              <p>Responda todas as {data.questoes.length} questões para liberar o acesso às unidades de estudo.</p>
              <strong>Privacidade</strong>
              <p>As respostas são tratadas de acordo com as regras definidas no projeto.</p>
            </>
          }
        />
      )}
    </section>
  )
}

export default DiagnosticPage