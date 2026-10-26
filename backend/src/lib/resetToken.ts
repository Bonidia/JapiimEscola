import { createHash, randomBytes } from 'node:crypto'

// Validade do token de recuperação de senha (1 hora).
export const RESET_TOKEN_VALIDADE_MS = 60 * 60 * 1000

// Validade do convite de autor (7 dias): o mesmo token define a primeira senha.
export const CONVITE_VALIDADE_DIAS = 7
export const CONVITE_VALIDADE_MS = CONVITE_VALIDADE_DIAS * 24 * 60 * 60 * 1000

// Gera um token opaco para enviar ao usuário. Só o hash é guardado no banco
export function gerarResetToken(): { token: string; tokenHash: string } {
  const token = randomBytes(32).toString('hex')
  return { token, tokenHash: hashResetToken(token) }
}

// Calcula o hash de um token recebido para comparar com o armazenado.
export function hashResetToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}
