import { useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router'
import { api, ApiError } from '../lib/api'
import { useLoad } from '../lib/useLoad'
import type { ValidacaoCertificado } from '../lib/types'
import { Erro } from '../components/Feedback'
import { formatarCargaHoraria } from '../lib/certificado'

// Validação pública (TL10). Funciona sem login; também abre pelo QR code
// (/certificados/validar/:codigo).
function ValidatePage() {
  const { codigo: codigoUrl } = useParams()
  const navigate = useNavigate()
  const [codigo, setCodigo] = useState(codigoUrl ?? '')

  // Se a URL tem código (link/QR), consulta sozinho.
  const consulta = useLoad(
    () =>
      codigoUrl
        ? api<ValidacaoCertificado>(`/certificados/validar/${encodeURIComponent(codigoUrl)}`)
        : Promise.resolve(null),
    [codigoUrl],
  )
  const resultado = consulta.data
  // 404 = código inexistente (resposta diferente de erro de rede/servidor)
  const naoEncontrado = consulta.error instanceof ApiError && consulta.error.status === 404
  const erro = naoEncontrado ? null : consulta.error

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const valor = codigo.trim()
    // Mantém a URL compartilhável.
    if (valor === codigoUrl) consulta.reload()
    else navigate(`/certificados/validar/${encodeURIComponent(valor)}`)
  }

  return (
    <section className="validate-shell">
      <div className="validate-hero">
        <span className="eyebrow" style={{ color: '#9cf2f7' }}>Consulta pública</span>
        <h1>Validar certificado</h1>
        <p>Digite o identificador impresso no certificado para conferir sua autenticidade.</p>
      </div>
      <form className="card form-card" style={{ width: '100%' }} onSubmit={handleSubmit}>
        <label className="field-label" htmlFor="certificate-code">Código do certificado</label>
        <div className="validation-form">
          <input
            className="code-input"
            id="certificate-code"
            value={codigo}
            onChange={(e) => setCodigo(e.target.value)}
            placeholder="JAP-XXXXXXXXXXXXXXXX"
            required
          />
          <button className="btn btn-primary" type="submit">Consultar</button>
        </div>
        <p className="form-note">Exemplo de formato: JAP-0123456789ABCDEF</p>
      </form>

      <Erro erro={erro} />
      {naoEncontrado && (
        <div className="alert" role="alert">Certificado não encontrado. Verifique o código informado.</div>
      )}
      {resultado && (
        <article className="validation-result" tabIndex={-1}>
          <div className="validation-result-header">
            <span className="validation-check" aria-hidden="true">✓</span>
            <div>
              <strong>Certificado válido</strong>
              <br />
              <span>Registro localizado no Japiim Educadores.</span>
            </div>
          </div>
          <dl className="data-list">
            <dt>Participante</dt><dd>{resultado.nomeParticipante}</dd>
            <dt>Micromódulo</dt><dd>{resultado.micromodulo}</dd>
            <dt>Carga horária</dt><dd>{formatarCargaHoraria(resultado.cargaHorariaMinutos) ?? 'Não informada'}</dd>
            <dt>Tipo</dt><dd>{resultado.tipo === 'APROVACAO' ? 'Aprovação' : 'Participação'}</dd>
            <dt>Concluído em</dt><dd>{new Date(resultado.dataConclusao).toLocaleDateString('pt-BR')}</dd>
            <dt>Identificador</dt><dd>{resultado.codigoValidacao}</dd>
          </dl>
        </article>
      )}
    </section>
  )
}

export default ValidatePage
