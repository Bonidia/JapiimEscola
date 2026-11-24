import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import { env } from './config/env.js'
import { routes } from './routes/index.js'
import { ROTAS_LIMITADAS, limiteAuth } from './middlewares/limiteAuth.js'
import { notFoundHandler } from './middlewares/not-found.js'
import { errorHandler } from './middlewares/error-handler.js'

export function createApp() {
  const app = express()

  // Atrás de um proxy HTTPS, o IP real vem no X-Forwarded-For. Sem isso, o limite
  // por IP enxergaria só o endereço do proxy e valeria para todos os usuários juntos.
  if (env.atrasDeProxy) app.set('trust proxy', 1)

  // Cabeçalhos de segurança padrão (nosniff, frameguard, HSTS e afins).
  app.use(helmet())

  // O front e a API ficam em domínios diferentes em produção: sem CORS, o
  // navegador recusa toda chamada. A lista de origens vem do ambiente.
  app.use(cors({ origin: env.corsOrigins }))

  app.use(express.json())

  // RNF05 — limite por IP nas rotas de autenticação, antes de chegar ao bcrypt.
  app.use(ROTAS_LIMITADAS, limiteAuth())

  app.use(routes)

  // 404 para rotas não registradas.
  app.use(notFoundHandler)

  // Tratador central de erros (precisa ser o último).
  app.use(errorHandler)

  return app
}
