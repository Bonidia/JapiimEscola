import express from 'express'
import { routes } from './routes/index.js'
import { notFoundHandler } from './middlewares/not-found.js'
import { errorHandler } from './middlewares/error-handler.js'

export function createApp() {
  const app = express()

  app.use(express.json())

  app.use(routes)

  // 404 para rotas não registradas.
  app.use(notFoundHandler)

  // Tratador central de erros (precisa ser o último).
  app.use(errorHandler)

  return app
}
