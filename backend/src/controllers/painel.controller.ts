import type { Request, Response } from 'express'
import { listarRegistrosQuerySchema } from '../schemas/auditoria.schemas.js'
import { listarRegistros } from '../services/auditoria.service.js'
import { obterPainel } from '../services/painel.service.js'

// TL15 — visão geral do administrador.
export async function getPainel(_request: Request, response: Response) {
  response.status(200).json(await obterPainel())
}

// Seção 2.3 — consulta dos acessos sensíveis registrados.
export async function getAuditoria(request: Request, response: Response) {
  const filtros = listarRegistrosQuerySchema.parse(request.query)
  response.status(200).json(await listarRegistros(filtros))
}
