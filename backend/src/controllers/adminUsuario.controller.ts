import type { Request, Response } from 'express'
import {
  listarUsuariosQuerySchema,
  usuarioIdParamSchema,
} from '../schemas/adminUsuario.schemas.js'
import {
  listarUsuarios,
  buscarUsuario,
  alterarPerfil,
  alterarSituacao,
  convidarUsuario,
} from '../services/adminUsuario.service.js'

// Os parâmetros de rota e a query são validados aqui; um ZodError segue para o errorHandler (422).

export async function getUsuarios(request: Request, response: Response) {
  const filtros = listarUsuariosQuerySchema.parse(request.query)
  const resultado = await listarUsuarios(filtros)
  response.status(200).json(resultado)
}

export async function getUsuario(request: Request, response: Response) {
  const { id } = usuarioIdParamSchema.parse(request.params)
  const usuario = await buscarUsuario(id)
  response.status(200).json(usuario)
}

// O middleware authenticate garante request.user; o '!' apenas afirma isso ao TS.
export async function patchPerfilUsuario(request: Request, response: Response) {
  const { id } = usuarioIdParamSchema.parse(request.params)
  const usuario = await alterarPerfil(request.user!.id, id, request.body)
  response.status(200).json(usuario)
}

export async function patchSituacaoUsuario(request: Request, response: Response) {
  const { id } = usuarioIdParamSchema.parse(request.params)
  const usuario = await alterarSituacao(request.user!.id, id, request.body)
  response.status(200).json(usuario)
}

export async function postConvite(request: Request, response: Response) {
  const resultado = await convidarUsuario(request.user!.id, request.body)
  response.status(201).json(resultado)
}
