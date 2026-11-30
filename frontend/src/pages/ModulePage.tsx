import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router'
import { api } from '../lib/api'
import { useLoad } from '../lib/useLoad'
import { carregarModulo } from '../lib/carregarModulo'
import { indiceRetomada, limiteNavegacao } from '../lib/retomada'
import type { AtividadeEstado, PerguntaAtividadeParticipante, ProgressoDetalhe } from '../lib/types'
import { Carregando, Erro, ProgressBar } from '../components/Feedback'
import ConteudoUnidade from '../components/ConteudoUnidade'

interface RespostaAtividadeRetorno {
  feedbackGerado: string
  acertou: boolean
  dataResposta: string
  atualizado: boolean
  atividadeConcluida: boolean
  mensagemConclusao: string | null
}

function extrairPerguntas(atividade: AtividadeEstado | null): PerguntaAtividadeParticipante[] {
  if (!atividade) return []
  if (Array.isArray(atividade.atividade?.perguntas)) return atividade.atividade.perguntas
  const direto = atividade as unknown as { perguntas?: PerguntaAtividadeParticipante[] }
  return Array.isArray(direto.perguntas) ? direto.perguntas : []
}

function extrairEnunciado(atividade: AtividadeEstado | null): string {
  if (!atividade) return ''
  if (typeof atividade.atividade?.enunciado === 'string') return atividade.atividade.enunciado
  const direto = atividade as unknown as { enunciado?: string }
  return typeof direto.enunciado === 'string' ? direto.enunciado : 'Atividade do micromódulo'
}

function extrairObrigatoria(atividade: AtividadeEstado | null): boolean {
  if (!atividade) return true
  if (typeof atividade.atividade?.obrigatoria === 'boolean') return atividade.atividade.obrigatoria
  const direto = atividade as unknown as { obrigatoria?: boolean }
  return typeof direto.obrigatoria === 'boolean' ? direto.obrigatoria : true
}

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
      <div className="button-row" style={{ marginTop: '1rem' }}>
        <button className="btn btn-secondary" type="button" onClick={reload}>Tentar novamente</button>
        <Link className="btn btn-secondary" to="/painel">Voltar ao painel</Link>
      </div>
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
  const unidades = modulo.unidadesConteudo ?? []
  const temAtividade = Boolean(atividade || dados.progresso.atividade)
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

  // Estado da atividade formativa (múltipla escolha com feedback por alternativa)
  const [enunciadoAtividade, setEnunciadoAtividade] = useState(() => extrairEnunciado(atividade))
  const [atividadeObrigatoria, setAtividadeObrigatoria] = useState(() => extrairObrigatoria(atividade))
  const [perguntasAtividade, setPerguntasAtividade] = useState<PerguntaAtividadeParticipante[]>(() =>
    extrairPerguntas(atividade),
  )
  const [escolhasAtividade, setEscolhasAtividade] = useState<Record<string, string>>(() =>
    Object.fromEntries(
      extrairPerguntas(atividade)
        .filter((p) => Boolean(p.resposta?.alternativaId))
        .map((p) => [p.id, p.resposta!.alternativaId]),
    ),
  )
  const [atividadeConcluida, setAtividadeConcluida] = useState(
    Boolean(atividade?.concluida || dados.progresso.atividade?.respondida),
  )
  const [mensagemConclusao, setMensagemConclusao] = useState<string | null>(
    atividade?.atividade?.mensagemConclusao ?? null,
  )
  const [enviandoPerguntaId, setEnviandoPerguntaId] = useState<string | null>(null)

  useEffect(() => {
    if (primeiroFoco.current) { primeiroFoco.current = false; return }
    conteudoRef.current?.focus()
  }, [indice])

  useEffect(() => {
    if (erro) erroRef.current?.focus()
  }, [erro])

  const maisAlto = limiteNavegacao(unidades, progresso)
  if (maisAlto === null) return (
    <section className="page-shell">
      <div className="alert" role="alert">O progresso retornado não identifica uma unidade de retomada válida. Sincronize os dados; se persistir, informe a equipe responsável.</div>
      <div className="button-row" style={{ marginTop: '1rem' }}>
        <button className="btn btn-secondary" type="button" onClick={recarregar}>Sincronizar progresso</button>
        <Link className="btn btn-secondary" to="/painel">Voltar ao painel</Link>
      </div>
    </section>
  )

  if (total === 0) {
    return (
      <section className="page-shell">
        <div className="card question-card">
          <h2>Este micromódulo ainda não tem conteúdo.</h2>
          <p className="prototype-note">Aguarde a publicação das unidades pela equipe responsável ou volte ao painel.</p>
          <Link className="btn btn-secondary" to="/painel">Voltar ao painel</Link>
        </div>
      </section>
    )
  }

  const naAtividade = temAtividade && indice === unidades.length
  const fronteira = maisAlto
  const unidadeAtual = naAtividade ? null : unidades[indice]
  const ultima = indice === total - 1
  const todasConcluidas = progresso.unidadeRetomada === null
  const bloqueadoNaAtividade = naAtividade && atividadeObrigatoria && !atividadeConcluida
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

  async function atualizarDadosAtividade() {
    const atualizada = await api<AtividadeEstado>(`/micromodulos/${id}/atividade`)
    const perguntas = extrairPerguntas(atualizada)
    setEnunciadoAtividade(extrairEnunciado(atualizada))
    setAtividadeObrigatoria(extrairObrigatoria(atualizada))
    setPerguntasAtividade(perguntas)
    setAtividadeConcluida(Boolean(atualizada.concluida))
    setMensagemConclusao(atualizada.atividade?.mensagemConclusao ?? null)
    setEscolhasAtividade((prev) => ({
      ...Object.fromEntries(
        perguntas
          .filter((p) => Boolean(p.resposta?.alternativaId))
          .map((p) => [p.id, p.resposta!.alternativaId]),
      ),
      ...prev,
    }))
  }

  async function recarregarDadosAtividade() {
    if (operacaoEmCurso.current) return
    operacaoEmCurso.current = true
    setErro(null)
    setOcupado(true)
    try {
      await atualizarDadosAtividade()
    } catch (e) {
      setErro(e)
    } finally {
      setOcupado(false)
      operacaoEmCurso.current = false
    }
  }

  async function proximo() {
    if (operacaoEmCurso.current || bloqueadoNaMidia || bloqueadoNaAtividade) return
    operacaoEmCurso.current = true
    setErro(null)
    setOcupado(true)
    try {
      const novo = await concluirUnidadeAtual()
      const destino = indiceRetomada(unidades, novo, temAtividade)
      if (destino === null) return

      const proximoIndice = indice < fronteira ? indice + 1 : destino
      // Se o próximo passo for a atividade e ainda não temos as perguntas carregadas, busca agora.
      if (temAtividade && proximoIndice === unidades.length && perguntasAtividade.length === 0) {
        await atualizarDadosAtividade()
      }

      if (ultima) navigate(`/modulo/${id}/avaliacao`)
      else setIndice(proximoIndice)
    } catch (e) {
      setErro(e)
    } finally {
      setOcupado(false)
      operacaoEmCurso.current = false
    }
  }

  async function responderPerguntaAtividade(perguntaId: string) {
    const alternativaId = escolhasAtividade[perguntaId]
    if (!alternativaId || operacaoEmCurso.current) return

    operacaoEmCurso.current = true
    setErro(null)
    setEnviandoPerguntaId(perguntaId)
    try {
      const r = await api<RespostaAtividadeRetorno>(`/micromodulos/${id}/atividade/respostas`, {
        method: 'POST',
        body: { perguntaId, alternativaId },
      })

      setPerguntasAtividade((atuais) =>
        atuais.map((p) =>
          p.id === perguntaId
            ? {
                ...p,
                resposta: {
                  alternativaId,
                  feedbackGerado: r.feedbackGerado,
                  dataResposta: r.dataResposta,
                  acertou: r.acertou,
                },
              }
            : p,
        ),
      )

      setAtividadeConcluida(r.atividadeConcluida)
      if (r.mensagemConclusao) {
        setMensagemConclusao(r.mensagemConclusao)
      }
      setProgresso(await api<ProgressoDetalhe>(`/me/micromodulos/${id}/progresso`))
    } catch (e2) {
      setErro(e2)
    } finally {
      setEnviandoPerguntaId(null)
      operacaoEmCurso.current = false
    }
  }

  function titulo(i: number) {
    return i < unidades.length ? `Unidade ${unidades[i].ordem}` : 'Atividade'
  }

  return (
    <section className="course-layout">
      <aside className="course-sidebar" aria-label="Navegação do micromódulo">
        <Link className="text-link" to="/painel">← Voltar à formação</Link>
        <span className="eyebrow">Micromódulo</span>
        <h2>{modulo.titulo}</h2>
        <ol className="slide-list" aria-label="Etapas do micromódulo">
          {Array.from({ length: total }, (_, i) => {
            const liberado = i <= maisAlto && (i < unidades.length || todasConcluidas)
            return (
              <li key={i}>
                <button
                  type="button"
                  aria-current={i === indice ? 'step' : undefined}
                  disabled={ocupado || Boolean(enviandoPerguntaId) || !liberado}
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
          <strong aria-live="polite">
            Passo {indice + 1} de {total}
          </strong>
          <div style={{ width: 'min(100%,320px)' }}>
            <ProgressBar valor={progresso.percentualProgresso} rotulo="Progresso" />
          </div>
        </div>

        <div className="slide-stage">
          <article className="slide" ref={conteudoRef} tabIndex={-1} aria-label={titulo(indice)}>
            {unidadeAtual && <ConteudoUnidade key={unidadeAtual.id} unidade={unidadeAtual} onDisponibilidade={setMidia} />}

            {naAtividade && (
              <div className="atividade-flow">
                <h1 className="activity-title">Atividade rápida</h1>
                {enunciadoAtividade && <p className="study-copy activity-prompt">{enunciadoAtividade}</p>}
                <p className="prototype-note">
                  Selecione uma alternativa em cada pergunta e confirme para receber o feedback imediato.
                </p>

                {perguntasAtividade.length === 0 ? (
                  <div className="alert" role="alert" style={{ marginTop: '1rem' }}>
                    <p>Não foi possível carregar as perguntas da atividade.</p>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      disabled={ocupado}
                      onClick={() => void recarregarDadosAtividade()}
                    >
                      {ocupado ? 'Carregando…' : 'Carregar perguntas'}
                    </button>
                  </div>
                ) : (
                  <div style={{ display: 'grid', gap: '1.25rem', marginTop: '1rem' }}>
                    {perguntasAtividade.map((pergunta, idx) => {
                      const escolhaAtual = escolhasAtividade[pergunta.id] ?? ''
                      const enviandoEsta = enviandoPerguntaId === pergunta.id
                      const jaConfirmadaMesma = pergunta.resposta?.alternativaId === escolhaAtual

                      return (
                        <fieldset
                          key={pergunta.id}
                          className="card"
                          style={{ padding: '1rem' }}
                          disabled={enviandoEsta || ocupado}
                        >
                          <legend style={{ fontWeight: 700, padding: '0 0.25rem' }}>
                            Pergunta {idx + 1} de {perguntasAtividade.length}
                          </legend>
                          <p style={{ fontWeight: 600, marginTop: '0.25rem' }}>{pergunta.enunciado}</p>

                          <div className="option-list question-options" style={{ marginTop: '0.75rem' }}>
                            {pergunta.alternativas.map((alt) => (
                              <label className="option" key={alt.id}>
                                <input
                                  type="radio"
                                  name={`atividade-pergunta-${pergunta.id}`}
                                  checked={escolhaAtual === alt.id}
                                  onChange={() =>
                                    setEscolhasAtividade((prev) => ({
                                      ...prev,
                                      [pergunta.id]: alt.id,
                                    }))
                                  }
                                />
                                <span>{alt.texto}</span>
                              </label>
                            ))}
                          </div>

                          {pergunta.resposta && (
                            <div
                              className="feedback-box"
                              role="status"
                              aria-live="polite"
                              style={{ marginTop: '0.75rem' }}
                            >
                              <strong>
                                {pergunta.resposta.acertou ? '✓ Resposta adequada: ' : '↺ Ponto de atenção: '}
                              </strong>
                              {pergunta.resposta.feedbackGerado}
                            </div>
                          )}

                          <div style={{ marginTop: '0.75rem' }}>
                            <button
                              type="button"
                              className="btn btn-secondary"
                              disabled={!escolhaAtual || enviandoEsta || jaConfirmadaMesma}
                              onClick={() => void responderPerguntaAtividade(pergunta.id)}
                            >
                              {enviandoEsta
                                ? 'Verificando…'
                                : pergunta.resposta
                                  ? 'Atualizar resposta'
                                  : 'Confirmar resposta'}
                            </button>
                          </div>
                        </fieldset>
                      )
                    })}
                  </div>
                )}

                {atividadeConcluida && mensagemConclusao && (
                  <div className="feedback-box" role="status" aria-live="polite" style={{ marginTop: '1.25rem' }}>
                    <strong>Conclusão da atividade: </strong>
                    {mensagemConclusao}
                  </div>
                )}

                {atividadeObrigatoria && !atividadeConcluida && (
                  <p className="form-note" style={{ marginTop: '0.75rem' }}>
                    Responda todas as perguntas desta atividade para liberar a avaliação final.
                  </p>
                )}
              </div>
            )}
          </article>
        </div>

        <div ref={erroRef} tabIndex={-1}>
          <Erro erro={erro} />
          {Boolean(erro) && (
            <button className="btn btn-secondary" type="button" onClick={recarregar}>
              Sincronizar progresso
            </button>
          )}
        </div>
        <div className="course-controls">
          <button
            className="btn btn-secondary"
            type="button"
            disabled={ocupado || Boolean(enviandoPerguntaId) || indice === 0}
            onClick={() => setIndice(indice - 1)}
          >
            ← Anterior
          </button>
          <button
            className="btn btn-primary"
            type="button"
            disabled={ocupado || Boolean(enviandoPerguntaId) || bloqueadoNaAtividade || bloqueadoNaMidia}
            onClick={proximo}
          >
            {ocupado ? 'Salvando…' : ultima ? 'Ir para avaliação' : 'Próximo'} <span aria-hidden="true">→</span>
          </button>
        </div>
        {bloqueadoNaMidia && (
          <p className="form-note course-media-note" role="status">
            O avanço será liberado quando o conteúdo estiver disponível.
          </p>
        )}
      </div>
    </section>
  )
}

export default ModulePage
