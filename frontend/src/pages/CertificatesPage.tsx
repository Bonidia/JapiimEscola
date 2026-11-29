import { Link, useSearchParams } from 'react-router'
import { api } from '../lib/api'
import { useLoad } from '../lib/useLoad'
import { useAuth } from '../context/useAuth'
import { useToast } from '../context/toast-context'
import type { CertificadoDetalhe, CertificadoLinha } from '../lib/types'
import { Carregando, Erro } from '../components/Feedback'
import SeloInstitucional from '../components/SeloInstitucional'
import { formatarCargaHoraria, formatarCpf } from '../lib/certificado'

const TIPO = { APROVACAO: 'concluiu com aprovação o micromódulo', PARTICIPACAO: 'participou do micromódulo' }

// Meus certificados (TL09). ?micromodulo=ID escolhe qual mostrar.
function CertificatesPage() {
  const { usuario } = useAuth()
  const toast = useToast()
  const [params, setParams] = useSearchParams()
  const lista = useLoad(() => api<CertificadoLinha[]>('/me/certificados'), [])

  const escolhido =
    lista.data?.find((c) => c.micromodulo.id === params.get('micromodulo')) ?? lista.data?.[0]

  // O detalhe (QR code e link de validação) vem de outra rota.
  const detalhe = useLoad(
    () =>
      escolhido
        ? api<CertificadoDetalhe>(`/micromodulos/${escolhido.micromodulo.id}/certificado`)
        : Promise.resolve(null),
    [escolhido?.micromodulo.id],
  )

  // RF19 — nome, CPF, carga horária e data de conclusão vêm do detalhe.
  const dados = detalhe.data
  const cargaHoraria = formatarCargaHoraria(dados?.micromodulo.cargaHorariaMinutos ?? null)

  async function copiarCodigo(codigo: string) {
    try {
      await navigator.clipboard.writeText(codigo)
      toast('Código de validação copiado!')
    } catch {
      toast('Não foi possível copiar automaticamente. Selecione o código manualmente.')
    }
  }

  if (lista.loading) return <Carregando />
  if (lista.error || !lista.data) {
    return (
      <section className="page-shell">
        <Erro erro={lista.error} />
        <button className="btn btn-secondary" type="button" onClick={lista.reload} style={{ marginTop: '1rem' }}>
          Tentar novamente
        </button>
      </section>
    )
  }

  return (
    <section className="page-shell wide">
      <div className="page-heading">
        <div>
          <span className="eyebrow">Sua formação</span>
          <h1 style={{ fontSize: 'clamp(2.2rem,5vw,3.8rem)' }}>Meus certificados</h1>
          <p>Consulte documentos emitidos e compartilhe o código para validação pública.</p>
        </div>
        <Link className="btn btn-secondary" to="/painel">Voltar ao painel</Link>
      </div>

      {lista.data.length === 0 || !escolhido ? (
        <div className="card question-card">
          <h2>Nenhum certificado emitido ainda</h2>
          <p>Conclua um micromódulo e a avaliação final para emitir o seu.</p>
          <Link className="btn btn-primary" to="/painel">Ir para a formação</Link>
        </div>
      ) : (
        <div className="certificate-layout">
          <article className="certificate-card">
            {Boolean(detalhe.error) && <Erro erro={detalhe.error} />}
            <div className="certificate-preview">
              <span className="eyebrow">Japiim Educadores</span>
              <h2>Certificado de {escolhido.tipo === 'APROVACAO' ? 'conclusão' : 'participação'}</h2>
              <p>Certificamos que</p>
              <p className="certificate-name">{dados?.participante?.nomeCompleto ?? usuario?.nomeCompleto}</p>
              {dados?.participante && <p>CPF {formatarCpf(dados.participante.cpf)}</p>}
              <p>{TIPO[escolhido.tipo]}</p>
              <h3>{escolhido.micromodulo.titulo}</h3>
              {cargaHoraria && <p>Carga horária: {cargaHoraria}.</p>}
              <p>
                Concluído em{' '}
                {new Date(escolhido.dataEmissao).toLocaleDateString('pt-BR')}.
              </p>
              <div className="certificate-footer">
                <SeloInstitucional />
                <div>
                  {dados?.qrCode && (
                    <img
                      className="qr-image"
                      src={dados.qrCode}
                      alt={`QR code de validação do certificado ${escolhido.codigoValidacao}`}
                    />
                  )}
                  <span className="certificate-code">{escolhido.codigoValidacao}</span>
                </div>
              </div>
            </div>
            <div className="button-row" style={{ marginTop: '1rem' }}>
              {/* Não há PDF no back: imprimir / "Salvar como PDF" do navegador */}
              <button className="btn btn-primary" type="button" onClick={() => window.print()}>
                Baixar / imprimir certificado
              </button>
              <button
                className="btn btn-secondary"
                type="button"
                onClick={() => void copiarCodigo(escolhido.codigoValidacao)}
              >
                Copiar código
              </button>
              <Link className="btn btn-secondary" to={`/certificados/validar/${escolhido.codigoValidacao}`}>
                Consultar código
              </Link>
            </div>
          </article>

          <aside className="certificate-list" aria-label="Lista de certificados emitidos">
            {lista.data.map((c) => {
              const ativo = c.codigoValidacao === escolhido.codigoValidacao
              return (
                <article
                  key={c.codigoValidacao}
                  className={`certificate-list-item ${ativo ? 'active' : ''}`}
                >
                  <span className="status">{c.tipo === 'APROVACAO' ? 'Aprovação' : 'Participação'}</span>
                  <h3 style={{ marginTop: '.8rem' }}>{c.micromodulo.titulo}</h3>
                  <span className="route-label">{c.codigoValidacao}</span>
                  <button
                    className="text-link"
                    type="button"
                    aria-pressed={ativo}
                    onClick={() => setParams({ micromodulo: c.micromodulo.id })}
                  >
                    {ativo ? 'Exibindo certificado' : 'Ver certificado'}
                  </button>
                </article>
              )
            })}
          </aside>
        </div>
      )}
    </section>
  )
}

export default CertificatesPage