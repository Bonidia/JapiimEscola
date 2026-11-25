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

export default function QuestionFlow({ questoes, rotuloFinal, onEnviar, lateral, voltar, respostasIniciais = [], onSalvar, onPausar }: Props) {
  const [indice, setIndice] = useState(0)
  const [escolhas, setEscolhas] = useState<Record<string, string>>(() => Object.fromEntries(respostasIniciais.map((r) => [r.questaoId, r.alternativaId])))
  const [enviando, setEnviando] = useState(false)
  const [erro, setErro] = useState<unknown>(null)
  const envioEmCurso = useRef(false)
  const enunciadoRef = useRef<HTMLHeadingElement>(null)
  const erroRef = useRef<HTMLDivElement>(null)
  useEffect(() => { enunciadoRef.current?.focus() }, [indice])
  useEffect(() => { if (erro) erroRef.current?.focus() }, [erro])
  const questao = questoes[indice]
  const progresso = questoes.length ? ((indice + 1) / questoes.length) * 100 : 0
  const ultima = indice === questoes.length - 1
  const respostasAtuais = () => questoes.filter((q) => escolhas[q.id]).map((q) => ({ questaoId: q.id, alternativaId: escolhas[q.id] }))

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (envioEmCurso.current || !questao || !escolhas[questao.id]) return
    const respondidas = respostasAtuais()
    setErro(null)
    if (onSalvar) {
      setEnviando(true)
      try { await onSalvar(respondidas) }
      catch (err) { setErro(err); setEnviando(false); return }
      finally { /* estado é liberado abaixo ou no catch */ }
      setEnviando(false)
    }
    if (!ultima) { setIndice((i) => i + 1); return }
    const pendente = questoes.findIndex((q) => !escolhas[q.id])
    if (pendente !== -1) { setIndice(pendente); return }
    envioEmCurso.current = true; setEnviando(true)
    try { await onEnviar(respostasAtuais()) }
    catch (err) { setErro(err); envioEmCurso.current = false; setEnviando(false) }
  }

  async function pausar() {
    if (!onPausar || envioEmCurso.current) return
    setEnviando(true); setErro(null)
    try { if (onSalvar) await onSalvar(respostasAtuais()); await onPausar() }
    catch (err) { setErro(err); setEnviando(false); return }
    setEnviando(false)
  }

  if (!questao) return <div className="card question-card" role="status">Nenhuma questão disponível.</div>
  return <div className="quiz-layout">
    <form className="card question-card" onSubmit={handleSubmit} aria-busy={enviando}>
      <div className="progress-header"><span>Questão {indice + 1} de {questoes.length}</span><span>{Math.round(progresso)}%</span></div>
      <div className="progress-track" style={{ '--progress': `${progresso}%` } as React.CSSProperties}><span /></div>
      <h2 ref={enunciadoRef} tabIndex={-1} id={`titulo-${questao.id}`}>{questao.enunciado}</h2>
      <fieldset className="option-list question-options" aria-labelledby={`titulo-${questao.id}`} disabled={enviando}>
        {questao.alternativas.map((alt) => <label className="option" key={alt.id}><input type="radio" name={`questao-${questao.id}`} checked={escolhas[questao.id] === alt.id} onChange={() => setEscolhas((at) => ({ ...at, [questao.id]: alt.id }))} required disabled={enviando} /><span>{alt.texto}</span></label>)}
      </fieldset>
      <div ref={erroRef} tabIndex={-1}><Erro erro={erro} /></div>
      {enviando && <p role="status">Salvando respostas…</p>}
      <div className="form-actions">
        {indice > 0 ? <button className="btn btn-secondary" type="button" disabled={enviando} onClick={() => setIndice((i) => i - 1)}>Voltar</button> : (voltar ?? <span />)}
        <div className="button-row">
          {onPausar && <button className="btn btn-secondary" type="button" disabled={enviando} onClick={() => void pausar()}>Pausar e sair</button>}
          <button className="btn btn-primary" type="submit" disabled={enviando || !escolhas[questao.id]}>{enviando ? 'Enviando…' : ultima ? rotuloFinal : 'Salvar e continuar'} <span aria-hidden="true">→</span></button>
        </div>
      </div>
    </form>
    <aside className="info-card">{lateral}</aside>
  </div>
}
