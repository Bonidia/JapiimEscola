import { z } from 'zod'

// Validar o formato evita que um id malformado chegue ao banco e vire erro 500.
export const resultadoParamSchema = z.object({
  micromoduloId: z.uuid('Identificador de micromódulo inválido.'),
})
