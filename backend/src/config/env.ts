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

  // RNF — origens do navegador autorizadas a chamar a API. Por padrão, só a do
  // front (APP_URL). CORS_ORIGINS aceita uma lista separada por vírgula, para os
  // casos em que o front é servido em mais de um domínio.
  get corsOrigins() {
    const lista = (process.env.CORS_ORIGINS ?? '')
      .split(',')
      .map((origem) => origem.trim())
      .filter(Boolean)
    return lista.length > 0 ? lista : [this.appUrl]
  },

  // RNF — o servidor atrás de um proxy HTTPS precisa confiar no X-Forwarded-For
  // para identificar o IP real; sem isso o limite por IP valeria para todo mundo.
  get atrasDeProxy() {
    return process.env.TRUST_PROXY === 'true'
  },

  // RNF05 — limite de tentativas nas rotas de autenticação, por IP.
  get limiteAuth() {
    return {
      janelaMs: Number(process.env.RATE_LIMIT_AUTH_WINDOW_MS ?? 15 * 60 * 1000),
      max: Number(process.env.RATE_LIMIT_AUTH_MAX ?? 10),
    }
  },

  // Só é desenvolvimento quando declarado explicitamente (NODE_ENV=development).
  get ehDesenvolvimento() {
    return process.env.NODE_ENV === 'development'
  },
}
