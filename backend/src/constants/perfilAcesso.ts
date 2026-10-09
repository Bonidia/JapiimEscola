
export const PerfilAcesso = {
  PARTICIPANTE: 'PARTICIPANTE',
  AUTOR: 'AUTOR',
  ADMINISTRADOR: 'ADMINISTRADOR',
} as const

export type PerfilAcesso = (typeof PerfilAcesso)[keyof typeof PerfilAcesso]
