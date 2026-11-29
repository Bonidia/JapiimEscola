import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { api, ApiError } from '../lib/api'
import { useLoad } from '../lib/useLoad'
import type {
  AvaliacaoEstado,
  Questao,
  Resposta,
  ResultadoAvaliacao,
} from '../lib/types'
import { Carregando, Erro } from '../components/Feedback'
import QuestionFlow from '../components/QuestionFlow'

type TentativaAberta = {
  numeroTentativa: number
  pausada: boolean
  respostas: Resposta[]
  questoes: Questao[]
}

function AssessmentPage() {
  const { id = '' } = useParams()
  const navigate = useNavigate()

  const { data, error, loading, reload } = useLoad(
    () =>
      api<
        AvaliacaoEstado & {
          tentativaEmAndamento?: { pausada: boolean } | null
          podeEncerrar?: boolean
        }
      >(`/micromodulos/${id}/avaliacao`),
    [id],
  )

  const [tentativa, setTentativa] = useState<TentativaAberta | null>(null)
  const [iniciando, setIniciando] = useState(false)
  const [erroAcao, setErroAcao] = useState<unknown>(null)

  if (loading) {
    return <Carregando />
  }

  if (error instanceof ApiError && error.status === 404) {
    return (
      <section className="page-shell">
        <div className="card question-card">
          <h2>Este micromódulo não tem avaliação final.</h2>
          <Link className="btn btn-secondary" to="/painel">
            Voltar ao painel
          </Link>
        </div>
      </section>
    )
  }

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

  async function abrirTentativa() {
    setIniciando(true)
    setErroAcao(null)

    try {
      const resultado = await api<TentativaAberta>(
        `/micromodulos/${id}/avaliacao/tentativa`,
        { method: 'POST' },
      )

      setTentativa(resultado)
    } catch (e) {
      setErroAcao(e)
      await reload()
    } finally {
      setIniciando(false)
    }
  }

  async function salvar(respostas: Resposta[]) {
    await api(`/micromodulos/${id}/avaliacao/tentativa/respostas`, {
      method: 'PUT',
      body: { respostas },
    })
  }

  async function pausar() {
    await api(`/micromodulos/${id}/avaliacao/tentativa/pausa`, {
      method: 'POST',
    })

    setTentativa(null)
    await reload()
  }

  async function enviar(respostas: Resposta[]) {
    const resultado = await api<ResultadoAvaliacao>(
      `/micromodulos/${id}/avaliacao`,
      {
        method: 'POST',
        body: { respostas },
      },
    )

    navigate(`/modulo/${id}/resultado`, {
      state: { resultado },
    })
  }

  const cabecalho = (
    <div className="page-heading">
      <div>
        <span className="eyebrow">Avaliação final</span>

        <h1 style={{ fontSize: 'clamp(2.2rem,5vw,3.8rem)' }}>
          Vamos revisar o que você aprendeu
        </h1>

        <p>
          Você pode salvar suas respostas, pausar e continuar depois.
        </p>
      </div>
    </div>
  )

  if (!data.liberada) {
    return (
      <section className="page-shell">
        {cabecalho}

        <div className="card question-card">
          <h2>Avaliação ainda bloqueada</h2>
          <p>Para liberar a avaliação final deste micromódulo, conclua as etapas pendentes:</p>

          <ul>
            {!data.requisitos.diagnosticoRealizado && (
              <li>Faça o diagnóstico inicial do micromódulo.</li>
            )}

            {!data.requisitos.conteudoConcluido && (
              <li>
                Conclua todas as unidades de conteúdo e a atividade obrigatória, se houver.
              </li>
            )}
          </ul>

          <Link className="btn btn-primary" to={`/modulo/${id}`}>
            Ir para o conteúdo
          </Link>
        </div>
      </section>
    )
  }

  if (tentativa) {
    return (
      <section className="page-shell">
        {cabecalho}

        <QuestionFlow
          questoes={tentativa.questoes}
          respostasIniciais={tentativa.respostas}
          rotuloFinal="Finalizar avaliação"
          onEnviar={enviar}
          onSalvar={salvar}
          onPausar={pausar}
          voltar={
            <Link className="btn btn-secondary" to={`/modulo/${id}`}>
              Rever conteúdo
            </Link>
          }
          lateral={
            <>
              <strong>Tentativa {tentativa.numeroTentativa} de {data.maxTentativas}</strong>

              <p>
                {data.tentativasRealizadas} tentativa(s) concluída(s). Prevalece a sua maior nota.
              </p>

              <strong>Nota mínima para aprovação</strong>

              <p>{data.notaMinimaAprovacao}%.</p>
            </>
          }
        />
      </section>
    )
  }

  return (
    <section className="page-shell">
      {cabecalho}

      <div className="card question-card" aria-busy={iniciando}>
        <h2>
          {data.tentativaEmAndamento
            ? 'Você tem uma avaliação em andamento'
            : data.podeTentar
              ? 'Instruções antes de começar'
              : 'Limite de tentativas atingido'}
        </h2>

        <ul>
          <li>
            <strong>Tentativas:</strong> você já concluiu {data.tentativasRealizadas} de {data.maxTentativas} tentativas permitidas.
          </li>
          <li>
            <strong>Critério de aprovação:</strong> nota igual ou superior a {data.notaMinimaAprovacao}% (prevalece a maior nota obtida).
          </li>
          <li>
            <strong>Pausa e retomada:</strong> suas respostas são salvas ao avançar ou pausar, permitindo continuar de onde parou.
          </li>
        </ul>

        {data.melhorNota !== null && (
          <p>
            <strong>Sua melhor nota até agora:</strong> {data.melhorNota}%.
          </p>
        )}

        {erroAcao !== null ? <Erro erro={erroAcao} /> : null}

        <div className="button-row" style={{ marginTop: '1rem' }}>
          {data.podeTentar && (
            <button
              className="btn btn-primary"
              type="button"
              disabled={iniciando}
              onClick={() => void abrirTentativa()}
            >
              {iniciando
                ? 'Abrindo…'
                : data.tentativaEmAndamento
                  ? 'Retomar avaliação'
                  : 'Iniciar avaliação'}
            </button>
          )}

          <Link className="btn btn-secondary" to={`/modulo/${id}`}>
            Rever conteúdo
          </Link>

          <Link className="btn btn-secondary" to="/painel">
            Voltar ao painel
          </Link>
        </div>

        <p className="prototype-note">
          As respostas são salvas automaticamente quando você avança entre as questões e antes de pausar.
        </p>
      </div>
    </section>
  )
}

export default AssessmentPage