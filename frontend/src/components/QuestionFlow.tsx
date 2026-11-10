import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react'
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
  const envioEmCurso = useRef(false)
  const enunciadoRef = useRef<HTMLHeadingElement>(null)
  const erroRef = useRef<HTMLDivElement>(null)
  useEffect(() => { enunciadoRef.current?.focus() }, [indice])
  useEffect(() => { if (erro) erroRef.current?.focus() }, [erro])

  const questao = questoes[indice]
  const progresso = ((indice + 1) / questoes.length) * 100
  const ultima = indice === questoes.length - 1

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (envioEmCurso.current || !questao) return
    const respondida = (q: Questao) => q.alternativas.some((a) => a.id === escolhas[q.id])
    if (!respondida(questao)) return
    if (!ultima) {
      setIndice(indice + 1)
      return
    }
    const pendente = questoes.findIndex((q) => !respondida(q))
    if (pendente !== -1) {
      setIndice(pendente)
      return
    }
    // Ref muda imediatamente; estado React só aparece no próximo render.
    envioEmCurso.current = true
    setEnviando(true)
    setErro(null)
    try {
      await onEnviar(
        questoes.map((q) => ({ questaoId: q.id, alternativaId: escolhas[q.id] })),
      )
    } catch (err) {
      setErro(err)
      envioEmCurso.current = false
      setEnviando(false)
    }
  }

  if (!questao) return <div className="card question-card" role="status">Nenhuma questão disponível.</div>

  return (
    <div className="quiz-layout">
      <form className="card question-card" onSubmit={handleSubmit} aria-busy={enviando}>
        <div className="progress-header">
          <span>
            Questão {indice + 1} de {questoes.length}
          </span>
          <span>{Math.round(progresso)}%</span>
        </div>
        <div className="progress-track" style={{ '--progress': `${progresso}%` } as React.CSSProperties}>
          <span></span>
        </div>
        <h2 ref={enunciadoRef} tabIndex={-1} id={`titulo-${questao.id}`}>{questao.enunciado}</h2>
        <fieldset className="option-list question-options" aria-labelledby={`titulo-${questao.id}`} disabled={enviando}>
          {questao.alternativas.map((alt) => (
            <label className="option" key={alt.id}>
              <input
                type="radio"
                name={`questao-${questao.id}`}
                checked={escolhas[questao.id] === alt.id}
                onChange={() => setEscolhas({ ...escolhas, [questao.id]: alt.id })}
                required
                disabled={enviando}
              />
              <span>{alt.texto}</span>
            </label>
          ))}
        </fieldset>
        <div ref={erroRef} tabIndex={-1}><Erro erro={erro} /></div>
        {enviando && <p role="status">Enviando respostas. Aguarde a confirmação.</p>}
        <div className="form-actions">
          {indice > 0 ? (
            <button className="btn btn-secondary" type="button" disabled={enviando} onClick={() => { if (!envioEmCurso.current) setIndice(indice - 1) }}>
              Voltar
            </button>
          ) : (
            (enviando ? <span /> : voltar ?? <span />)
          )}
          <button className="btn btn-primary" type="submit" disabled={enviando || !escolhas[questao.id]}>
            {enviando ? 'Enviando…' : ultima ? rotuloFinal : 'Salvar e continuar'} <span aria-hidden="true">→</span>
          </button>
        </div>
      </form>
      <aside className="info-card">{lateral}</aside>
    </div>
  )
}
