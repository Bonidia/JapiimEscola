import { Link } from 'react-router'
import { api } from '../lib/api'
import { useLoad } from '../lib/useLoad'
import { useAuth } from '../context/useAuth'
import type { CertificadoLinha, Formacao, ProgressoResumo } from '../lib/types'
import { Carregando, Erro, ProgressBar } from '../components/Feedback'
import PrimeiroAcesso from '../components/PrimeiroAcesso'

// Painel (TL05): formações -> micromódulos, com o progresso de cada um.
async function carregarPainel() {
  const lista = await api<Formacao[]>('/formacoes')
  // A lista não traz os micromódulos; busca o detalhe de cada formação.
  const [formacoes, progresso, certificados] = await Promise.all([
    Promise.all(lista.map((f) => api<Formacao>(`/formacoes/${f.id}`))),
    api<ProgressoResumo[]>('/me/progresso'),
    api<CertificadoLinha[]>('/me/certificados'),
  ])
  return { formacoes, progresso, certificados }
}

function DashboardPage() {
  const { usuario } = useAuth()
  const { data, error, loading, reload } = useLoad(carregarPainel, [])

  if (loading) return <Carregando />
  if (error || !data) {
    return (
      <section className="page-shell">
        <Erro erro={error} />
        <button className="btn btn-secondary" type="button" onClick={reload} style={{ marginTop: '1rem' }}>
          Tentar novamente
        </button>
      </section>
    )
  }

  const { formacoes, progresso, certificados } = data
  const progressoDe = (id: string) => progresso.find((p) => p.micromodulo.id === id)
  const modulos = formacoes.flatMap((f) => f.micromodulos ?? [])

  // "Retomar": primeiro módulo que não foi concluído (prefere o que já foi iniciado).
  const atual =
    modulos.find((m) => {
      const p = progressoDe(m.id)
      return p && !p.concluido
    }) ?? modulos.find((m) => !progressoDe(m.id)?.concluido)

  const iniciados = modulos.filter((m) => progressoDe(m.id)).length
  const concluidos = modulos.filter((m) => progressoDe(m.id)?.concluido).length
  const geral = modulos.length ? Math.round((concluidos / modulos.length) * 100) : 0
  const todosConcluidos = modulos.length > 0 && concluidos === modulos.length

  return (
    <section className="page-shell wide">
      <PrimeiroAcesso />
      <div className="dashboard-hero">
        <article className="card welcome-card">
          <span className="eyebrow" style={{ color: '#9cf2f7' }}>
            Sua formação
          </span>
          <h1>
            <span className="welcome-greeting">Olá, {usuario?.nomeCompleto.split(' ')[0]}!</span>{' '}
            <span className="welcome-prompt">
              {todosConcluidos ? 'Parabéns pela conclusão!' : 'Vamos continuar?'}
            </span>
          </h1>
          <p>
            {todosConcluidos
              ? `Você concluiu todos os ${concluidos} micromódulos disponíveis.`
              : concluidos > 0
                ? `Você já concluiu ${concluidos} de ${modulos.length} micromódulo(s).`
                : 'Escolha um micromódulo para começar.'}
          </p>
          {atual ? (
            <div className="button-row">
              <Link className="btn btn-primary" to={`/modulo/${atual.id}`}>
                {progressoDe(atual.id) ? 'Retomar de onde parei' : 'Começar'}{' '}
                <span aria-hidden="true">→</span>
              </Link>
            </div>
          ) : (
            todosConcluidos && (
              <div className="button-row">
                <Link className="btn btn-primary" to="/certificados">
                  Ver meus certificados <span aria-hidden="true">→</span>
                </Link>
              </div>
            )
          )}
        </article>
        {atual && (
          <article className="card continue-card">
            <span className={`status ${progressoDe(atual.id) ? 'in-progress' : 'locked'}`}>
              {progressoDe(atual.id) ? 'Em andamento' : 'Próximo'}
            </span>
            <h2 style={{ fontSize: '1.65rem', marginTop: '1rem' }}>{atual.titulo}</h2>
            <ProgressBar
              valor={progressoDe(atual.id)?.percentualProgresso ?? 0}
              rotulo={`Progresso em ${atual.titulo}`}
            />
            <Link className="btn btn-dark" to={`/modulo/${atual.id}`}>
              Continuar micromódulo
            </Link>
          </article>
        )}
      </div>

      <div className="stats-grid" aria-label="Resumo do seu progresso">
        <article className="stat-card">
          <span className="stat-icon" aria-hidden="true">{iniciados}</span>
          <div>
            <strong>
              {iniciados} de {modulos.length}
            </strong>
            <span>módulos iniciados</span>
          </div>
        </article>
        <article className="stat-card">
          <span className="stat-icon" aria-hidden="true">{geral}%</span>
          <div>
            <strong>Progresso geral ({geral}%)</strong>
            <span>na formação</span>
          </div>
        </article>
        <article className="stat-card">
          <span className="stat-icon" aria-hidden="true">{certificados.length}</span>
          <div>
            <strong>{certificados.length} Certificado(s)</strong>
            <span>emitido(s)</span>
          </div>
        </article>
      </div>

      {formacoes.map((formacao) => (
        <div key={formacao.id}>
          <div className="page-heading">
            <div>
              <span className="eyebrow">Formação</span>
              <h2>{formacao.titulo}</h2>
              {formacao.descricao && <p>{formacao.descricao}</p>}
            </div>
            <Link className="text-link" to="/certificados">
              Ver meus certificados
            </Link>
          </div>
          <div className="module-grid">
            {(formacao.micromodulos ?? []).map((m) => {
              const p = progressoDe(m.id)
              const rotulo = p?.concluido ? 'Concluído' : p ? 'Em andamento' : 'Não iniciado'
              const classe = p?.concluido ? '' : p ? 'in-progress' : 'locked'
              return (
                <article className="module-card" key={m.id}>
                  <div className="module-card-top">
                    <span className={`status ${classe}`}>{rotulo}</span>
                    <span className="module-number">{String(m.ordem).padStart(2, '0')}</span>
                  </div>
                  <div className="module-card-body">
                    <h3>{m.titulo}</h3>
                    {p && <ProgressBar valor={p.percentualProgresso} rotulo={`Progresso: ${m.titulo}`} />}
                    {m.duracaoEstimadaMinutos && (
                      <span className="field-label">{m.duracaoEstimadaMinutos} minutos</span>
                    )}
                    <Link className={`btn ${p?.concluido ? 'btn-secondary' : 'btn-primary'}`} to={`/modulo/${m.id}`}>
                      {p?.concluido ? 'Rever conteúdo' : p ? 'Continuar' : 'Começar'}
                    </Link>
                  </div>
                </article>
              )
            })}
          </div>
        </div>
      ))}
      {formacoes.length === 0 && (
        <div className="card question-card">
          <h2>Nenhuma formação disponível ainda</h2>
          <p>Novos conteúdos serão publicados em breve pela equipe pedagógica.</p>
        </div>
      )}
    </section>
  )
}

export default DashboardPage