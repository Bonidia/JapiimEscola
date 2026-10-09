import type { NextFunction, Request, Response } from 'express'
import { verifyToken } from '../lib/jwt.js'

// Lê o token JWT do header Authorization e anexa o usuário à requisição.
// Use este middleware em qualquer rota que exija usuário autenticado.
export function authenticate(request: Request, response: Response, next: NextFunction) {
  const header = request.headers.authorization

  if (!header || !header.startsWith('Bearer ')) {
    response.status(401).json({ message: 'Token de autenticação ausente.' })
    return
  }

  const token = header.slice('Bearer '.length).trim()

  try {
    const payload = verifyToken(token)
    request.user = {
      id: payload.sub,
      perfilAcesso: payload.perfilAcesso,
    }
    next()
  } catch {
    response.status(401).json({ message: 'Token inválido ou expirado.' })
  }
}
