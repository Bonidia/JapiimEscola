import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { ApiError, api } from '../../lib/api'
import { useToast } from '../../context/toast-context'

type Alternativa = { texto: string; isCorreta: boolean; feedback: string }
type Pergunta = { id?: string; enunciado: string; ordem?: number; alternativas: Alternativa[] }
type Atividade = { id: string; enunciado: string; mensagemConclusao: string | null; obrigatoria: boolean; perguntas: Pergunta[]; possuiRespostas: boolean }
const novaPergunta = (): Pergunta => ({ enunciado: '', alternativas: [novaAlternativa(), novaAlternativa()] })
const novaAlternativa = (): Alternativa => ({ texto: '', isCorreta: false, feedback: '' })

export default function AtividadeEditor({ micromoduloId }: { micromoduloId: string }) {
  const toast = useToast()
  const [atividade, setAtividade] = useState<Atividade | null>(null)
  const [enunciado, setEnunciado] = useState('')
  const [mensagemConclusao, setMensagemConclusao] = useState('')
  const [perguntas, setPerguntas] = useState<Pergunta[]>([novaPergunta()])
  const [carregando, setCarregando] = useState(true)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')

  const carregar = useCallback(async () => {
    setCarregando(true); setErro('')
    try {
      const r = await api<Atividade>(`/micromodulos/${micromoduloId}/atividade`)
      setAtividade(r); setEnunciado(r.enunciado); setMensagemConclusao(r.mensagemConclusao ?? '')
      setPerguntas(r.perguntas.map((p) => ({ enunciado: p.enunciado, alternativas: p.alternativas.map((a) => ({ texto: a.texto, isCorreta: a.isCorreta, feedback: a.feedback })) })))
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) { setAtividade(null); setEnunciado(''); setMensagemConclusao(''); setPerguntas([novaPergunta()]) }
      else setErro(e instanceof Error ? e.message : 'Não foi possível carregar a atividade.')
    } finally { setCarregando(false) }
  }, [micromoduloId])

  useEffect(() => {
    let ativo = true
    async function iniciar() {
      try {
        const r = await api<Atividade>(`/micromodulos/${micromoduloId}/atividade`)
        if (ativo) {
          setAtividade(r)
          setEnunciado(r.enunciado)
          setMensagemConclusao(r.mensagemConclusao ?? '')
          setPerguntas(r.perguntas.map((p) => ({ enunciado: p.enunciado, alternativas: p.alternativas.map((a) => ({ texto: a.texto, isCorreta: a.isCorreta, feedback: a.feedback })) })))
          setErro('')
        }
      } catch (e) {
        if (!ativo) return
        if (e instanceof ApiError && e.status === 404) {
          setAtividade(null); setEnunciado(''); setMensagemConclusao(''); setPerguntas([novaPergunta()])
        } else {
          setErro(e instanceof Error ? e.message : 'Não foi possível carregar a atividade.')
        }
      } finally {
        if (ativo) setCarregando(false)
      }
    }
    void iniciar()
    return () => { ativo = false }
  }, [micromoduloId])

  function alterarPergunta(i: number, campo: 'enunciado', valor: string) { setPerguntas((at) => at.map((p, n) => n === i ? { ...p, [campo]: valor } : p)) }
  function alterarAlternativa(pi: number, ai: number, campo: keyof Alternativa, valor: string | boolean) {
    setPerguntas((at) => at.map((p, i) => i !== pi ? p : { ...p, alternativas: p.alternativas.map((a, j) => j === ai ? { ...a, [campo]: valor } : campo === 'isCorreta' ? { ...a, isCorreta: false } : a) }))
  }
  function adicionarAlternativa(pi: number) { setPerguntas((at) => at.map((p, i) => i === pi && p.alternativas.length < 6 ? { ...p, alternativas: [...p.alternativas, novaAlternativa()] } : p)) }
  function removerAlternativa(pi: number, ai: number) { setPerguntas((at) => at.map((p, i) => { if (i !== pi || p.alternativas.length <= 2) return p; const novas = p.alternativas.filter((_, j) => j !== ai); if (!novas.some((a) => a.isCorreta)) novas[0].isCorreta = true; return { ...p, alternativas: novas } })) }

  async function salvar(e: FormEvent) {
    e.preventDefault(); setErro('')
    if (perguntas.some((p) => !p.enunciado.trim() || p.alternativas.some((a) => !a.texto.trim() || !a.feedback.trim()) || p.alternativas.filter((a) => a.isCorreta).length !== 1)) { setErro('Cada pergunta precisa de enunciado, 2 a 6 alternativas preenchidas, feedback em todas e exatamente uma resposta correta.'); return }
    setSalvando(true)
    try {
      const r = await api<{ atividade: Atividade }>(`/micromodulos/${micromoduloId}/atividade`, { method: 'PUT', body: { enunciado: enunciado.trim(), mensagemConclusao: mensagemConclusao.trim() || null, perguntas: perguntas.map((p) => ({ enunciado: p.enunciado.trim(), alternativas: p.alternativas.map((a) => ({ ...a, texto: a.texto.trim(), feedback: a.feedback.trim() })) })) } })
      setAtividade(r.atividade); toast(atividade ? 'Atividade atualizada.' : 'Atividade cadastrada.'); await carregar()
    } catch (e) { setErro(e instanceof Error ? e.message : 'Não foi possível salvar a atividade.') }
    finally { setSalvando(false) }
  }
  async function excluir() {
    if (!window.confirm('Excluir a atividade e suas perguntas?')) return
    try { await api(`/micromodulos/${micromoduloId}/atividade`, { method: 'DELETE' }); setAtividade(null); setEnunciado(''); setMensagemConclusao(''); setPerguntas([novaPergunta()]); toast('Atividade excluída.') }
    catch (e) { setErro(e instanceof Error ? e.message : 'Não foi possível excluir a atividade.') }
  }
  const bloqueada = atividade?.possuiRespostas === true
  return <section className="card editor-card" style={{ marginTop: '1.5rem' }}>
    <span className="eyebrow">Aprendizagem e reflexão</span><h2>Atividade do micromódulo</h2>
    <p className="prototype-note">A atividade contém perguntas de escolha única. Cada alternativa precisa de um feedback que será mostrado imediatamente após a resposta.</p>
    {erro && <p className="form-error" role="alert">{erro}</p>}
    {carregando ? <p>Carregando atividade…</p> : <form onSubmit={salvar}>
      {bloqueada && <p className="form-error">Esta atividade já possui respostas. Por isso, a edição e a exclusão estão bloqueadas.</p>}
      <div className="field"><label htmlFor="atividade-enunciado">Enunciado geral</label><textarea id="atividade-enunciado" rows={4} maxLength={5000} value={enunciado} disabled={bloqueada} onChange={(e) => setEnunciado(e.target.value)} required /></div>
      <div className="field"><label htmlFor="atividade-fechamento">Mensagem após concluir</label><textarea id="atividade-fechamento" rows={2} maxLength={2000} value={mensagemConclusao} disabled={bloqueada} onChange={(e) => setMensagemConclusao(e.target.value)} /></div>
      {perguntas.map((p, pi) => <fieldset key={pi} className="card" style={{ margin: '1rem 0', padding: '1rem' }} disabled={bloqueada}>
        <legend><strong>Pergunta {pi + 1}</strong></legend>
        <div className="field"><label htmlFor={`atividade-p-${pi}`}>Enunciado da pergunta</label><textarea id={`atividade-p-${pi}`} rows={3} value={p.enunciado} onChange={(e) => alterarPergunta(pi, 'enunciado', e.target.value)} required /></div>
        {p.alternativas.map((a, ai) => <div key={ai} className="form-grid" style={{ marginTop: '.75rem' }}>
          <div className="field"><label htmlFor={`atividade-a-${pi}-${ai}`}>Alternativa {ai + 1}</label><input id={`atividade-a-${pi}-${ai}`} value={a.texto} onChange={(e) => alterarAlternativa(pi, ai, 'texto', e.target.value)} required /></div>
          <div className="field"><label htmlFor={`atividade-f-${pi}-${ai}`}>Feedback desta alternativa</label><textarea id={`atividade-f-${pi}-${ai}`} rows={2} value={a.feedback} onChange={(e) => alterarAlternativa(pi, ai, 'feedback', e.target.value)} required /></div>
          <div className="field"><label><input type="radio" name={`correta-${pi}`} checked={a.isCorreta} onChange={() => alterarAlternativa(pi, ai, 'isCorreta', true)} /> Resposta correta</label><button className="text-link" type="button" disabled={p.alternativas.length <= 2} onClick={() => removerAlternativa(pi, ai)}>Remover alternativa</button></div>
        </div>)}
        <button className="btn btn-secondary btn-small" type="button" disabled={p.alternativas.length >= 6} onClick={() => adicionarAlternativa(pi)}>+ Alternativa</button>
        {perguntas.length > 1 && <button className="text-link" type="button" onClick={() => setPerguntas((at) => at.filter((_, i) => i !== pi))}>Remover pergunta</button>}
      </fieldset>)}
      <div className="button-row"><button className="btn btn-secondary" type="button" disabled={bloqueada || perguntas.length >= 10} onClick={() => setPerguntas((at) => [...at, novaPergunta()])}>+ Adicionar pergunta</button>
        {!bloqueada && <button className="btn btn-primary" type="submit" disabled={salvando}>{salvando ? 'Salvando…' : atividade ? 'Salvar atividade' : 'Cadastrar atividade'}</button>}
        {atividade && !bloqueada && <button className="btn btn-danger" type="button" onClick={() => void excluir()}>Excluir atividade</button>}
      </div>
    </form>}
  </section>
}