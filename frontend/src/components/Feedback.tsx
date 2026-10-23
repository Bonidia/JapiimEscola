import { detalhesDeErro, mensagemDeErro } from '../lib/api'

export function Carregando({ texto = 'Carregando…' }: { texto?: string }) {
  return (
    <div className="loading" role="status">
      {texto}
    </div>
  )
}

// Caixa de erro. Mostra a mensagem do back e, se houver, os campos inválidos.
export function Erro({ erro }: { erro: unknown }) {
  if (!erro) return null
  const detalhes = detalhesDeErro(erro)
  return (
    <div className="alert" role="alert">
      {mensagemDeErro(erro)}
      {detalhes.length > 0 && (
        <ul>
          {detalhes.map((d, i) => (
            <li key={i}>{d}</li>
          ))}
        </ul>
      )}
    </div>
  )
}

export function ProgressBar({ valor, rotulo = 'Seu progresso' }: { valor: number; rotulo?: string }) {
  return (
    <>
      <div className="progress-header">
        <span>{rotulo}</span>
        <span>{Math.round(valor)}%</span>
      </div>
      <div className="progress-track" style={{ '--progress': `${valor}%` } as React.CSSProperties}>
        <span></span>
      </div>
    </>
  )
}
