import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router'
import { api } from '../lib/api'
import { useLoad } from '../lib/useLoad'
import { carregarModulo } from '../lib/carregarModulo'
import { indiceRetomada, limiteNavegacao } from '../lib/retomada'
import type { ProgressoDetalhe } from '../lib/types'
import { Carregando, Erro, ProgressBar } from '../components/Feedback'
import ConteudoUnidade from '../components/ConteudoUnidade'

function ModulePage() {
  const { id = '' } = useParams()
  return <Modulo key={id} id={id} />
}

function Modulo({ id }: { id: string }) {
  const { data, error, loading, reload } = useLoad(() => carregarModulo(id), [id])
  if (loading) return <Carregando />
  if (error || !data) return (
    <section className="page-shell">
      <Erro erro={error} />
      <button className="btn btn-secondary" onClick={reload}>Tentar novamente</button>
      <Link className="btn btn-secondary" to="/painel">Voltar ao painel</Link>
    </section>
  )

  // RF03: diagnóstico pendente bloqueia a conclusão das unidades no backend.
  if (data.etapa === 'diagnostico') {
    return <Navigate to={`/modulo/${id}/diagnostico`} replace />
  }
  // O carregamento desmonta o player, sincronizando o estado após reload.
  return <Player id={id} dados={data} recarregar={reload} />
}

export function Player({
  id,
  dados,
  recarregar,
}: {
  id: string
  dados: Extract<Awaited<ReturnType<typeof carregarModulo>>, { etapa: 'estudo' }>
  recarregar: () => void
}) {
  const { modulo, atividade } = dados
  const navigate = useNavigate()
  const unidades = modulo.unidadesConteudo
  const temAtividade = Boolean(atividade)
  const total = unidades.length + (temAtividade ? 1 : 0)

  const [progresso, setProgresso] = useState(dados.progresso)
  const [indice, setIndice] = useState(() => indiceRetomada(unidades, dados.progresso, temAtividade) ?? 0)
  const [erro, setErro] = useState<unknown>(null)
  const [ocupado, setOcupado] = useState(false)
  const [midia, setMidia] = useState<{ id: string; pronta: boolean } | null>(null)
  const operacaoEmCurso = useRef(false)
  const conteudoRef = useRef<HTMLElement>(null)
  const erroRef = useRef<HTMLDivElement>(null)
  const primeiroFoco = useRef(true)

  useEffect(() => {
    if (primeiroFoco.current) { primeiroFoco.current = false; return }
    conteudoRef.current?.focus()
  }, [indice])

  useEffect(() => {
    if (erro) erroRef.current?.focus()
  }, [erro])

  // Atividade (texto livre)
  const [texto, setTexto] = useState(atividade?.resposta?.respostaTexto ?? '')
  const [feedback, setFeedback] = useState(atividade?.resposta?.feedbackGerado ?? '')
  const [respondida, setRespondida] = useState(Boolean(atividade?.resposta))

  const maisAlto = limiteNavegacao(unidades, progresso)
  if (maisAlto === null) return (
    <section className="page-shell">
      <div className="alert" role="alert">O progresso retornado não identifica uma unidade de retomada válida. Sincronize os dados; se persistir, informe a equipe responsável.</div>
      <button className="btn btn-secondary" onClick={recarregar}>Sincronizar progresso</button>
      <Link className="btn btn-secondary" to="/painel">Voltar ao painel</Link>
    </section>
  )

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
  const fronteira = maisAlto
  const unidadeAtual = naAtividade ? null : unidades[indice]
  const ultima = indice === total - 1
  const todasConcluidas = progresso.unidadeRetomada === null
  const atividadeObrigatoria = Boolean(atividade?.atividade.obrigatoria)
  const bloqueadoNaAtividade = naAtividade && atividadeObrigatoria && !respondida
  const bloqueadoNaMidia = Boolean(unidadeAtual && (midia?.id !== unidadeAtual.id || !midia.pronta))

  async function concluirUnidadeAtual() {
    if (!unidadeAtual) return progresso
    // Repetir conclusão é idempotente no backend, inclusive após reordenação.
    const novo = await api<ProgressoDetalhe>(
      `/me/micromodulos/${id}/unidades/${unidadeAtual.id}/concluir`,
      { method: 'POST' },
    )
    setProgresso(novo)
    return novo
  }

  async function proximo() {
    if (operacaoEmCurso.current || bloqueadoNaMidia || bloqueadoNaAtividade) return
    operacaoEmCurso.current = true
    setErro(null)
    setOcupado(true)
    try {
      const novo = await concluirUnidadeAtual()
      const destino = indiceRetomada(unidades, novo, temAtividade)
      if (destino === null) return // a próxima renderização mostra a inconsistência
      if (ultima) navigate(`/modulo/${id}/avaliacao`)
      else setIndice(indice < fronteira ? indice + 1 : destino)
    } catch (e) {
      setErro(e)
      // A sincronização é explícita para não apagar resposta de atividade em erro.
    } finally {
      setOcupado(false)
      operacaoEmCurso.current = false
    }
  }

  async function enviarAtividade(e: FormEvent) {
    e.preventDefault()
    if (operacaoEmCurso.current) return
    operacaoEmCurso.current = true
    setErro(null)
    setOcupado(true)
    try {
      const r = await api<{ feedbackGerado: string }>(`/micromodulos/${id}/atividade/respostas`, {
        method: 'POST',
        body: { respostaTexto: texto },
      })
      setFeedback(r.feedbackGerado)
      setRespondida(true)
      setProgresso(await api<ProgressoDetalhe>(`/me/micromodulos/${id}/progresso`))
    } catch (e2) {
      setErro(e2)
    } finally {
      setOcupado(false)
      operacaoEmCurso.current = false
    }
  }

  function titulo(i: number) {
    return i < unidades.length ? `Unidade ${unidades[i].ordem}` : 'Atividade'
  }

  return (
    <section className="course-layout">
      <aside className="course-sidebar">
        <Link className="text-link" to="/painel">← Voltar à formação</Link>
        <span className="eyebrow">Micromódulo</span>
        <h2>{modulo.titulo}</h2>
        <ol className="slide-list">
          {Array.from({ length: total }, (_, i) => {
            const liberado = i <= maisAlto && (i < unidades.length || todasConcluidas)
            return (
              <li key={i}>
                <button
                  type="button"
                  aria-current={i === indice ? 'step' : undefined}
                  disabled={ocupado || !liberado}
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
          <article className="slide" ref={conteudoRef} tabIndex={-1} aria-label={titulo(indice)}>
            {unidadeAtual && <ConteudoUnidade key={unidadeAtual.id} unidade={unidadeAtual} onDisponibilidade={setMidia} />}
            {naAtividade && atividade && (
              <form onSubmit={enviarAtividade}>
                <span className="slide-kicker">Atividade rápida</span>
                <h1>{atividade.atividade.enunciado}</h1>
                <textarea
                  value={texto}
                  onChange={(e) => setTexto(e.target.value)}
                  maxLength={5000}
                  required
                  disabled={ocupado}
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

        <div ref={erroRef} tabIndex={-1}>
          <Erro erro={erro} />
          {Boolean(erro) && <button className="btn btn-secondary" onClick={recarregar}>Sincronizar progresso</button>}
        </div>
        <div className="course-controls">
          <button
            className="btn btn-secondary"
            type="button"
            disabled={ocupado || indice === 0}
            onClick={() => setIndice(indice - 1)}
          >
            ← Anterior
          </button>
          <button
            className="btn btn-primary"
            type="button"
            disabled={ocupado || bloqueadoNaAtividade || bloqueadoNaMidia}
            onClick={proximo}
          >
            {ultima ? 'Ir para avaliação' : 'Próximo'} <span aria-hidden="true">→</span>
          </button>
        </div>
        {bloqueadoNaMidia && <p className="form-note course-media-note">O avanço será liberado quando o conteúdo estiver disponível.</p>}
      </div>
    </section>
  )
}

export default ModulePage
