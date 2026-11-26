import { z } from 'zod'
import { EstadoEditorial } from '../constants/estadoEditorial.js'

// Validar o formato evita que um id malformado chegue ao banco e vire erro 500.
export const micromoduloIdParamSchema = z.object({
  id: z.uuid('Identificador de micromódulo inválido.'),
})

// RF04 — duração variável (preferencialmente entre 10 e 15 minutos), por isso
// só se exige um valor positivo.
export const criarMicromoduloSchema = z.object({
  titulo: z.string().trim().min(1).max(150),
  duracaoEstimadaMinutos: z.number().int().positive().nullable().optional(),
})

// Atualização parcial: todos os campos são opcionais, mas é preciso enviar ao menos um.
export const atualizarMicromoduloSchema = criarMicromoduloSchema
  .partial()
  .refine((dados) => Object.keys(dados).length > 0, {
    message: 'Informe ao menos um campo para atualizar.',
  })

export const micromoduloAutorParamSchema = z.object({
  id: z.uuid('Identificador de micromódulo inválido.'),
  usuarioId: z.uuid('Identificador de usuário inválido.'),
})

// RF22 — mudança de estado editorial.
export const alterarEstadoSchema = z.object({
  status: z.enum(EstadoEditorial),
})

// RF22 — o administrador atribui a autoria a um usuário existente.
export const adicionarAutorSchema = z.object({
  usuarioId: z.uuid('Identificador de usuário inválido.'),
})

export type CriarMicromoduloInput = z.infer<typeof criarMicromoduloSchema>
export type AtualizarMicromoduloInput = z.infer<typeof atualizarMicromoduloSchema>
export type AlterarEstadoInput = z.infer<typeof alterarEstadoSchema>
