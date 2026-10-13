import type { Request, Response } from 'express'

// Responde 404 para qualquer rota não registrada.
export function notFoundHandler(_request: Request, response: Response) {
  response.status(404).json({ message: 'Rota não encontrada.' })
}
