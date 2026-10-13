import type { NextFunction, Request, Response } from 'express'
import { forbidden, unauthorized } from '../errors/app-error.js'

// Guarda por papel: garante que o usuário autenticado tem um dos perfis exigidos.
// Deve ser usado sempre DEPOIS do middleware authenticate.
export function authorize(...perfisPermitidos: string[]) {
  return (request: Request, _response: Response, next: NextFunction) => {
    if (!request.user) {
      throw unauthorized('Usuário não autenticado.')
    }

    if (!perfisPermitidos.includes(request.user.perfilAcesso)) {
      throw forbidden('Acesso negado para o seu perfil.')
    }

    next()
  }
}
