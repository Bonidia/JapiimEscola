import type { Request, Response } from 'express'
import { avaliacaoFinalParamSchema } from '../schemas/avaliacaoFinal.schemas.js'
import {
  obterAvaliacaoFinal,
  enviarAvaliacaoFinal,
} from '../services/avaliacaoFinal.service.js'

export async function getAvaliacaoFinal(request: Request, response: Response) {
  const { micromoduloId } = avaliacaoFinalParamSchema.parse(request.params)
  const avaliacao = await obterAvaliacaoFinal(request.user!.id, micromoduloId)
  response.status(200).json(avaliacao)
}

export async function postAvaliacaoFinal(request: Request, response: Response) {
  const { micromoduloId } = avaliacaoFinalParamSchema.parse(request.params)
  const resultado = await enviarAvaliacaoFinal(request.user!.id, micromoduloId, request.body)
  response.status(201).json(resultado)
}
