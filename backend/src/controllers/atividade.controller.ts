import type { Request, Response } from 'express'
import { atividadeParamSchema } from '../schemas/atividade.schemas.js'
import { obterAtividade, responderAtividade } from '../services/atividade.service.js'

export async function getAtividade(request: Request, response: Response) {
  const { micromoduloId } = atividadeParamSchema.parse(request.params)
  const atividade = await obterAtividade(request.user!.id, micromoduloId)
  response.status(200).json(atividade)
}

export async function postRespostaAtividade(request: Request, response: Response) {
  const { micromoduloId } = atividadeParamSchema.parse(request.params)
  const resultado = await responderAtividade(request.user!.id, micromoduloId, request.body)
  response.status(resultado.atualizado ? 200 : 201).json(resultado)
}
