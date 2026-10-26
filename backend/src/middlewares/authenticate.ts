import type { NextFunction, Request, Response } from 'express'
import { verifyToken } from '../lib/jwt.js'
import { prisma } from '../lib/prisma.js'
import { forbidden, unauthorized } from '../errors/app-error.js'

// Lê o token JWT do header Authorization (Bearer) e anexa o usuário à requisição.
// Use este middleware em qualquer rota que exija usuário autenticado.
export async function authenticate(request: Request, _response: Response, next: NextFunction) {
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

  // O perfil vem do banco, não do token: assim uma conta excluída, um perfil
  // alterado pelo admin ou uma senha redefinida valem já na próxima requisição.
  const usuario = await prisma.usuario.findUnique({
    where: { id: payload.sub },
    select: { perfilAcesso: true, versaoToken: true, ativo: true },
  })

  if (!usuario || usuario.versaoToken !== payload.ver) {
    throw unauthorized('Sessão expirada. Faça login novamente.')
  }

  // RF17 — conta bloqueada pelo administrador. O bloqueio também incrementa
  // versaoToken, então esta checagem é uma garantia extra.
  if (!usuario.ativo) {
    throw forbidden('Conta bloqueada. Procure a administração da plataforma.')
  }

  request.user = {
    id: payload.sub,
    perfilAcesso: usuario.perfilAcesso,
  }
  next()
}
