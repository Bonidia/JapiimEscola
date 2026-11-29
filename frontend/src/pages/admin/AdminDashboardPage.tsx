import { Link } from 'react-router'
import { api } from '../../lib/api'
import { useLoad } from '../../lib/useLoad'
import type { Formacao, MicromoduloLista } from '../../lib/types'
import { Carregando, Erro } from '../../components/Feedback'
import AdminShell from './AdminShell'

const ROTULO_STATUS: Record<string, string> = {
  RASCUNHO: 'Rascunho',
  EM_REVISAO: 'Em revisão',
  PUBLICADO: 'Publicado',
}

// Painel admin (TL11).
function AdminDashboardPage() {
  const { data, error, loading, reload } = useLoad(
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
      {Boolean(error) && (
        <>
          <Erro erro={error} />
          <button className="btn btn-secondary" type="button" onClick={reload} style={{ marginTop: '1rem' }}>
            Tentar novamente
          </button>
        </>
      )}
      {data && (
        <>
          <div className="stats-grid admin-stats" aria-label="Resumo do catálogo">
            <article className="stat-card">
              <span className="stat-icon" aria-hidden="true">{data.micromodulos.length}</span>
              <div><strong>{data.micromodulos.length} Micromódulo(s)</strong><span>no catálogo</span></div>
            </article>
            <article className="stat-card">
              <span className="stat-icon" aria-hidden="true">{data.formacoes.length}</span>
              <div><strong>{data.formacoes.length} Formação(ões)</strong><span>cadastradas</span></div>
            </article>
            <article className="stat-card">
              <span className="stat-icon" aria-hidden="true">{data.micromodulos.reduce((s, m) => s + m.totalUnidades, 0)}</span>
              <div><strong>{data.micromodulos.reduce((s, m) => s + m.totalUnidades, 0)} Unidade(s)</strong><span>de conteúdo</span></div>
            </article>
          </div>

          <div className="admin-toolbar" style={{ marginTop: '2rem' }}>
            <div><h2>Conteúdos</h2><p>Micromódulos e onde estão sendo usados.</p></div>
          </div>
          <div className="table-card table-scroll">
            <table aria-label="Catálogo de micromódulos">
              <thead>
                <tr>
                  <th scope="col">Micromódulo</th>
                  <th scope="col">Estado</th>
                  <th scope="col">Duração</th>
                  <th scope="col">Unidades</th>
                  <th scope="col">Formações</th>
                  <th scope="col">Ação</th>
                </tr>
              </thead>
              <tbody>
                {data.micromodulos.map((m) => (
                  <tr key={m.id}>
                    <td><strong>{m.titulo}</strong></td>
                    <td>{m.status ? (ROTULO_STATUS[m.status] ?? m.status) : '—'}</td>
                    <td>{m.duracaoEstimadaMinutos ? `${m.duracaoEstimadaMinutos} min` : '—'}</td>
                    <td>{m.totalUnidades}</td>
                    <td>{m.totalFormacoes}</td>
                    <td>
                      <Link
                        className="text-link"
                        to={`/admin/modulo/${m.id}`}
                        aria-label={`Editar micromódulo ${m.titulo}`}
                      >
                        Editar
                      </Link>
                    </td>
                  </tr>
                ))}
                {data.micromodulos.length === 0 && (
                  <tr>
                    <td colSpan={6}>Nenhum micromódulo cadastrado ainda.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      )}
    </AdminShell>
  )
}

export default AdminDashboardPage