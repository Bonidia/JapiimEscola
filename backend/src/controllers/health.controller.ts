import type { Request, Response } from 'express'
import { getHealthStatus } from '../services/health.service.js'

export function health(_request: Request, response: Response) {
  const status = getHealthStatus()
  response.status(200).json(status)
}
