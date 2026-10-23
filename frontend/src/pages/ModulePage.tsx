import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router'
import { api, ApiError } from '../lib/api'
import { useLoad } from '../lib/useLoad'
import type {
  AtividadeEstado,
  DiagnosticoEstado,
  Micromodulo,
  ProgressoDetalhe,
  Unidade,
} from '../lib/types'
import { Carregando, Erro, ProgressBar } from '../components/Feedback'

// Recursos opcionais (atividade/diagnóstico) devolvem 404 quando o módulo não os tem.
async function opcional<T>(p: Promise<T>): Promise<T | null> {
  try {
    return await p
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return null
    throw e
  }
}

async function carregarModulo(id: string) {
  const [modulo, progresso, diagnostico, atividade] = await Promise.all([
    api<Micromodulo>(`/micromodulos/${id}`),
    api<ProgressoDetalhe>(`/me/micromodulos/${id}/progresso`),
    opcional(api<DiagnosticoEstado>(`/micromodulos/${id}/diagnostico`)),
    opcional(api<AtividadeEstado>(`/micromodulos/${id}/atividade`)),
  ])
  return { modulo, progresso, diagnostico, atividade }
}

const VIDEO_DIRETO = /\.(mp4|webm|ogg)(\?|$)/i

// Mostra uma unidade de conteúdo conforme o tipo (RF04/RF12).
function ConteudoUnidade({ unidade }: { unidade: Unidade }) {
  const { tipoConteudo: tipo, conteudoTexto: texto, urlMidia: url } = unidade
  return (
    <>
      <span className="slide-kicker">
        Unidade {unidade.ordem} · {tipo.toLowerCase()}
      </span>
      {tipo === 'TEXTO' && <p style={{ fontSize: '1.3rem' }}>{texto}</p>}
      {tipo === 'IMAGEM' && url && <img src={url} alt={texto ?? 'Imagem do conteúdo'} style={{ maxHeight: '50vh', margin: '0 auto' }} />}
      {tipo === 'VIDEO' && url && (VIDEO_DIRETO.test(url) ? <video src={url} controls style={{ width: '100%' }} /> : null)}
      {(tipo === 'SLIDE' || (tipo === 'VIDEO' && url && !VIDEO_DIRETO.test(url))) && url && (
        <a className="btn btn-primary" href={url} target="_blank" rel="noreferrer">
          {tipo === 'SLIDE' ? 'Abrir apresentação' : 'Assistir ao vídeo'}
        </a>
      )}
      {tipo !== 'TEXTO' && texto && <div className="prompt-example">{texto}</div>}
    </>
  )
}

function ModulePage() {
  const { id = '' } = useParams()
  const { data, error, loading, reload } = useLoad(() => carregarModulo(id), [id])
  if (loading) return <Carregando />
  if (error || !data) return <section className="page-shell"><Erro erro={error} /></section>

  // RF03: com diagnóstico pendente, o back barra o conteúdo; levamos a pessoa até ele.
  if (data.diagnostico && !data.diagnostico.jaRealizado) {
    return <Navigate to={`/modulo/${id}/diagnostico`} replace />
  }
  // key = reinicia o estado do player quando os dados são recarregados.
  return <Player key={id} id={id} dados={data} recarregar={reload} />
}

function Player({
  id,
  dados,
  recarregar,
}: {
  id: string
  dados: NonNullable<Awaited<ReturnType<typeof carregarModulo>>>
  recarregar: () => void
}) {
  const { modulo, atividade } = dados
  const navigate = useNavigate()
  const unidades = modulo.unidadesConteudo
  const temAtividade = Boolean(atividade)
  const total = unidades.length + (temAtividade ? 1 : 0)

  const [progresso, setProgresso] = useState(dados.progresso)
  // Retoma do ponto salvo: primeira unidade ainda não concluída.
  const [indice, setIndice] = useState(() =>
    Math.min(dados.progresso.unidadesConcluidas, Math.max(total - 1, 0)),
  )
  const [erro, setErro] = useState<unknown>(null)
  const [ocupado, setOcupado] = useState(false)

  // Atividade (texto livre)
  const [texto, setTexto] = useState(atividade?.resposta?.respostaTexto ?? '')
  const [feedback, setFeedback] = useState(atividade?.resposta?.feedbackGerado ?? '')
  const [respondida, setRespondida] = useState(Boolean(atividade?.resposta))

  if (total === 0) {
    return (
      <section className="page-shell">
        <div className="card question-card">
          <h2>Este micromódulo ainda não tem conteúdo.</h2>
          <Link className="btn btn-secondary" to="/painel">Voltar</Link>
        </div>
      </section>
    )
  }

  const naAtividade = temAtividade && indice === unidades.length
  const unidadeAtual = naAtividade ? null : unidades[indice]
  const ultima = indice === total - 1
  const maisAlto = progresso.unidadesConcluidas // só dá para ir até aqui (back exige ordem)
  const todasConcluidas = progresso.unidadesConcluidas >= unidades.length
  const atividadeObrigatoria = Boolean(atividade?.atividade.obrigatoria)
  const bloqueadoNaAtividade = naAtividade && atividadeObrigatoria && !respondida

  async function concluirUnidadeAtual() {
    if (!unidadeAtual) return
    // Unidade nova: avisa o back (progresso é salvo lá). Já concluída: só navega.
    if (indice >= progresso.unidadesConcluidas) {
      const novo = await api<ProgressoDetalhe>(
        `/me/micromodulos/${id}/unidades/${unidadeAtual.id}/concluir`,
        { method: 'POST' },
      )
      setProgresso(novo)
    }
  }

  async function proximo() {
    setErro(null)
    setOcupado(true)
    try {
      await concluirUnidadeAtual()
      if (ultima) navigate(`/modulo/${id}/avaliacao`)
      else setIndice(indice + 1)
    } catch (e) {
      setErro(e)
      // Estado do back mudou (ex.: outra aba): recarrega para sincronizar.
      if (e instanceof ApiError && e.status === 409) recarregar()
    } finally {
      setOcupado(false)
    }
  }

  async function enviarAtividade(e: FormEvent) {
    e.preventDefault()
    setErro(null)
    setOcupado(true)
    try {
      const r = await api<{ feedbackGerado: string }>(`/micromodulos/${id}/atividade/respostas`, {
        method: 'POST',
        body: { respostaTexto: texto },
      })
      setFeedback(r.feedbackGerado)
      setRespondida(true)
    } catch (e2) {
      setErro(e2)
    } finally {
      setOcupado(false)
    }
  }

  function titulo(i: number) {
    return i < unidades.length ? `Unidade ${unidades[i].ordem}` : 'Atividade'
  }

  return (
    <section className="course-layout">
      <aside className="course-sidebar">
        <Link className="text-link" to="/painel">← Voltar à formação</Link>
        <span className="eyebrow" style={{ marginTop: '1.5rem' }}>Micromódulo</span>
        <h2>{modulo.titulo}</h2>
        <ol className="slide-list">
          {Array.from({ length: total }, (_, i) => {
            const liberado = i <= maisAlto && (i < unidades.length || todasConcluidas)
            return (
              <li key={i}>
                <button
                  type="button"
                  aria-current={i === indice ? 'step' : undefined}
                  disabled={!liberado}
                  onClick={() => setIndice(i)}
                >
                  <span className="slide-step">{i + 1}</span>
                  <span>{titulo(i)}</span>
                </button>
              </li>
            )
          })}
        </ol>
      </aside>

      <div className="course-main">
        <div className="course-topbar">
          <strong>
            Passo {indice + 1} de {total}
          </strong>
          <div style={{ width: 'min(100%,320px)' }}>
            <ProgressBar valor={progresso.percentualProgresso} rotulo="Progresso" />
          </div>
        </div>

        <div className="slide-stage">
          <article className="slide">
            {unidadeAtual && <ConteudoUnidade unidade={unidadeAtual} />}
            {naAtividade && atividade && (
              <form onSubmit={enviarAtividade}>
                <span className="slide-kicker">Atividade rápida</span>
                <h1>{atividade.atividade.enunciado}</h1>
                <textarea
                  value={texto}
                  onChange={(e) => setTexto(e.target.value)}
                  maxLength={5000}
                  required
                  aria-label="Sua resposta"
                />
                {feedback && <div className="feedback-box">{feedback}</div>}
                <button className="btn btn-secondary" type="submit" disabled={ocupado} style={{ marginTop: '1rem' }}>
                  {respondida ? 'Atualizar resposta' : 'Enviar resposta'}
                </button>
                {atividadeObrigatoria && !respondida && <p className="form-note">Esta atividade é obrigatória.</p>}
              </form>
            )}
          </article>
        </div>

        <Erro erro={erro} />
        <div className="course-controls">
          <button
            className="btn btn-secondary"
            type="button"
            disabled={indice === 0}
            onClick={() => setIndice(indice - 1)}
          >
            ← Anterior
          </button>
          <button
            className="btn btn-primary"
            type="button"
            disabled={ocupado || bloqueadoNaAtividade}
            onClick={proximo}
          >
            {ultima ? 'Ir para avaliação' : 'Próximo'} <span aria-hidden="true">→</span>
          </button>
        </div>
      </div>
    </section>
  )
}

export default ModulePage
