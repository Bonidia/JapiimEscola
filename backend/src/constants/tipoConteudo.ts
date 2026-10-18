export const TipoConteudo = {
  TEXTO: 'TEXTO',
  IMAGEM: 'IMAGEM',
  SLIDE: 'SLIDE',
  VIDEO: 'VIDEO',
} as const

export type TipoConteudo = (typeof TipoConteudo)[keyof typeof TipoConteudo]
