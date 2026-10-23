import logo from '../assets/logo-page-1.png'

// Coluna lateral das telas de login/cadastro.
export default function AuthAside() {
  return (
    <aside className="auth-aside">
      <div>
        <span className="eyebrow" style={{ color: '#9cf2f7' }}>
          Japiim Educadores
        </span>
        <h2>Formação acessível para uma IA mais humana na educação.</h2>
        <img className="auth-logo" src={logo} alt="" />
      </div>
      <ul className="auth-benefits">
        <li>Micromódulos curtos e objetivos</li>
        <li>Progresso salvo para continuar depois</li>
        <li>Certificados com código de validação</li>
      </ul>
    </aside>
  )
}
