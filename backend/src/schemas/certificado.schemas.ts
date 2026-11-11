import { z } from 'zod'

export const certificadoParamSchema = z.object({
  micromoduloId: z.uuid('Identificador de micromódulo inválido.'),
})

// O código de validação é público; validamos só o formato básico.
export const validarCertificadoParamSchema = z.object({
  codigo: z.string().trim().min(1).max(100),
})

// RF19 — filtros da listagem do administrador (chegam como texto na query string).
export const listarCertificadosQuerySchema = z.object({
  micromoduloId: z.uuid('Identificador de micromódulo inválido.').optional(),
  tipo: z.enum(['APROVACAO', 'PARTICIPACAO']).optional(),
  busca: z.string().trim().min(1).max(100).optional(),
  pagina: z.coerce.number().int().positive().default(1),
  porPagina: z.coerce.number().int().min(1).max(100).default(20),
})

export type ListarCertificadosQuery = z.infer<typeof listarCertificadosQuerySchema>
