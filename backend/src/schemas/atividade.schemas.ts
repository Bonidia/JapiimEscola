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

// RF15 — enunciado da atividade definido pelo autor. Quando existe, a atividade é
// sempre obrigatória para a conclusão do micromódulo.
export const salvarAtividadeSchema = z.object({
  enunciado: z
    .string()
    .trim()
    .min(1, 'Informe o enunciado.')
    .max(5000, 'O enunciado deve ter no máximo 5000 caracteres.'),
})

export type SalvarAtividadeInput = z.infer<typeof salvarAtividadeSchema>
export type ResponderAtividadeInput = z.infer<typeof responderAtividadeSchema>
