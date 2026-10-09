import { Router } from 'express'
import { healthRoutes } from './health.routes.js'

export const routes = Router()

routes.use('/health', healthRoutes)

export const apiV1 = Router()
routes.use('/api/v1', apiV1)
