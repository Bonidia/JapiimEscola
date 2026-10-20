import type { Request, Response } from 'express'
import { diagnosticoParamSchema } from '../schemas/diagnostico.schemas.js'
import { obterDiagnostico, enviarDiagnostico } from '../services/diagnostico.service.js'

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
