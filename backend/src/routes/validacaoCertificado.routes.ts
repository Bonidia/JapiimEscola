import { Router } from 'express'
import { getValidacaoCertificado } from '../controllers/certificado.controller.js'

// Rota pública (sem autenticação): qualquer pessoa confere um certificado pelo código.
export const validacaoCertificadoRoutes = Router()

validacaoCertificadoRoutes.get('/validar/:codigo', getValidacaoCertificado)
