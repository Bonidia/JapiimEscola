// Categoria do participante (diferente do perfil de acesso).
export const CategoriaParticipante = {
  EDUCADOR: 'EDUCADOR',
  ESTUDANTE: 'ESTUDANTE',
  OUTRO: 'OUTRO',
} as const

export type CategoriaParticipante =
  (typeof CategoriaParticipante)[keyof typeof CategoriaParticipante]

// RF01 — campos obrigatórios conforme a categoria. Usado no cadastro e na
// atualização do perfil, para que a regra seja a mesma nos dois fluxos.
export const CAMPOS_OBRIGATORIOS_POR_CATEGORIA = {
  EDUCADOR: ['instituicao', 'redeEnsino', 'nivelAtuacao', 'tempoExperiencia', 'perfilComunidade'],
  ESTUDANTE: ['instituicao', 'redeEnsino', 'nivelEnsino', 'perfilComunidade'],
  OUTRO: ['contextoLivre'],
} as const satisfies Record<CategoriaParticipante, readonly string[]>

// Devolve os campos obrigatórios da categoria que estão ausentes ou vazios.
export function camposFaltantes(categoria: string, dados: object): string[] {
  const obrigatorios: readonly string[] =
    CAMPOS_OBRIGATORIOS_POR_CATEGORIA[categoria as CategoriaParticipante] ?? []
  const valores = dados as Record<string, unknown>
  return obrigatorios.filter((campo) => !valores[campo])
}
