import { z } from 'zod'

export const certificadoParamSchema = z.object({
  micromoduloId: z.uuid('Identificador de micromódulo inválido.'),
})

// O código de validação é público; validamos só o formato básico.
export const validarCertificadoParamSchema = z.object({
  codigo: z.string().trim().min(1).max(100),
})
