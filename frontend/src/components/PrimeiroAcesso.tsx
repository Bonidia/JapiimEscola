import { useEffect, useState } from 'react'
import { api } from '../lib/api'

type Me = { participante: { orientacaoPrimeiroAcessoConcluida: boolean } | null }
export default function PrimeiroAcesso() {
  const [aberto, setAberto] = useState(false)
  const [carregado, setCarregado] = useState(false)
  const [erro, setErro] = useState('')
  useEffect(() => {
    let ativo = true
    void api<Me>('/me').then((r) => { if (ativo) { setAberto(!r.participante?.orientacaoPrimeiroAcessoConcluida); setCarregado(true) } }).catch(() => { if (ativo) setCarregado(true) })
    return () => { ativo = false }
  }, [])
  async function concluir() {
    setErro('')
    try { await api('/me/orientacoes/concluir', { method: 'POST' }); setAberto(false) }
    catch (e) { setErro(e instanceof Error ? e.message : 'Não foi possível salvar a conclusão da ajuda.') }
  }
  if (!carregado) return null
  return <>
    <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '1rem' }}><button className="btn btn-secondary btn-small" type="button" onClick={() => setAberto(true)}>Como funciona? Ver ajuda</button></div>
    {aberto && <div className="help-overlay" role="presentation"><section className="card help-dialog" role="dialog" aria-modal="true" aria-labelledby="ajuda-titulo">
      <span className="eyebrow">Bem-vindo(a) ao Japiim</span><h2 id="ajuda-titulo">Como funciona sua formação?</h2>
      <ol className="help-steps"><li><strong>Micromódulos</strong><p>Cada micromódulo reúne unidades de conteúdo, como textos, imagens, slides e vídeos.</p></li><li><strong>Progresso</strong><p>Ao concluir as unidades e responder as atividades obrigatórias, seu progresso é atualizado. Você pode retomar de onde parou.</p></li><li><strong>Diagnóstico e avaliação</strong><p>O diagnóstico registra seu ponto de partida. Ao terminar o conteúdo, você poderá fazer a avaliação final e consultar seu resultado.</p></li><li><strong>Certificados</strong><p>Os certificados disponíveis aparecem na área “Certificados” e podem ser impressos ou validados pelo código/QR Code.</p></li></ol>
      {erro && <p className="form-error" role="alert">{erro}</p>}<div className="button-row"><button className="btn btn-primary" type="button" onClick={() => void concluir()}>Entendi, começar</button><button className="btn btn-secondary" type="button" onClick={() => setAberto(false)}>Fechar por enquanto</button></div>
    </section></div>}
  </>
}
