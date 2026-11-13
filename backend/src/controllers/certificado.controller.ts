import type { Request, Response } from 'express'
import {
  certificadoParamSchema,
  emitirCertificadoSchema,
  validarCertificadoParamSchema,
} from '../schemas/certificado.schemas.js'
import {
  emitirCertificado,
  obterCertificadoDoParticipante,
  validarPorCodigo,
} from '../services/certificado.service.js'

export async function getCertificado(request: Request, response: Response) {
  const { micromoduloId } = certificadoParamSchema.parse(request.params)
  const certificado = await obterCertificadoDoParticipante(request.user!.id, micromoduloId)
  response.status(200).json(certificado)
}

export async function postCertificado(request: Request, response: Response) {
  const { micromoduloId } = certificadoParamSchema.parse(request.params)
  const corpo = emitirCertificadoSchema.parse(request.body)
  const { novo, certificado } = await emitirCertificado(
    request.user!.id,
    micromoduloId,
    corpo?.encerrarAvaliacao ?? false,
  )
  response.status(novo ? 201 : 200).json(certificado)
}

// Rota pública: valida um certificado pelo código.
export async function getValidacaoCertificado(request: Request, response: Response) {
  const { codigo } = validarCertificadoParamSchema.parse(request.params)
  const resultado = await validarPorCodigo(codigo)
  response.status(200).json(resultado)
}
