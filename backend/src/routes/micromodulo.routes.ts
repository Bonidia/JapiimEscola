import { Router } from 'express'
import { authenticate } from '../middlewares/authenticate.js'
import { authorize } from '../middlewares/authorize.js'
import { validate } from '../middlewares/validate.js'
import { PerfilAcesso } from '../constants/perfilAcesso.js'
import {
  criarMicromoduloSchema,
  atualizarMicromoduloSchema,
} from '../schemas/micromodulo.schemas.js'
import {
  getMicromodulos,
  getMicromodulo,
  postMicromodulo,
  patchMicromodulo,
  deleteMicromodulo,
} from '../controllers/micromodulo.controller.js'

export const micromoduloRoutes = Router()

// Consulta do catálogo: qualquer usuário autenticado.
micromoduloRoutes.use(authenticate)

// RF10 — criação e manutenção: autores e administradores.
const podeEditar = authorize(PerfilAcesso.AUTOR, PerfilAcesso.ADMINISTRADOR)

micromoduloRoutes.get('/', getMicromodulos)
micromoduloRoutes.get('/:id', getMicromodulo)
micromoduloRoutes.post('/', podeEditar, validate(criarMicromoduloSchema), postMicromodulo)
micromoduloRoutes.patch('/:id', podeEditar, validate(atualizarMicromoduloSchema), patchMicromodulo)
micromoduloRoutes.delete('/:id', podeEditar, deleteMicromodulo)
