import { z } from 'zod'
import { EstadoEditorial } from '../constants/estadoEditorial.js'

// Parâmetros de rota. Validar o formato evita que um id malformado chegue ao
// banco e vire erro 500.
export const formacaoIdParamSchema = z.object({
  id: z.uuid('Identificador de formação inválido.'),
})

export const formacaoMicromoduloParamSchema = z.object({
  id: z.uuid('Identificador de formação inválido.'),
  micromoduloId: z.uuid('Identificador de micromódulo inválido.'),
})

export const criarFormacaoSchema = z.object({
  titulo: z.string().trim().min(1).max(150),
  descricao: z.string().trim().nullable().optional(),
})

// Atualização parcial: todos os campos são opcionais, mas é preciso enviar ao menos um.
export const atualizarFormacaoSchema = criarFormacaoSchema
  .partial()
  .refine((dados) => Object.keys(dados).length > 0, {
    message: 'Informe ao menos um campo para atualizar.',
  })

// RF20 — associa um micromódulo existente à formação. Sem ordem, ele entra no fim.
export const associarMicromoduloSchema = z.object({
  micromoduloId: z.uuid('Identificador de micromódulo inválido.'),
  ordem: z.number().int().positive().optional(),
})

// RF21 — nova ordem recomendada: lista completa dos micromódulos da formação,
// na sequência desejada.
export const reordenarMicromodulosSchema = z.object({
  micromoduloIds: z
    .array(z.uuid('Identificador de micromódulo inválido.'))
    .min(1)
    .refine((ids) => new Set(ids).size === ids.length, {
      message: 'A lista contém micromódulos repetidos.',
    }),
})

// RF22 — mudança de estado editorial da formação.
export const alterarEstadoFormacaoSchema = z.object({
  status: z.enum(EstadoEditorial),
})

export type CriarFormacaoInput = z.infer<typeof criarFormacaoSchema>
export type AtualizarFormacaoInput = z.infer<typeof atualizarFormacaoSchema>
export type AssociarMicromoduloInput = z.infer<typeof associarMicromoduloSchema>
export type ReordenarMicromodulosInput = z.infer<typeof reordenarMicromodulosSchema>
