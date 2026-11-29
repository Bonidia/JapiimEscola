import { useEffect, useRef, useState } from 'react'
import type { Unidade } from '../lib/types'

export interface DisponibilidadeUnidade {
  id: string
  pronta: boolean
}

const ROTULO_TIPO: Record<Unidade['tipoConteudo'], string> = {
  TEXTO: 'texto',
  IMAGEM: 'imagem',
  SLIDE: 'slide',
  VIDEO: 'vídeo',
}

type DecisaoApresentacao =
  | { modo: 'invalido'; motivo: string }
  | { modo: 'texto'; texto: string }
  | { modo: 'imagem'; url: string }
  | { modo: 'video-direto'; url: string }
  | { modo: 'link-externo'; url: string; rotulo: string }

function urlHttpSegura(raw: string | null | undefined): URL | null {
  const valor = raw?.trim()
  if (!valor) return null
  try {
    const parsed = new URL(valor)
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null
    return parsed
  } catch {
    return null
  }
}

function decidirApresentacao(unidade: Unidade): DecisaoApresentacao {
  if (unidade.tipoConteudo === 'TEXTO') {
    const texto = unidade.conteudoTexto?.trim()
    if (!texto) return { modo: 'invalido', motivo: 'Conteúdo textual ausente.' }
    return { modo: 'texto', texto }
  }

  const parsed = urlHttpSegura(unidade.urlMidia)
  if (!parsed) {
    return { modo: 'invalido', motivo: 'Mídia ausente ou endereço inválido.' }
  }

  if (unidade.tipoConteudo === 'IMAGEM') {
    return { modo: 'imagem', url: parsed.toString() }
  }

  if (unidade.tipoConteudo === 'VIDEO') {
    const ehVideoDireto = /\.(mp4|webm|ogg)(\?.*)?$/i.test(parsed.pathname)
    if (ehVideoDireto) {
      return { modo: 'video-direto', url: parsed.toString() }
    }
    return { modo: 'link-externo', url: parsed.toString(), rotulo: 'Assistir vídeo' }
  }

  return { modo: 'link-externo', url: parsed.toString(), rotulo: 'Abrir apresentação' }
}

// Renderização por tipo (RF06). URLs só abrem com http/https validado.
export default function ConteudoUnidade({
  unidade,
  onDisponibilidade,
}: {
  unidade: Unidade
  onDisponibilidade?: (estado: DisponibilidadeUnidade) => void
}) {
  const decisao = decidirApresentacao(unidade)
  const imgRef = useRef<HTMLImageElement>(null)
  const [estadoImagem, setEstadoImagem] = useState<'carregando' | 'pronta' | 'falha'>('carregando')
  const [falhaVideo, setFalhaVideo] = useState(false)

  useEffect(() => {
    if (decisao.modo !== 'imagem') {
      onDisponibilidade?.({ id: unidade.id, pronta: true })
      return
    }

    let cancelado = false
    const img = imgRef.current

    if (img?.complete) {
      const carregada = img.naturalWidth > 0
      queueMicrotask(() => {
        if (cancelado) return
        setEstadoImagem(carregada ? 'pronta' : 'falha')
        onDisponibilidade?.({ id: unidade.id, pronta: carregada })
      })
    } else {
      onDisponibilidade?.({ id: unidade.id, pronta: false })
    }

    return () => {
      cancelado = true
    }
  }, [unidade.id, decisao.modo, onDisponibilidade])

  const descricao = unidade.conteudoTexto?.trim() ?? ''

  return (
    <>
      <h1 className="unit-title">
        Unidade {unidade.ordem} · {ROTULO_TIPO[unidade.tipoConteudo]}
      </h1>

      {decisao.modo === 'invalido' && (
        <div className="alert" role="alert">
          {decisao.motivo}
        </div>
      )}

      {decisao.modo === 'texto' && <div className="prompt-example">{decisao.texto}</div>}

      {decisao.modo === 'imagem' && (
        <>
          {estadoImagem === 'carregando' && (
            <p className="form-note" role="status">
              Carregando imagem…
            </p>
          )}
          {estadoImagem === 'falha' && (
            <div className="alert" role="alert">
              Não foi possível exibir a imagem. Confira a conexão ou avise a equipe responsável.
            </div>
          )}
          <img
            ref={imgRef}
            className="unit-image"
            src={decisao.url}
            alt={descricao || `Imagem da unidade ${unidade.ordem}`}
            hidden={estadoImagem === 'falha'}
            onLoad={() => {
              setEstadoImagem('pronta')
              onDisponibilidade?.({ id: unidade.id, pronta: true })
            }}
            onError={() => {
              setEstadoImagem('falha')
              onDisponibilidade?.({ id: unidade.id, pronta: false })
            }}
          />
          {descricao && <p className="unit-caption">{descricao}</p>}
        </>
      )}

      {decisao.modo === 'video-direto' && (
        <>
          {falhaVideo && (
            <div className="alert" role="alert">
              Não foi possível reproduzir o vídeo. Confira a conexão ou o endereço informado.
            </div>
          )}
          <video
            className="unit-video"
            src={decisao.url}
            controls
            preload="metadata"
            onError={() => setFalhaVideo(true)}
          >
            Seu navegador não oferece suporte à reprodução deste vídeo.
          </video>
          {descricao && <div className="prompt-example">{descricao}</div>}
        </>
      )}

      {decisao.modo === 'link-externo' && (
        <>
          <a
            className="btn btn-primary"
            href={decisao.url}
            target="_blank"
            rel="noreferrer"
            aria-label={`${decisao.rotulo} (abre em uma nova aba)`}
          >
            {decisao.rotulo} (nova aba)
          </a>
          <p className="form-note">
            O conteúdo abre no site de origem. Após estudar, volte a esta página para avançar. Se não abrir, confira a conexão e as permissões no site de origem.
          </p>
          {descricao && <div className="prompt-example">{descricao}</div>}
        </>
      )}
    </>
  )
}