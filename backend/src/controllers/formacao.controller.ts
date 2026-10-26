import type { Request, Response } from 'express'
import {
  formacaoIdParamSchema,
  formacaoMicromoduloParamSchema,
} from '../schemas/formacao.schemas.js'
import {
  listarFormacoes,
  buscarFormacao,
  criarFormacao,
  atualizarFormacao,
  removerFormacao,
  associarMicromodulo,
  reordenarMicromodulos,
  desassociarMicromodulo,
  alterarEstadoFormacao,
} from '../services/formacao.service.js'

// Os parâmetros de rota são validados aqui; um ZodError segue para o errorHandler (422).
// request.user é garantido pelo middleware authenticate, aplicado a todas as rotas.

export async function getFormacoes(request: Request, response: Response) {
  const formacoes = await listarFormacoes(request.user!.perfilAcesso)
  response.status(200).json(formacoes)
}

export async function getFormacao(request: Request, response: Response) {
  const { id } = formacaoIdParamSchema.parse(request.params)
  const formacao = await buscarFormacao(id, request.user!.perfilAcesso)
  response.status(200).json(formacao)
}

export async function postFormacao(request: Request, response: Response) {
  const formacao = await criarFormacao(request.body, request.user!.perfilAcesso)
  response.status(201).json(formacao)
}

export async function patchFormacao(request: Request, response: Response) {
  const { id } = formacaoIdParamSchema.parse(request.params)
  const formacao = await atualizarFormacao(id, request.body, request.user!.perfilAcesso)
  response.status(200).json(formacao)
}

export async function deleteFormacao(request: Request, response: Response) {
  const { id } = formacaoIdParamSchema.parse(request.params)
  await removerFormacao(id)
  response.status(204).send()
}

export async function postMicromoduloFormacao(request: Request, response: Response) {
  const { id } = formacaoIdParamSchema.parse(request.params)
  const formacao = await associarMicromodulo(id, request.body, request.user!.perfilAcesso)
  response.status(201).json(formacao)
}

export async function putOrdemMicromodulos(request: Request, response: Response) {
  const { id } = formacaoIdParamSchema.parse(request.params)
  const formacao = await reordenarMicromodulos(
    id,
    request.body.micromoduloIds,
    request.user!.perfilAcesso,
  )
  response.status(200).json(formacao)
}

export async function deleteMicromoduloFormacao(request: Request, response: Response) {
  const { id, micromoduloId } = formacaoMicromoduloParamSchema.parse(request.params)
  const formacao = await desassociarMicromodulo(id, micromoduloId, request.user!.perfilAcesso)
  response.status(200).json(formacao)
}

export async function patchEstadoFormacao(request: Request, response: Response) {
  const { id } = formacaoIdParamSchema.parse(request.params)
  const formacao = await alterarEstadoFormacao(id, request.body.status, request.user!.perfilAcesso)
  response.status(200).json(formacao)
}
