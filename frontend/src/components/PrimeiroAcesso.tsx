import { useEffect, useRef, useState } from 'react'
import { api } from '../lib/api'

type Me = { participante: { orientacaoPrimeiroAcessoConcluida: boolean } | null }

export default function PrimeiroAcesso() {
  const [aberto, setAberto] = useState(false)
  const [carregado, setCarregado] = useState(false)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')
  const dialogRef = useRef<HTMLElement>(null)
  const botaoAbrirRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    let ativo = true
    void api<Me>('/me')
      .then((r) => {
        if (ativo) {
          setAberto(!r.participante?.orientacaoPrimeiroAcessoConcluida)
          setCarregado(true)
        }
      })
      .catch(() => {
        if (ativo) setCarregado(true)
      })
    return () => {
      ativo = false
    }
  }, [])

  useEffect(() => {
    if (!aberto) return
    const anterior = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    dialogRef.current?.focus()

    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') fecharTemporariamente()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      document.body.style.overflow = anterior
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [aberto])

  function fecharTemporariamente() {
    setAberto(false)
    setTimeout(() => botaoAbrirRef.current?.focus(), 0)
  }

  async function concluir() {
    setErro('')
    setSalvando(true)
    try {
      await api('/me/orientacoes/concluir', { method: 'POST' })
      setAberto(false)
      setTimeout(() => botaoAbrirRef.current?.focus(), 0)
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível salvar a conclusão da ajuda.')
    } finally {
      setSalvando(false)
    }
  }

  if (!carregado) return null

  return (
    <>
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '1rem' }}>
        <button
          ref={botaoAbrirRef}
          className="btn btn-secondary btn-small"
          type="button"
          onClick={() => setAberto(true)}
        >
          Como funciona? Ver ajuda
        </button>
      </div>

      {aberto && (
        <div
          className="help-overlay"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) fecharTemporariamente()
          }}
        >
          <section
            ref={dialogRef}
            className="card help-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ajuda-titulo"
            aria-describedby="ajuda-descricao"
            tabIndex={-1}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem' }}>
              <span className="eyebrow">Bem-vindo(a) ao Japiim</span>
              <button
                type="button"
                className="text-link"
                onClick={fecharTemporariamente}
                aria-label="Fechar janela de ajuda"
              >
                Fechar ✕
              </button>
            </div>
            <h2 id="ajuda-titulo">Como funciona sua formação?</h2>
            <p id="ajuda-descricao" className="prototype-note">
              Siga as 4 etapas abaixo para aproveitar sua trilha de aprendizagem:
            </p>
            <ol className="help-steps">
              <li>
                <strong>1. Micromódulos</strong>
                <p>Cada micromódulo reúne unidades de conteúdo, como textos, imagens, slides e vídeos.</p>
              </li>
              <li>
                <strong>2. Progresso</strong>
                <p>Ao concluir as unidades e responder as atividades obrigatórias, seu progresso é atualizado. Você pode retomar de onde parou.</p>
              </li>
              <li>
                <strong>3. Diagnóstico e avaliação</strong>
                <p>O diagnóstico registra seu ponto de partida. Ao terminar o conteúdo, você poderá fazer a avaliação final e consultar seu resultado.</p>
              </li>
              <li>
                <strong>4. Certificados</strong>
                <p>Os certificados disponíveis aparecem na área “Certificados” e podem ser impressos ou validados pelo código/QR Code.</p>
              </li>
            </ol>
            {erro && (
              <p className="form-error" role="alert">
                {erro}
              </p>
            )}
            <div className="button-row">
              <button className="btn btn-primary" type="button" disabled={salvando} onClick={() => void concluir()}>
                {salvando ? 'Salvando…' : 'Entendi, começar'}
              </button>
              <button className="btn btn-secondary" type="button" disabled={salvando} onClick={fecharTemporariamente}>
                Fechar por enquanto
              </button>
            </div>
          </section>
        </div>
      )}
    </>
  )
}