import type { NextFunction, Request, Response } from 'express'
import type { z } from 'zod'

// Valida o corpo da requisição contra um schema Zod.
// Em caso de erro, encaminha o ZodError para o errorHandler (resposta 422).
// Em caso de sucesso, substitui req.body pelos dados já validados e tipados.

// Uso: router.post('/', validate(registerSchema), controller)
export function validate(schema: z.ZodType) {
  return (request: Request, _response: Response, next: NextFunction) => {
    const result = schema.safeParse(request.body)

    if (!result.success) {
      next(result.error)
      return
    }

    request.body = result.data
    next()
  }
}
