import { z } from 'zod'

// Validar o formato evita que um id malformado chegue ao banco e vire erro 500.
export const progressoMicromoduloParamSchema = z.object({
  micromoduloId: z.uuid('Identificador de micromódulo inválido.'),
})

export const concluirUnidadeParamSchema = z.object({
  micromoduloId: z.uuid('Identificador de micromódulo inválido.'),
  unidadeId: z.uuid('Identificador de unidade de conteúdo inválido.'),
})
