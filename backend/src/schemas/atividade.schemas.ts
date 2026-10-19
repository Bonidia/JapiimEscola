import { z } from 'zod'

// Validar o formato evita que um id malformado chegue ao banco e vire erro 500.
export const atividadeParamSchema = z.object({
  micromoduloId: z.uuid('Identificador de micromódulo inválido.'),
})

// Resposta da atividade reflexiva (texto livre).
export const responderAtividadeSchema = z.object({
  respostaTexto: z
    .string()
    .trim()
    .min(1, 'Escreva sua resposta.')
    .max(5000, 'A resposta deve ter no máximo 5000 caracteres.'),
})

export type ResponderAtividadeInput = z.infer<typeof responderAtividadeSchema>
