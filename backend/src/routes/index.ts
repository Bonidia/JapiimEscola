import { Router } from 'express'
import { healthRoutes } from './health.routes.js'

export const routes = Router()

routes.use('/health', healthRoutes)

// Rotas de negócio ficam sob /api/v1.
// Proteção de rotas (ver middlewares/authenticate e middlewares/authorize):
//   apiV1.use('/admin', authenticate, authorize('ADMINISTRADOR'), adminRoutes)
//   router.get('/me', authenticate, getMe)
export const apiV1 = Router()
routes.use('/api/v1', apiV1)
