import { useState, type FormEvent, type ReactNode } from 'react'
import type { Questao, Resposta } from '../lib/types'
import { Erro } from './Feedback'

interface Props {
  questoes: Questao[]
  rotuloFinal: string
  // Envia todas as respostas de uma vez (o back corrige tudo junto).
  onEnviar: (respostas: Resposta[]) => Promise<void>
  lateral: ReactNode
  voltar?: ReactNode
}

// Uma questão por vez (igual ao protótipo). Serve para diagnóstico e avaliação final.
export default function QuestionFlow({ questoes, rotuloFinal, onEnviar, lateral, voltar }: Props) {
  const [indice, setIndice] = useState(0)
  const [escolhas, setEscolhas] = useState<Record<string, string>>({})
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState<unknown>(null)

  const questao = questoes[indice]
  const progresso = ((indice + 1) / questoes.length) * 100
  const ultima = indice === questoes.length - 1

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (!ultima) {
      setIndice(indice + 1)
      return
    }
    setEnviando(true)
    setErro(null)
    try {
      await onEnviar(
        questoes.map((q) => ({ questaoId: q.id, alternativaId: escolhas[q.id] })),
      )
    } catch (err) {
      setErro(err)
      setEnviando(false)
    }
  }

  return (
    <div className="quiz-layout">
      <form className="card question-card" onSubmit={handleSubmit}>
        <div className="progress-header">
          <span>
            Questão {indice + 1} de {questoes.length}
          </span>
          <span>{Math.round(progresso)}%</span>
        </div>
        <div className="progress-track" style={{ '--progress': `${progresso}%` } as React.CSSProperties}>
          <span></span>
        </div>
        <h2>{questao.enunciado}</h2>
        <div className="option-list">
          {questao.alternativas.map((alt) => (
            <label className="option" key={alt.id}>
              <input
                type="radio"
                name={`questao-${questao.id}`}
                checked={escolhas[questao.id] === alt.id}
                onChange={() => setEscolhas({ ...escolhas, [questao.id]: alt.id })}
                required
              />
              <span>{alt.texto}</span>
            </label>
          ))}
        </div>
        <Erro erro={erro} />
        <div className="form-actions">
          {indice > 0 ? (
            <button className="btn btn-secondary" type="button" onClick={() => setIndice(indice - 1)}>
              Voltar
            </button>
          ) : (
            (voltar ?? <span />)
          )}
          <button className="btn btn-primary" type="submit" disabled={enviando}>
            {ultima ? rotuloFinal : 'Salvar e continuar'} <span aria-hidden="true">→</span>
          </button>
        </div>
      </form>
      <aside className="info-card">{lateral}</aside>
    </div>
  )
}
