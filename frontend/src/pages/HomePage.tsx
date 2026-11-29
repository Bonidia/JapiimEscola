import { Link } from 'react-router'
import { useAuth } from '../context/useAuth'
import logo from '../assets/logo-home-transparente.png'

// Início público (TL01).
function HomePage() {
  const { usuario } = useAuth()

  return (
    <>
      <section className="hero">
        <div className="hero-inner">
          <div className="hero-copy">
            <span className="eyebrow">Formação gratuita para professores(as)</span>
            <h1>Aprenda a usar Inteligência Artificial com segurança e propósito.</h1>
            <p>
              Micromódulos de 10 a 15 minutos para explorar possibilidades, reconhecer limites e
              levar a IA para a educação de forma crítica, ética e responsável.
            </p>
            <div className="hero-actions">
              {usuario ? (
                <Link className="btn btn-primary" to="/painel">
                  Continuar minha formação <span aria-hidden="true">→</span>
                </Link>
              ) : (
                <>
                  <Link className="btn btn-primary" to="/cadastro">
                    Começar minha formação <span aria-hidden="true">→</span>
                  </Link>
                  <Link className="btn btn-ghost" to="/entrar">
                    Já tenho cadastro
                  </Link>
                </>
              )}
            </div>
            <div className="chip-row" aria-label="Características da formação">
              <span className="chip">Gratuito</span>
              <span className="chip">Linguagem acessível</span>
              <span className="chip">IA ética e social</span>
            </div>
          </div>
          <div className="hero-card">
            <div className="official-logo">
              <img
                src={logo}
                alt="Logo oficial Japiim Educadores, com professora, lousa e pássaro japiim"
              />
            </div>
          </div>
        </div>
      </section>

      <section className="page-shell">
        <div className="section-intro">
          <span className="eyebrow">Como funciona</span>
          <h2>Um caminho curto, claro e conectado à prática docente</h2>
          <p>
            Você identifica seu ponto de partida, aprende em pequenas etapas e acompanha cada avanço
            em um só lugar.
          </p>
        </div>
        <div className="steps-grid">
          <article className="step-card">
            <span className="step-number">01</span>
            <h3>Descubra seu ponto de partida</h3>
            <p>Um diagnóstico inicial registra o que você já conhece sobre Inteligência Artificial.</p>
          </article>
          <article className="step-card">
            <span className="step-number">02</span>
            <h3>Aprenda em micromódulos</h3>
            <p>Conteúdos curtos, linguagem simples e exemplos que cabem na rotina.</p>
          </article>
          <article className="step-card">
            <span className="step-number">03</span>
            <h3>Pratique e reflita</h3>
            <p>Atividades rápidas ajudam a reconhecer boas práticas, riscos e possibilidades.</p>
          </article>
          <article className="step-card">
            <span className="step-number">04</span>
            <h3>Acompanhe sua formação</h3>
            <p>Progresso, resultados e certificados verificáveis ficam organizados no seu painel.</p>
          </article>
        </div>

        <div className="validation-strip">
          <div>
            <span className="eyebrow" style={{ color: '#9cf2f7' }}>
              Consulta pública
            </span>
            <h2>Recebeu um certificado Japiim Educadores?</h2>
            <p>Confira a autenticidade usando o identificador único impresso no documento.</p>
          </div>
          <Link className="btn btn-primary" to="/validar-certificado">
            Validar certificado
          </Link>
        </div>
      </section>
    </>
  )
}

export default HomePage