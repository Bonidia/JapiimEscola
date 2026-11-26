import type { Request, Response } from 'express'
import { diagnosticoParamSchema } from '../schemas/diagnostico.schemas.js'
import {
  obterDiagnostico,
  enviarDiagnostico,
  iniciarDiagnostico,
  pausarDiagnostico,
  salvarRespostasDiagnostico,
} from '../services/diagnostico.service.js'

export async function getDiagnostico(request: Request, response: Response) {
  const { micromoduloId } = diagnosticoParamSchema.parse(request.params)
  const diagnostico = await obterDiagnostico(request.user!.id, micromoduloId)
  response.status(200).json(diagnostico)
}

export async function postDiagnostico(request: Request, response: Response) {
  const { micromoduloId } = diagnosticoParamSchema.parse(request.params)
  const resultado = await enviarDiagnostico(request.user!.id, micromoduloId, request.body)
  response.status(201).json(resultado)
}

export async function postTentativaDiagnostico(request: Request, response: Response) {
  const { micromoduloId } = diagnosticoParamSchema.parse(request.params)
  response.status(200).json(await iniciarDiagnostico(request.user!.id, micromoduloId))
}

export async function putRespostasDiagnostico(request: Request, response: Response) {
  const { micromoduloId } = diagnosticoParamSchema.parse(request.params)
  const tentativa = await salvarRespostasDiagnostico(request.user!.id, micromoduloId, request.body)
  response.status(200).json(tentativa)
}

export async function postPausaDiagnostico(request: Request, response: Response) {
  const { micromoduloId } = diagnosticoParamSchema.parse(request.params)
  response.status(200).json(await pausarDiagnostico(request.user!.id, micromoduloId))
}
