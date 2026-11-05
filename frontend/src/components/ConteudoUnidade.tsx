import { useEffect, useState } from 'react'
import { classificarMidia } from '../lib/midia'
import type { Unidade } from '../lib/types'

export default function ConteudoUnidade({ unidade, onDisponibilidade }: {
  unidade: Unidade
  onDisponibilidade: (estado: { id: string; pronta: boolean }) => void
}) {
  const tipo = classificarMidia(unidade)
  const [estado, setEstado] = useState<'carregando' | 'pronta' | 'erro'>(
    tipo === 'imagem' || tipo === 'video' ? 'carregando' : 'pronta',
  )
  const [tentativa, setTentativa] = useState(0)
  useEffect(() => {
    onDisponibilidade({ id: unidade.id, pronta: tipo !== 'invalida' && estado === 'pronta' })
  }, [unidade.id, tipo, estado, onDisponibilidade])

  return (
    <>
      <h1 className="unit-title">Unidade {unidade.ordem} · {unidade.tipoConteudo.toLowerCase()}</h1>
      {tipo === 'invalida' ? (
        <p className="alert" role="alert">{unidade.tipoConteudo === 'TEXTO' ? 'Texto indisponível nesta unidade.' : 'Mídia ausente ou endereço inválido.'} Informe a equipe responsável pelo conteúdo.</p>
      ) : (
        <>
          {tipo === 'texto' && <p className="unit-text">{unidade.conteudoTexto}</p>}
          {estado === 'carregando' && <p role="status">Carregando mídia…</p>}
          {estado === 'erro' && (
            <div className="alert" role="alert">
              <p>Não foi possível carregar a mídia. Confira a conexão ou informe a equipe responsável.</p>
              <button className="btn btn-secondary" onClick={() => { setEstado('carregando'); setTentativa((t) => t + 1) }}>Tentar carregar novamente</button>
            </div>
          )}
          {tipo === 'imagem' && (
            <img key={tentativa} className="unit-image" src={unidade.urlMidia!}
              alt={unidade.conteudoTexto || `Imagem da unidade ${unidade.ordem}`}
              onLoad={() => setEstado('pronta')} onError={() => setEstado('erro')} />
          )}
          {tipo === 'video' && (
            <video key={tentativa} className="unit-video" src={unidade.urlMidia!} controls preload="metadata"
              aria-label={unidade.conteudoTexto || `Vídeo da unidade ${unidade.ordem}`}
              onLoadedMetadata={() => setEstado('pronta')} onError={() => setEstado('erro')} />
          )}
          {tipo === 'externa' && (
            <>
              <a className="btn btn-primary" href={unidade.urlMidia!} target="_blank" rel="noreferrer">
                {unidade.tipoConteudo === 'SLIDE' ? 'Abrir apresentação' : 'Assistir ao vídeo'} (nova aba)
              </a>
              <p className="form-note">O conteúdo abre no site de origem. Após estudar, volte a esta página para avançar. Se não abrir, confira a conexão e as permissões no site de origem.</p>
            </>
          )}
          {tipo !== 'texto' && unidade.conteudoTexto && <div className="prompt-example">{unidade.conteudoTexto}</div>}
        </>
      )}
    </>
  )
}
