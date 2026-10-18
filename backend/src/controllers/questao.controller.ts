import type { Request, Response } from 'express'
import { micromoduloParamSchema, questaoParamSchema } from '../schemas/questao.schemas.js'
import {
  listarQuestoes,
  buscarQuestao,
  criarQuestao,
  atualizarQuestao,
  removerQuestao,
} from '../services/questao.service.js'

// Os parâmetros de rota são validados aqui; um ZodError segue para o errorHandler (422).

export async function getQuestoes(request: Request, response: Response) {
  const { micromoduloId } = micromoduloParamSchema.parse(request.params)
  const questoes = await listarQuestoes(micromoduloId)
  response.status(200).json(questoes)
}

export async function getQuestao(request: Request, response: Response) {
  const { micromoduloId, questaoId } = questaoParamSchema.parse(request.params)
  const questao = await buscarQuestao(micromoduloId, questaoId)
  response.status(200).json(questao)
}

export async function postQuestao(request: Request, response: Response) {
  const { micromoduloId } = micromoduloParamSchema.parse(request.params)
  const questao = await criarQuestao(micromoduloId, request.body)
  response.status(201).json(questao)
}

export async function putQuestao(request: Request, response: Response) {
  const { micromoduloId, questaoId } = questaoParamSchema.parse(request.params)
  const questao = await atualizarQuestao(micromoduloId, questaoId, request.body)
  response.status(200).json(questao)
}

export async function deleteQuestao(request: Request, response: Response) {
  const { micromoduloId, questaoId } = questaoParamSchema.parse(request.params)
  await removerQuestao(micromoduloId, questaoId)
  response.status(204).send()
}
