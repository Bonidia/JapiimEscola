import type { NextFunction, Request, Response } from 'express'
import { ZodError } from 'zod'
import { AppError } from '../errors/app-error.js'

// Tratador central de erros. 
// Deve ser o ÚLTIMO middleware registrado no app.

// Padroniza o formato da resposta de erro para toda a API.
export function errorHandler(
  error: unknown,
  _request: Request,
  response: Response,
  _next: NextFunction,
) {
  // Erro de validação do Zod: 422 com a lista de campos inválidos.
  if (error instanceof ZodError) {
    const details = error.issues.map((issue) => ({
      campo: issue.path.join('.'),
      mensagem: issue.message,
    }))
    response.status(422).json({ message: 'Dados inválidos.', details })
    return
  }

  // Erro de aplicação previsto: usa o status definido.
  if (error instanceof AppError) {
    response.status(error.statusCode).json({
      message: error.message,
      ...(error.details ? { details: error.details } : {}),
    })
    return
  }

  // Qualquer outro erro é inesperado: 500 (sem vazar detalhes internos).
  console.error('Erro não tratado:', error)
  response.status(500).json({ message: 'Erro interno do servidor.' })
}
