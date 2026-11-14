import { z } from 'zod'

export const certificadoParamSchema = z.object({
  micromoduloId: z.uuid('Identificador de micromódulo inválido.'),
})

// RF05/RF07 — com tentativas restantes, emitir o certificado exige confirmar o
// encerramento da avaliação final. O corpo é opcional.
export const emitirCertificadoSchema = z
  .object({ encerrarAvaliacao: z.boolean().optional() })
  .optional()

// O código de validação é público; validamos só o formato básico.
export const validarCertificadoParamSchema = z.object({
  codigo: z.string().trim().min(1).max(100),
})
