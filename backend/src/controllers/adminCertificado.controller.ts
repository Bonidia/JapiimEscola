import type { Request, Response } from 'express'
import { listarCertificadosQuerySchema } from '../schemas/certificado.schemas.js'
import { listarCertificados } from '../services/certificado.service.js'

// RF19 — listagem dos certificados emitidos, para o administrador.
export async function getCertificados(request: Request, response: Response) {
  const filtros = listarCertificadosQuerySchema.parse(request.query)
  response.status(200).json(await listarCertificados(filtros))
}
