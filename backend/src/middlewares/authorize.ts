import type { NextFunction, Request, Response } from 'express'

// Guarda por papel: garante que o usuário autenticado tem um dos perfis exigidos.
// Deve ser usado sempre DEPOIS do middleware authenticate.
export function authorize(...perfisPermitidos: string[]) {
  return (request: Request, response: Response, next: NextFunction) => {
    if (!request.user) {
      response.status(401).json({ message: 'Usuário não autenticado.' })
      return
    }

    if (!perfisPermitidos.includes(request.user.perfilAcesso)) {
      response.status(403).json({ message: 'Acesso negado para o seu perfil.' })
      return
    }

    next()
  }
}
