import { z } from 'zod'
import { AcaoAuditada } from '../constants/acaoAuditada.js'

// Filtros da consulta de auditoria (chegam como texto na query string).
// usuarioId encontra os registros em que a conta agiu ou foi alvo.
export const listarRegistrosQuerySchema = z.object({
  acao: z.enum(AcaoAuditada).optional(),
  usuarioId: z.uuid('Identificador de usuário inválido.').optional(),
  pagina: z.coerce.number().int().positive().default(1),
  porPagina: z.coerce.number().int().min(1).max(100).default(20),
})

export type ListarRegistrosQuery = z.infer<typeof listarRegistrosQuerySchema>
