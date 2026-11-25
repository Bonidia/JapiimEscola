
import { useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router'
import { api, ApiError } from '../lib/api'
import { useLoad } from '../lib/useLoad'
import { useToast } from '../context/toast-context'
import type {
  DiagnosticoEstado,
  Questao,
  Resposta,
} from '../lib/types'
import { Carregando, Erro } from '../components/Feedback'
import QuestionFlow from '../components/QuestionFlow'

type TentativaDiagnostico = {
  numeroTentativa: number
  pausada: boolean
  respostas: Resposta[]
  questoes: Questao[]
}

type EstadoDiagnostico = DiagnosticoEstado & {
  tentativaEmAndamento?: { pausada: boolean } | null
}

function DiagnosticPage() {
  const { id = '' } = useParams()

  return <Diagnostico key={id} id={id} />
}

function Diagnostico({ id }: { id: string }) {
  const navigate = useNavigate()
  const toast = useToast()

  const { data, error, loading, reload } = useLoad(
    () => api<EstadoDiagnostico>(`/micromodulos/${id}/diagnostico`),
    [id],
  )

  const [tentativa, setTentativa] =
    useState<TentativaDiagnostico | null>(null)

  const [abrindo, setAbrindo] = useState(false)
  const [erroAcao, setErroAcao] = useState<unknown>(null)

  if (loading) {
    return <Carregando />
  }

  if (error) {
    return (
      <section className="page-shell">
        <Erro erro={error} />

        <button
          className="btn btn-secondary"
          type="button"
          onClick={reload}
        >
          Tentar novamente
        </button>

        <Link className="btn btn-secondary" to="/painel">
          Voltar ao painel
        </Link>
      </section>
    )
  }

  if (!data) {
    return <Navigate to={`/modulo/${id}`} replace />
  }

  async function abrir() {
    setAbrindo(true)
    setErroAcao(null)

    try {
      const resultado = await api<TentativaDiagnostico>(
        `/micromodulos/${id}/diagnostico/tentativa`,
        { method: 'POST' },
      )

      setTentativa(resultado)
    } catch (e) {
      setErroAcao(e)
      await reload()
    } finally {
      setAbrindo(false)
    }
  }

  async function salvar(respostas: Resposta[]) {
    await api(`/micromodulos/${id}/diagnostico/tentativa/respostas`, {
      method: 'PUT',
      body: { respostas },
    })
  }

  async function pausar() {
    await api(`/micromodulos/${id}/diagnostico/tentativa/pausa`, {
      method: 'POST',
    })

    setTentativa(null)
    await reload()
  }

  async function enviar(respostas: Resposta[]) {
    try {
      await api(`/micromodulos/${id}/diagnostico`, {
        method: 'POST',
        body: { respostas },
      })
    } catch (e) {
      if (!(e instanceof ApiError && e.status === 409)) {
        throw e
      }

      const atual = await api<EstadoDiagnostico>(
        `/micromodulos/${id}/diagnostico`,
      )

      if (!atual.jaRealizado) {
        throw e
      }
    }

    toast('Diagnóstico concluído. Você pode iniciar o estudo.')

    navigate(`/modulo/${id}`, { replace: true })
  }

  const cabecalho = (
    <div className="page-heading">
      <div>
        <span className="eyebrow">Diagnóstico inicial</span>

        <h1 style={{ fontSize: 'clamp(2.2rem,5vw,3.8rem)' }}>
          Vamos conhecer seu ponto de partida
        </h1>

        <p>
          Esta etapa não vale nota. Suas respostas ajudam a acompanhar
          a evolução da formação.
        </p>
      </div>
    </div>
  )

  if (data.jaRealizado) {
    return (
      <section className="page-shell">
        {cabecalho}

        <div className="card question-card">
          <h2>Diagnóstico já realizado</h2>

          <p>
            Ele é aplicado uma única vez. Você pode seguir para o
            conteúdo.
          </p>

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
          rotuloFinal="Concluir diagnóstico"
          onEnviar={enviar}
          onSalvar={salvar}
          onPausar={pausar}
          voltar={
            <Link className="btn btn-secondary" to="/painel">
              Painel
            </Link>
          }
          lateral={
            <>
              <strong>Por que fazemos este diagnóstico?</strong>

              <p>
                Para conhecer seu ponto de partida e comparar
                conhecimentos antes e depois da formação.
              </p>

              <strong>Uma etapa por vez</strong>

              <p>
                Suas respostas ficam salvas quando você avança.
                Você pode pausar e continuar depois.
              </p>
            </>
          }
        />
      </section>
    )
  }

  return (
    <section className="page-shell">
      {cabecalho}

      <div className="card question-card">
        <h2>
          {data.tentativaEmAndamento
            ? 'Você tem um diagnóstico em andamento'
            : 'Pronto para começar?'}
        </h2>

        <p>
          Responda às questões para registrar seu ponto de partida.
          O diagnóstico não vale nota de aprovação.
        </p>

        {erroAcao !== null ? <Erro erro={erroAcao} /> : null}

        <button
          className="btn btn-primary"
          type="button"
          disabled={abrindo || data.questoes.length === 0}
          onClick={() => void abrir()}
        >
          {abrindo
            ? 'Abrindo…'
            : data.tentativaEmAndamento
              ? 'Retomar diagnóstico'
              : 'Iniciar diagnóstico'}
        </button>

        <Link className="btn btn-secondary" to="/painel">
          Voltar ao painel
        </Link>
      </div>
    </section>
  )
}

export default DiagnosticPage
