import logo from '../assets/logo-page-2.png'

// RF19 — selo institucional fixo, parte do modelo visual de todo certificado.
function SeloInstitucional() {
  return (
    <div className="seal" role="img" aria-label="Selo institucional Japiim Educadores">
      <img src={logo} alt="" />
      <span className="seal-title">Japiim Educadores</span>
      <span className="seal-subtitle">Selo institucional</span>
    </div>
  )
}

export default SeloInstitucional
