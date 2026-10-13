import type { NextFunction, Request, Response } from 'express'
import { verifyToken } from '../lib/jwt.js'
import { unauthorized } from '../errors/app-error.js'

// Lê o token JWT do header Authorization (Bearer) e anexa o usuário à requisição.
// Use este middleware em qualquer rota que exija usuário autenticado.
export function authenticate(request: Request, _response: Response, next: NextFunction) {
  const header = request.headers.authorization

  if (!header || !header.startsWith('Bearer ')) {
    throw unauthorized('Token de autenticação ausente.')
  }

  const token = header.slice('Bearer '.length).trim()

  let payload
  try {
    payload = verifyToken(token)
  } catch {
    throw unauthorized('Token inválido ou expirado.')
  }

  request.user = {
    id: payload.sub,
    perfilAcesso: payload.perfilAcesso,
  }
  next()
}
