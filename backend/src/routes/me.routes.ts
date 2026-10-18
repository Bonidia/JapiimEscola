import { Router } from 'express'
import { authenticate } from '../middlewares/authenticate.js'
import { validate } from '../middlewares/validate.js'
import { atualizarPerfilSchema } from '../schemas/me.schemas.js'
import {
  getMe,
  patchMe,
  deleteMe,
  concluirOrientacao,
  getMeuProgresso,
  getMeusCertificados,
} from '../controllers/me.controller.js'
import {
  getProgressoMicromodulo,
  postConcluirUnidade,
} from '../controllers/progresso.controller.js'

export const meRoutes = Router()

// Toda a área pessoal exige usuário autenticado.
meRoutes.use(authenticate)

meRoutes.get('/', getMe)
meRoutes.patch('/', validate(atualizarPerfilSchema), patchMe)
meRoutes.delete('/', deleteMe)
meRoutes.post('/orientacoes/concluir', concluirOrientacao)
meRoutes.get('/progresso', getMeuProgresso)
meRoutes.get('/certificados', getMeusCertificados)

// RF06 — progresso e retomada por micromódulo.
meRoutes.get('/micromodulos/:micromoduloId/progresso', getProgressoMicromodulo)
meRoutes.post(
  '/micromodulos/:micromoduloId/unidades/:unidadeId/concluir',
  postConcluirUnidade,
)
