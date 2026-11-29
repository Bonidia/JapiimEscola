import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
import type { Questao, Resposta } from '../lib/types'
import { Erro } from './Feedback'

interface Props {
  questoes: Questao[]
  rotuloFinal: string
  onEnviar: (respostas: Resposta[]) => Promise<void>
  lateral: ReactNode
  voltar?: ReactNode
  respostasIniciais?: Resposta[]
  onSalvar?: (respostas: Resposta[]) => Promise<void>
  onPausar?: () => Promise<void>
}

// Uma questão por vez. Utilizado no diagnóstico e na avaliação final.
export default function QuestionFlow({
  questoes,
  rotuloFinal,
  onEnviar,
  lateral,
  voltar,
  respostasIniciais = [],
  onSalvar,
  onPausar,
}: Props) {
  const [escolhas, setEscolhas] = useState<Record<string, string>>(
    () =>
      Object.fromEntries(
        respostasIniciais.map((resposta) => [
          resposta.questaoId,
          resposta.alternativaId,
        ]),
      ),
  )

  // Ao retomar uma tentativa pausada, abre direto na primeira questão pendente.
  const [indice, setIndice] = useState(() => {
    if (!questoes.length || !respostasIniciais.length) return 0
    const respondidas = new Set(respostasIniciais.map((r) => r.questaoId))
    const primeiraPendente = questoes.findIndex((q) => !respondidas.has(q.id))
    return primeiraPendente === -1 ? questoes.length - 1 : primeiraPendente
  })

  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState<unknown>(null)

  const envioEmCurso = useRef(false)
  const enunciadoRef = useRef<HTMLHeadingElement>(null)
  const erroRef = useRef<HTMLDivElement>(null)
  const primeiraRenderizacao = useRef(true)

  useEffect(() => {
    if (primeiraRenderizacao.current) {
      primeiraRenderizacao.current = false
      return
    }
    enunciadoRef.current?.focus()
  }, [indice])

  useEffect(() => {
    if (erro) erroRef.current?.focus()
  }, [erro])

  const questao = questoes[indice]

  const progresso = questoes.length
    ? ((indice + 1) / questoes.length) * 100
    : 0

  const ultima = indice === questoes.length - 1
  const totalRespondidas = questoes.filter((q) =>
    q.alternativas.some((alt) => alt.id === escolhas[q.id]),
  ).length

  // Verifica se a alternativa escolhida pertence à questão.
  function respondida(q: Questao) {
    return q.alternativas.some((alt) => alt.id === escolhas[q.id])
  }

  // Organiza as respostas selecionadas.
  function respostasAtuais(): Resposta[] {
    return questoes
      .filter(respondida)
      .map((q) => ({
        questaoId: q.id,
        alternativaId: escolhas[q.id],
      }))
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()

    if (envioEmCurso.current || !questao || !respondida(questao)) {
      return
    }

    envioEmCurso.current = true
    setEnviando(true)
    setErro(null)

    try {
      const respostas = respostasAtuais()

      // Salva as respostas antes de avançar.
      if (onSalvar) {
        await onSalvar(respostas)
      }

      // Avança para a próxima questão.
      if (!ultima) {
        setIndice((atual) => atual + 1)
        setEnviando(false)
        envioEmCurso.current = false
        return
      }

      // Verifica se todas as questões foram respondidas.
      const pendente = questoes.findIndex((q) => !respondida(q))

      if (pendente !== -1) {
        setIndice(pendente)
        setEnviando(false)
        envioEmCurso.current = false
        return
      }

      // Envia todas as respostas para finalizar.
      await onEnviar(respostasAtuais())
    } catch (err) {
      setErro(err)
      setEnviando(false)
      envioEmCurso.current = false
    }
  }

  async function pausar() {
    if (!onPausar || envioEmCurso.current) return

    envioEmCurso.current = true
    setEnviando(true)
    setErro(null)

    try {
      // Salva as respostas antes de sair.
      if (onSalvar) {
        await onSalvar(respostasAtuais())
      }

      await onPausar()
    } catch (err) {
      setErro(err)
      setEnviando(false)
      envioEmCurso.current = false
    }
  }

  if (!questao) {
    return (
      <div className="card question-card" role="status">
        Nenhuma questão disponível.
      </div>
    )
  }

  return (
    <div className="quiz-layout">
      <form
        className="card question-card"
        onSubmit={handleSubmit}
        aria-busy={enviando}
      >
        <div className="progress-header">
          <span aria-live="polite">
            Questão {indice + 1} de {questoes.length} ({totalRespondidas} respondida{totalRespondidas === 1 ? '' : 's'})
          </span>
          <span>{Math.round(progresso)}%</span>
        </div>

        <div
          className="progress-track"
          role="progressbar"
          aria-label="Progresso das questões"
          aria-valuenow={Math.round(progresso)}
          aria-valuemin={0}
          aria-valuemax={100}
          style={{ '--progress': `${progresso}%` } as React.CSSProperties}
        >
          <span></span>
        </div>

        <h2
          ref={enunciadoRef}
          tabIndex={-1}
          id={`titulo-${questao.id}`}
        >
          {questao.enunciado}
        </h2>

        <fieldset
          className="option-list question-options"
          aria-labelledby={`titulo-${questao.id}`}
          disabled={enviando}
        >
          {questao.alternativas.map((alt) => (
            <label className="option" key={alt.id}>
              <input
                type="radio"
                name={`questao-${questao.id}`}
                checked={escolhas[questao.id] === alt.id}
                onChange={() =>
                  setEscolhas((atual) => ({
                    ...atual,
                    [questao.id]: alt.id,
                  }))
                }
                required
                disabled={enviando}
              />
              <span>{alt.texto}</span>
            </label>
          ))}
        </fieldset>

        <div ref={erroRef} tabIndex={-1}>
          <Erro erro={erro} />
        </div>

        {enviando && (
          <p role="status" aria-live="polite">Salvando respostas…</p>
        )}

        <div className="form-actions">
          {indice > 0 ? (
            <button
              className="btn btn-secondary"
              type="button"
              disabled={enviando}
              onClick={() => setIndice((atual) => atual - 1)}
            >
              ← Voltar
            </button>
          ) : (
            voltar ?? <span />
          )}

          <div className="button-row">
            {onPausar && (
              <button
                className="btn btn-secondary"
                type="button"
                disabled={enviando}
                onClick={() => void pausar()}
              >
                Pausar e sair
              </button>
            )}

            <button
              className="btn btn-primary"
              type="submit"
              disabled={enviando || !respondida(questao)}
            >
              {enviando
                ? 'Enviando…'
                : ultima
                  ? rotuloFinal
                  : 'Salvar e continuar'}

              <span aria-hidden="true">→</span>
            </button>
          </div>
        </div>
      </form>

      <aside className="info-card" aria-label="Informações da etapa">{lateral}</aside>
    </div>
  )
}