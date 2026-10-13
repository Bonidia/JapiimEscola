import { fileURLToPath } from 'node:url'
import dotenv from 'dotenv'

dotenv.config({
  path: fileURLToPath(new URL('../../../.env', import.meta.url)),
})

function requireEnv(name: string): string {
  const value = process.env[name]
  if (!value) {
    throw new Error(`Variável de ambiente ${name} não está definida.`)
  }
  return value
}

export const env = {
  get jwtSecret() {
    return requireEnv('JWT_SECRET')
  },
  get jwtExpiresIn() {
    return process.env.JWT_EXPIRES_IN ?? '1d'
  },
}
