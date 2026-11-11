// Seção 2.3 — acessos sensíveis da operação, registrados para auditoria: a
// exportação de dados de pesquisa e a gestão de contas e permissões.
export const AcaoAuditada = {
  EXPORTACAO_DADOS: 'EXPORTACAO_DADOS',
  ALTERACAO_PERFIL: 'ALTERACAO_PERFIL',
  ALTERACAO_SITUACAO: 'ALTERACAO_SITUACAO',
  CONVITE_USUARIO: 'CONVITE_USUARIO',
} as const

export type AcaoAuditada = (typeof AcaoAuditada)[keyof typeof AcaoAuditada]
