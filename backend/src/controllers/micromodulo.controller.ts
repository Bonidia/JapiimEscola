import type { Request, Response } from 'express'
import { micromoduloIdParamSchema } from '../schemas/micromodulo.schemas.js'
import {
  listarMicromodulos,
  buscarMicromodulo,
  criarMicromodulo,
  atualizarMicromodulo,
  removerMicromodulo,
} from '../services/micromodulo.service.js'

// Os parâmetros de rota são validados aqui; um ZodError segue para o errorHandler (422).

export async function getMicromodulos(_request: Request, response: Response) {
  const micromodulos = await listarMicromodulos()
  response.status(200).json(micromodulos)
}

export async function getMicromodulo(request: Request, response: Response) {
  const { id } = micromoduloIdParamSchema.parse(request.params)
  const micromodulo = await buscarMicromodulo(id)
  response.status(200).json(micromodulo)
}

export async function postMicromodulo(request: Request, response: Response) {
  const micromodulo = await criarMicromodulo(request.body)
  response.status(201).json(micromodulo)
}

export async function patchMicromodulo(request: Request, response: Response) {
  const { id } = micromoduloIdParamSchema.parse(request.params)
  const micromodulo = await atualizarMicromodulo(id, request.body)
  response.status(200).json(micromodulo)
}

export async function deleteMicromodulo(request: Request, response: Response) {
  const { id } = micromoduloIdParamSchema.parse(request.params)
  await removerMicromodulo(id)
  response.status(204).send()
}
