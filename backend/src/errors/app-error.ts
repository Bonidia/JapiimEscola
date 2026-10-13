// Erro de aplicação com status HTTP associado.
// Lançar um AppError em qualquer lugar (controller, service, middleware) faz o
// errorHandler responder com o status e a mensagem corretos.
export class AppError extends Error {
  readonly statusCode: number
  readonly details?: unknown

  constructor(message: string, statusCode = 400, details?: unknown) {
    super(message)
    this.name = 'AppError'
    this.statusCode = statusCode
    this.details = details
  }
}

// Atalhos para os erros mais comuns.
export const badRequest = (message = 'Requisição inválida.', details?: unknown) =>
  new AppError(message, 400, details)

export const unauthorized = (message = 'Não autenticado.') => new AppError(message, 401)

export const forbidden = (message = 'Acesso negado.') => new AppError(message, 403)

export const notFound = (message = 'Recurso não encontrado.') => new AppError(message, 404)

export const conflict = (message = 'Conflito com o estado atual do recurso.') =>
  new AppError(message, 409)
