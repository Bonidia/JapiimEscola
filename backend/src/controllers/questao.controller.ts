import type { Request, Response } from 'express'
import { micromoduloParamSchema, questaoParamSchema } from '../schemas/questao.schemas.js'
import {
  listarQuestoes,
  buscarQuestao,
  criarQuestao,
  atualizarQuestao,
  removerQuestao,
} from '../services/questao.service.js'
import { registrarEdicao } from '../services/editorial.service.js'

// Os parâmetros de rota são validados aqui; um ZodError segue para o errorHandler (422).
// request.user é garantido pelo middleware authenticate. As alterações entram no
// histórico editorial do micromódulo (RF22).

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
  await registrarEdicao(micromoduloId, request.user!.id, 'Questão criada no banco de questões.')
  response.status(201).json(questao)
}

export async function putQuestao(request: Request, response: Response) {
  const { micromoduloId, questaoId } = questaoParamSchema.parse(request.params)
  const questao = await atualizarQuestao(micromoduloId, questaoId, request.body)
  await registrarEdicao(micromoduloId, request.user!.id, 'Questão alterada no banco de questões.')
  response.status(200).json(questao)
}

export async function deleteQuestao(request: Request, response: Response) {
  const { micromoduloId, questaoId } = questaoParamSchema.parse(request.params)
  await removerQuestao(micromoduloId, questaoId)
  await registrarEdicao(micromoduloId, request.user!.id, 'Questão removida do banco de questões.')
  response.status(204).send()
}
