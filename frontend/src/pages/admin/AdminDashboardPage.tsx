import { Link } from 'react-router'
import { api } from '../../lib/api'
import { useLoad } from '../../lib/useLoad'
import type { Formacao, MicromoduloLista } from '../../lib/types'
import { Carregando, Erro } from '../../components/Feedback'
import AdminShell from './AdminShell'

// Painel admin (TL11). O back não tem rota de estatísticas de participantes,
// então aqui só entram os números do catálogo.
function AdminDashboardPage() {
  const { data, error, loading } = useLoad(
    async () => {
      const [micromodulos, formacoes] = await Promise.all([
        api<MicromoduloLista[]>('/micromodulos'),
        api<Formacao[]>('/formacoes'),
      ])
      return { micromodulos, formacoes }
    },
    [],
  )

  return (
    <AdminShell>
      <div className="admin-toolbar">
        <div>
          <span className="eyebrow">Gestão do sistema</span>
          <h1 style={{ fontSize: 'clamp(2rem,5vw,3.3rem)' }}>Visão geral</h1>
        </div>
        <div style={{ display: 'flex', gap: '.75rem', flexWrap: 'wrap' }}>
          <Link className="btn btn-secondary" to="/admin/formacoes">Gerenciar formações</Link>
          <Link className="btn btn-primary" to="/admin/modulo">Novo micromódulo</Link>
        </div>
      </div>

      {loading && <Carregando />}
      <Erro erro={error} />
      {data && (
        <>
          <div className="stats-grid admin-stats">
            <article className="stat-card">
              <span className="stat-icon">{data.micromodulos.length}</span>
              <div><strong>Micromódulos</strong><span>no catálogo</span></div>
            </article>
            <article className="stat-card">
              <span className="stat-icon">{data.formacoes.length}</span>
              <div><strong>Formações</strong><span>cadastradas</span></div>
            </article>
            <article className="stat-card">
              <span className="stat-icon">{data.micromodulos.reduce((s, m) => s + m.totalUnidades, 0)}</span>
              <div><strong>Unidades</strong><span>de conteúdo</span></div>
            </article>
          </div>

          <div className="admin-toolbar" style={{ marginTop: '2rem' }}>
            <div><h2>Conteúdos</h2><p>Micromódulos e onde estão sendo usados.</p></div>
          </div>
          <div className="table-card table-scroll">
            <table>
              <thead>
                <tr><th>Micromódulo</th><th>Duração</th><th>Unidades</th><th>Formações</th><th>Ação</th></tr>
              </thead>
              <tbody>
                {data.micromodulos.map((m) => (
                  <tr key={m.id}>
                    <td><strong>{m.titulo}</strong></td>
                    <td>{m.duracaoEstimadaMinutos ? `${m.duracaoEstimadaMinutos} min` : '—'}</td>
                    <td>{m.totalUnidades}</td>
                    <td>{m.totalFormacoes}</td>
                    <td><Link className="text-link" to={`/admin/modulo/${m.id}`}>Editar</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </AdminShell>
  )
}

export default AdminDashboardPage
