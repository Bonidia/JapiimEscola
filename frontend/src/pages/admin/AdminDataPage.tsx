import { useState, type FormEvent } from 'react'
import { api, baixarArquivo } from '../../lib/api'
import { useLoad } from '../../lib/useLoad'
import { useToast } from '../../context/toast-context'
import type { MicromoduloLista } from '../../lib/types'
import { Erro } from '../../components/Feedback'
import AdminShell from './AdminShell'

const CONJUNTOS = [
  ['resultados', 'Resultados (um por participante e micromódulo)'],
  ['tentativas', 'Tentativas (diagnóstico e avaliação final)'],
  ['respostas', 'Respostas (uma por questão respondida)'],
]

// Exportação de dados anonimizados (TL13). O back gera o arquivo; aqui só pedimos e baixamos.
function AdminDataPage() {
  const toast = useToast()
  const modulos = useLoad(() => api<MicromoduloLista[]>('/micromodulos'), [])
  const [conjunto, setConjunto] = useState('resultados')
  const [formato, setFormato] = useState('csv')
  const [micromoduloId, setMicromoduloId] = useState('')
  const [de, setDe] = useState('')
  const [ate, setAte] = useState('')
  const [exportando, setExportando] = useState(false)
  const [erro, setErro] = useState<unknown>(null)

  async function exportar(e: FormEvent) {
    e.preventDefault()
    if (exportando) return

    setErro(null)
    setExportando(true)
    const q = new URLSearchParams({ formato })
    if (micromoduloId) q.set('micromoduloId', micromoduloId)
    // O período não vale para "resultados" (conjunto consolidado).
    if (de && conjunto !== 'resultados') q.set('de', de)
    if (ate && conjunto !== 'resultados') q.set('ate', ate)
    try {
      await baixarArquivo(`/admin/exportacoes/${conjunto}?${q}`, `japiim-${conjunto}.${formato}`)
      toast('Arquivo gerado com sucesso.')
    } catch (err) {
      setErro(err)
    } finally {
      setExportando(false)
    }
  }

  return (
    <AdminShell>
      <div className="admin-toolbar">
        <div>
          <span className="eyebrow">Pesquisa e acompanhamento</span>
          <h1 style={{ fontSize: 'clamp(2rem,5vw,3.3rem)' }}>Dados anonimizados</h1>
          <p>Defina o recorte antes de gerar o arquivo para análise.</p>
        </div>
      </div>
      <form className="card editor-card" onSubmit={exportar} aria-busy={exportando}>
        <h2 style={{ fontSize: '1.6rem' }}>Filtros da exportação</h2>
        <div className="form-grid">
          <div className="field full">
            <label htmlFor="e-conjunto">Conjunto de dados</label>
            <select id="e-conjunto" value={conjunto} disabled={exportando} onChange={(e) => setConjunto(e.target.value)}>
              {CONJUNTOS.map(([v, r]) => <option key={v} value={v}>{r}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor="e-modulo">Micromódulo</label>
            <select id="e-modulo" value={micromoduloId} disabled={exportando} onChange={(e) => setMicromoduloId(e.target.value)}>
              <option value="">Todos</option>
              {modulos.data?.map((m) => <option key={m.id} value={m.id}>{m.titulo}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor="e-formato">Formato</label>
            <select id="e-formato" value={formato} disabled={exportando} onChange={(e) => setFormato(e.target.value)}>
              <option value="csv">CSV</option>
              <option value="json">JSON</option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="e-de">Data inicial</label>
            <input id="e-de" type="date" value={de} onChange={(e) => setDe(e.target.value)} disabled={exportando || conjunto === 'resultados'} />
          </div>
          <div className="field">
            <label htmlFor="e-ate">Data final</label>
            <input id="e-ate" type="date" value={ate} onChange={(e) => setAte(e.target.value)} disabled={exportando || conjunto === 'resultados'} />
          </div>
        </div>
        <div className="info-card" style={{ marginTop: '1.2rem' }}>
          <strong>Sem dados pessoais diretos</strong>
          <p>Nome, e-mail e CPF não entram nos arquivos (o back usa um pseudônimo por participante).</p>
        </div>
        <Erro erro={erro} />
        <button className="btn btn-primary" style={{ marginTop: '1.2rem' }} type="submit" disabled={exportando}>
          {exportando ? 'Gerando arquivo…' : 'Exportar'}
        </button>
      </form>
    </AdminShell>
  )
}

export default AdminDataPage