import type { Request, Response } from 'express'
import {
  micromoduloAutorParamSchema,
  micromoduloIdParamSchema,
} from '../schemas/micromodulo.schemas.js'
import {
  listarMicromodulos,
  buscarMicromodulo,
  criarMicromodulo,
  atualizarMicromodulo,
  removerMicromodulo,
} from '../services/micromodulo.service.js'
import {
  alterarEstadoMicromodulo,
  listarHistorico,
  listarAutores,
  adicionarAutor,
  removerAutor,
} from '../services/editorial.service.js'

// Os parâmetros de rota são validados aqui; um ZodError segue para o errorHandler (422).
// request.user é garantido pelo middleware authenticate, aplicado a todas as rotas.

export async function getMicromodulos(request: Request, response: Response) {
  const micromodulos = await listarMicromodulos(request.user!.perfilAcesso)
  response.status(200).json(micromodulos)
}

export async function getMicromodulo(request: Request, response: Response) {
  const { id } = micromoduloIdParamSchema.parse(request.params)
  const micromodulo = await buscarMicromodulo(id, request.user!.perfilAcesso, request.user!.id)
  response.status(200).json(micromodulo)
}

export async function postMicromodulo(request: Request, response: Response) {
  const micromodulo = await criarMicromodulo(request.body, request.user!)
  response.status(201).json(micromodulo)
}

export async function patchMicromodulo(request: Request, response: Response) {
  const { id } = micromoduloIdParamSchema.parse(request.params)
  const micromodulo = await atualizarMicromodulo(id, request.body, request.user!)
  response.status(200).json(micromodulo)
}

export async function deleteMicromodulo(request: Request, response: Response) {
  const { id } = micromoduloIdParamSchema.parse(request.params)
  await removerMicromodulo(id)
  response.status(204).send()
}

export async function patchEstadoMicromodulo(request: Request, response: Response) {
  const { id } = micromoduloIdParamSchema.parse(request.params)
  await alterarEstadoMicromodulo(id, request.body.status, request.user!.id)
  const micromodulo = await buscarMicromodulo(id, request.user!.perfilAcesso)
  response.status(200).json(micromodulo)
}

export async function getHistoricoMicromodulo(request: Request, response: Response) {
  const { id } = micromoduloIdParamSchema.parse(request.params)
  const historico = await listarHistorico(id)
  response.status(200).json(historico)
}

export async function getAutoresMicromodulo(request: Request, response: Response) {
  const { id } = micromoduloIdParamSchema.parse(request.params)
  const autores = await listarAutores(id)
  response.status(200).json(autores)
}

export async function postAutorMicromodulo(request: Request, response: Response) {
  const { id } = micromoduloIdParamSchema.parse(request.params)
  const autores = await adicionarAutor(id, request.body.usuarioId, request.user!.id)
  response.status(201).json(autores)
}

export async function deleteAutorMicromodulo(request: Request, response: Response) {
  const { id, usuarioId } = micromoduloAutorParamSchema.parse(request.params)
  const autores = await removerAutor(id, usuarioId, request.user!.id)
  response.status(200).json(autores)
}
