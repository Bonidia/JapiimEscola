import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { api } from '../../lib/api'
import { useToast } from '../../context/toast-context'
import type { Unidade } from '../../lib/types'

interface AlternativaQuestao {
  id?: string
  texto: string
  isCorreta: boolean
}

interface QuestaoAdmin {
  id: string
  enunciado: string
  unidadeConteudoId: string | null
  alternativas: AlternativaQuestao[]
  possuiRespostas: boolean
}

interface Props {
  micromoduloId: string
  unidades: Unidade[]
}

const NOVA_ALTERNATIVA = (): AlternativaQuestao => ({ texto: '', isCorreta: false })

export default function QuestaoEditor({ micromoduloId, unidades }: Props) {
  const toast = useToast()
  const [questoes, setQuestoes] = useState<QuestaoAdmin[]>([])
  const [carregando, setCarregando] = useState(true)
  const [erro, setErro] = useState('')
  const [enunciado, setEnunciado] = useState('')
  const [unidadeConteudoId, setUnidadeConteudoId] = useState('')
  const [alternativas, setAlternativas] = useState<AlternativaQuestao[]>([
    NOVA_ALTERNATIVA(), NOVA_ALTERNATIVA(),
  ])
  const [editandoId, setEditandoId] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)

  const carregarQuestoes = useCallback(async () => {
    setCarregando(true)
    setErro('')
    try {
      const resultado = await api<QuestaoAdmin[]>(`/micromodulos/${micromoduloId}/questoes`)
      setQuestoes(resultado)
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível carregar as questões.')
    } finally {
      setCarregando(false)
    }
  }, [micromoduloId])

  useEffect(() => {
    let ativo = true
    async function iniciar() {
      try {
        const resultado = await api<QuestaoAdmin[]>(`/micromodulos/${micromoduloId}/questoes`)
        if (ativo) {
          setQuestoes(resultado)
          setErro('')
        }
      } catch (e) {
        if (ativo) setErro(e instanceof Error ? e.message : 'Não foi possível carregar as questões.')
      } finally {
        if (ativo) setCarregando(false)
      }
    }
    void iniciar()
    return () => { ativo = false }
  }, [micromoduloId])

  function limparFormulario() {
    setEditandoId(null)
    setEnunciado('')
    setUnidadeConteudoId('')
    setAlternativas([NOVA_ALTERNATIVA(), NOVA_ALTERNATIVA()])
  }

  function editarQuestao(questao: QuestaoAdmin) {
    setEditandoId(questao.id)
    setEnunciado(questao.enunciado)
    setUnidadeConteudoId(questao.unidadeConteudoId ?? '')
    setAlternativas(questao.alternativas.map((a) => ({ texto: a.texto, isCorreta: a.isCorreta })))
  }

  function alterarAlternativa(index: number, texto: string) {
    setAlternativas((atuais) => atuais.map((a, i) => i === index ? { ...a, texto } : a))
  }

  function marcarCorreta(index: number) {
    setAlternativas((atuais) => atuais.map((a, i) => ({ ...a, isCorreta: i === index })))
  }

  function adicionarAlternativa() {
    if (alternativas.length < 6) setAlternativas((atuais) => [...atuais, NOVA_ALTERNATIVA()])
  }

  function removerAlternativa(index: number) {
    if (alternativas.length <= 2) return
    setAlternativas((atuais) => {
      const novas = atuais.filter((_, i) => i !== index)
      if (!novas.some((a) => a.isCorreta)) novas[0].isCorreta = true
      return novas
    })
  }

  async function salvar(e: FormEvent) {
    e.preventDefault()
    setErro('')
    const textos = alternativas.map((a) => a.texto.trim())
    if (textos.some((t) => !t)) {
      setErro('Preencha todas as alternativas.')
      return
    }
    if (new Set(textos.map((t) => t.toLocaleLowerCase('pt-BR'))).size !== textos.length) {
      setErro('As alternativas não podem se repetir.')
      return
    }
    if (alternativas.filter((a) => a.isCorreta).length !== 1) {
      setErro('Marque exatamente uma alternativa correta.')
      return
    }

    const body = {
      enunciado: enunciado.trim(),
      unidadeConteudoId: unidadeConteudoId || null,
      alternativas: alternativas.map((a) => ({ texto: a.texto.trim(), isCorreta: a.isCorreta })),
    }

    setSalvando(true)
    try {
      if (editandoId) {
        await api(`/micromodulos/${micromoduloId}/questoes/${editandoId}`, { method: 'PUT', body })
        toast('Questão atualizada.')
      } else {
        await api(`/micromodulos/${micromoduloId}/questoes`, { method: 'POST', body })
        toast('Questão cadastrada.')
      }
      limparFormulario()
      await carregarQuestoes()
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível salvar a questão.')
    } finally {
      setSalvando(false)
    }
  }

  async function excluir(questao: QuestaoAdmin) {
    if (!window.confirm('Deseja realmente excluir esta questão?')) return
    setErro('')
    try {
      await api(`/micromodulos/${micromoduloId}/questoes/${questao.id}`, { method: 'DELETE' })
      toast('Questão excluída.')
      if (editandoId === questao.id) limparFormulario()
      await carregarQuestoes()
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível excluir a questão.')
    }
  }

  return (
    <section className="card editor-card" style={{ marginTop: '1.5rem' }}>
      <div className="admin-toolbar">
        <div>
          <span className="eyebrow">Diagnóstico e avaliação final</span>
          <h2 style={{ fontSize: '1.7rem' }}>Banco de questões</h2>
          <p className="prototype-note">
            As mesmas questões são utilizadas no diagnóstico e na avaliação final deste micromódulo.
          </p>
        </div>
      </div>

      {erro && <p role="alert" className="form-error">{erro}</p>}
      {carregando ? <p>Carregando questões...</p> : (
        questoes.length === 0
          ? <p className="prototype-note">Nenhuma questão cadastrada ainda.</p>
          : <ol className="editor-list">
              {questoes.map((q, index) => (
                <li key={q.id} style={{ display: 'block', marginBottom: '1rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap' }}>
                    <strong>{index + 1}. {q.enunciado}</strong>
                    <span>
                      {q.possuiRespostas && <small>Já respondida: edição bloqueada</small>}{' '}
                      <button className="text-link" type="button" disabled={q.possuiRespostas} onClick={() => editarQuestao(q)}>Editar</button>{' '}
                      <button className="text-link" type="button" disabled={q.possuiRespostas} onClick={() => excluir(q)}>Excluir</button>
                    </span>
                  </div>
                  <ul>
                    {q.alternativas.map((a, i) => (
                      <li key={a.id ?? i}>
                        {a.texto} {a.isCorreta && <strong>(correta)</strong>}
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ol>
      )}

      <form onSubmit={salvar} style={{ marginTop: '1.5rem' }}>
        <h3>{editandoId ? 'Editar questão' : 'Cadastrar questão'}</h3>
        <div className="field">
          <label htmlFor="questao-enunciado">Enunciado</label>
          <textarea id="questao-enunciado" value={enunciado} onChange={(e) => setEnunciado(e.target.value)} required rows={3} />
        </div>

        <div className="field">
          <label htmlFor="questao-unidade">Unidade de conteúdo relacionada (opcional)</label>
          <select id="questao-unidade" value={unidadeConteudoId} onChange={(e) => setUnidadeConteudoId(e.target.value)}>
            <option value="">Nenhuma unidade específica</option>
            {unidades.map((u) => (
              <option key={u.id} value={u.id}>Unidade {u.ordem} — {u.tipoConteudo}</option>
            ))}
          </select>
        </div>

        <div style={{ display: 'grid', gap: '1rem' }}>
          {alternativas.map((a, index) => (
            <div className="field" key={index}>
              <label htmlFor={`alternativa-${index}`}>Alternativa {String.fromCharCode(65 + index)}</label>
              <div style={{ display: 'flex', alignItems: 'center', gap: '.65rem', flexWrap: 'wrap' }}>
                <input
                  id={`alternativa-${index}`}
                  value={a.texto}
                  onChange={(e) => alterarAlternativa(index, e.target.value)}
                  required
                  style={{ flex: '1 1 220px' }}
                />
                <label style={{ display: 'flex', alignItems: 'center', gap: '.35rem' }}>
                  <input type="radio" name="alternativa-correta" checked={a.isCorreta} onChange={() => marcarCorreta(index)} />
                  Correta
                </label>
                <button className="text-link" type="button" disabled={alternativas.length <= 2} onClick={() => removerAlternativa(index)}>
                  Remover
                </button>
              </div>
            </div>
          ))}
        </div>

        <div className="button-row" style={{ marginTop: '1rem' }}>
          <button className="btn btn-secondary" type="button" disabled={alternativas.length >= 6} onClick={adicionarAlternativa}>
            + Adicionar alternativa
          </button>
          <button className="btn btn-primary" type="submit" disabled={salvando}>
            {salvando ? 'Salvando...' : editandoId ? 'Salvar alterações' : 'Cadastrar questão'}
          </button>
          {editandoId && <button className="btn btn-secondary" type="button" onClick={limparFormulario}>Cancelar edição</button>}
        </div>
        <p className="prototype-note">Cada questão precisa ter de 2 a 6 alternativas e exatamente uma resposta correta.</p>
      </form>
    </section>
  )
}