import jwt from 'jsonwebtoken'
import { env } from '../config/env.js'

// Dados que viajam dentro do token de acesso.
export interface TokenPayload {
  sub: string 
  perfilAcesso: string // PARTICIPANTE | AUTOR | ADMINISTRADOR
  ver: number // versão das credenciais (Usuario.versaoToken) na emissão
}

// Gera um token assinado para o usuário autenticado 
export function signToken(payload: TokenPayload): string {
  return jwt.sign(payload, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn as jwt.SignOptions['expiresIn'],
  })
}

// Valida o token recebido e devolve seu conteúdo
export function verifyToken(token: string): TokenPayload {
  return jwt.verify(token, env.jwtSecret) as TokenPayload
}
