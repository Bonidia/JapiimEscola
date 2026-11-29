import { useEffect, useRef, useState, type FormEvent } from 'react'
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
  return <ValidacaoConteudo key={codigoUrl ?? ''} codigoUrl={codigoUrl} />
}

function ValidacaoConteudo({ codigoUrl }: { codigoUrl?: string }) {
  const navigate = useNavigate()
  const [codigo, setCodigo] = useState(codigoUrl ?? '')
  const resultadoRef = useRef<HTMLElement>(null)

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

  useEffect(() => {
    if (resultado) {
      resultadoRef.current?.focus()
    }
  }, [resultado])

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const valor = codigo.trim().toUpperCase()
    if (!valor) return
    // Mantém a URL compartilhável.
    if (valor === codigoUrl) consulta.reload()
    else navigate(`/certificados/validar/${encodeURIComponent(valor)}`)
  }

  function limparConsulta() {
    setCodigo('')
    if (codigoUrl) {
      navigate('/validar-certificado')
    }
  }

  return (
    <section className="validate-shell">
      <div className="validate-hero">
        <span className="eyebrow" style={{ color: '#9cf2f7' }}>Consulta pública</span>
        <h1>Validar certificado</h1>
        <p>Digite o identificador impresso no certificado para conferir sua autenticidade.</p>
      </div>
      <form className="card form-card" style={{ width: '100%' }} onSubmit={handleSubmit} aria-busy={consulta.loading}>
        <label className="field-label" htmlFor="certificate-code">Código do certificado</label>
        <div className="validation-form">
          <input
            className="code-input"
            id="certificate-code"
            value={codigo}
            onChange={(e) => setCodigo(e.target.value.toUpperCase())}
            placeholder="JAP-XXXXXXXXXXXXXXXX"
            autoComplete="off"
            disabled={consulta.loading}
            required
          />
          <button className="btn btn-primary" type="submit" disabled={consulta.loading || !codigo.trim()}>
            {consulta.loading ? 'Consultando…' : 'Consultar'}
          </button>
          {(codigo || codigoUrl) && (
            <button
              className="btn btn-secondary"
              type="button"
              disabled={consulta.loading}
              onClick={limparConsulta}
            >
              Limpar
            </button>
          )}
        </div>
        <p className="form-note">Exemplo de formato: JAP-0123456789ABCDEF</p>
      </form>

      <Erro erro={erro} />
      {naoEncontrado && (
        <div className="alert" role="alert">
          Certificado não encontrado para o código <strong>{codigoUrl}</strong>. Verifique se todos os caracteres foram digitados corretamente.
        </div>
      )}
      {resultado && (
        <article ref={resultadoRef} className="validation-result" tabIndex={-1} aria-live="polite">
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
            <dt>Concluído em</dt><dd>{new Date(resultado.dataEmissao).toLocaleDateString('pt-BR')}</dd>
            <dt>Identificador</dt><dd>{resultado.codigoValidacao}</dd>
          </dl>
        </article>
      )}
    </section>
  )
}

export default ValidatePage