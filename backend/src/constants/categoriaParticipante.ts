// Categoria do participante (diferente do perfil de acesso).
export const CategoriaParticipante = {
  EDUCADOR: 'EDUCADOR',
  ESTUDANTE: 'ESTUDANTE',
  OUTRO: 'OUTRO',
} as const

export type CategoriaParticipante =
  (typeof CategoriaParticipante)[keyof typeof CategoriaParticipante]
