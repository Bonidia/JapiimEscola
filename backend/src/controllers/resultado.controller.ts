import type { Request, Response } from 'express'
import { resultadoParamSchema } from '../schemas/resultado.schemas.js'
import { obterResultado } from '../services/resultado.service.js'

export async function getResultado(request: Request, response: Response) {
  const { micromoduloId } = resultadoParamSchema.parse(request.params)
  response.status(200).json(await obterResultado(request.user!.id, micromoduloId))
}
