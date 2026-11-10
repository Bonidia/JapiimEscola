import type { Unidade } from './types'

export function classificarMidia(unidade: Unidade): 'texto' | 'imagem' | 'video' | 'externa' | 'invalida' {
  if (unidade.tipoConteudo === 'TEXTO') return unidade.conteudoTexto?.trim() ? 'texto' : 'invalida'
  if (!unidade.urlMidia?.trim()) return 'invalida'
  try {
    const url = new URL(unidade.urlMidia)
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) return 'invalida'
    if (unidade.tipoConteudo === 'IMAGEM') return 'imagem'
    if (unidade.tipoConteudo === 'VIDEO') return /\.(mp4|webm|ogg)$/i.test(url.pathname) ? 'video' : 'externa'
    return unidade.tipoConteudo === 'SLIDE' ? 'externa' : 'invalida'
  } catch { return 'invalida' }
}
