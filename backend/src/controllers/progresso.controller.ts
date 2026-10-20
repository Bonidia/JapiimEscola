import type { Request, Response } from 'express'
import {
  progressoMicromoduloParamSchema,
  concluirUnidadeParamSchema,
} from '../schemas/progresso.schemas.js'
import {
  obterProgressoMicromodulo,
  concluirUnidade,
} from '../services/progresso.service.js'

export async function getProgressoMicromodulo(request: Request, response: Response) {
  const { micromoduloId } = progressoMicromoduloParamSchema.parse(request.params)
  const progresso = await obterProgressoMicromodulo(request.user!.id, micromoduloId)
  response.status(200).json(progresso)
}

export async function postConcluirUnidade(request: Request, response: Response) {
  const { micromoduloId, unidadeId } = concluirUnidadeParamSchema.parse(request.params)
  const progresso = await concluirUnidade(request.user!.id, micromoduloId, unidadeId)
  response.status(200).json(progresso)
}
