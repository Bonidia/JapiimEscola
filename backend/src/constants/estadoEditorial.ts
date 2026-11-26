// RF22 — ciclo editorial de formações e micromódulos. Só o conteúdo PUBLICADO
// aparece para os participantes.
export const EstadoEditorial = {
  RASCUNHO: 'RASCUNHO',
  EM_REVISAO: 'EM_REVISAO',
  PUBLICADO: 'PUBLICADO',
} as const

export type EstadoEditorial = (typeof EstadoEditorial)[keyof typeof EstadoEditorial]

// Ações registradas no histórico editorial do micromódulo.
export const AcaoEditorial = {
  CRIACAO: 'CRIACAO',
  EDICAO: 'EDICAO',
  MUDANCA_ESTADO: 'MUDANCA_ESTADO',
  AUTORIA: 'AUTORIA',
} as const

export type AcaoEditorial = (typeof AcaoEditorial)[keyof typeof AcaoEditorial]
