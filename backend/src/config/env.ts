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

  // URL base do front, usada para montar o link de redefinição de senha.
  get appUrl() {
    return process.env.APP_URL ?? 'http://localhost:5173'
  },

  // Configuração de e-mail (SMTP). Pensado para o Brevo, mas serve a qualquer SMTP.
  get smtp() {
    return {
      host: process.env.SMTP_HOST ?? '',
      port: Number(process.env.SMTP_PORT ?? 587),
      // true para porta 465 (SSL); false para 587 (STARTTLS).
      secure: process.env.SMTP_SECURE === 'true',
      user: process.env.SMTP_USER ?? '',
      pass: process.env.SMTP_PASS ?? '',
      fromEmail: process.env.MAIL_FROM ?? '',
      fromName: process.env.MAIL_FROM_NAME ?? 'Japiim Educadores',
    }
  },

  // Só enviamos e-mail de verdade quando host, usuário, senha e remetente estão definidos.
  get emailConfigurado() {
    const { host, user, pass, fromEmail } = this.smtp
    return Boolean(host && user && pass && fromEmail)
  },

  // Só é desenvolvimento quando declarado explicitamente (NODE_ENV=development).
  get ehDesenvolvimento() {
    return process.env.NODE_ENV === 'development'
  },
}
