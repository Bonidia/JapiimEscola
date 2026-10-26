import { Router } from 'express'
import { authenticate } from '../middlewares/authenticate.js'
import { authorize } from '../middlewares/authorize.js'
import { validate } from '../middlewares/validate.js'
import { PerfilAcesso } from '../constants/perfilAcesso.js'
import {
  criarFormacaoSchema,
  atualizarFormacaoSchema,
  associarMicromoduloSchema,
  reordenarMicromodulosSchema,
  alterarEstadoFormacaoSchema,
} from '../schemas/formacao.schemas.js'
import {
  getFormacoes,
  getFormacao,
  postFormacao,
  patchFormacao,
  deleteFormacao,
  postMicromoduloFormacao,
  putOrdemMicromodulos,
  deleteMicromoduloFormacao,
  patchEstadoFormacao,
} from '../controllers/formacao.controller.js'

export const formacaoRoutes = Router()

// Consulta do catálogo: qualquer usuário autenticado (o participante vê só as publicadas).
formacaoRoutes.use(authenticate)

// RF10 — criação e manutenção: autores e administradores.
const podeEditar = authorize(PerfilAcesso.AUTOR, PerfilAcesso.ADMINISTRADOR)

formacaoRoutes.get('/', getFormacoes)
formacaoRoutes.get('/:id', getFormacao)
formacaoRoutes.post('/', podeEditar, validate(criarFormacaoSchema), postFormacao)
formacaoRoutes.patch('/:id', podeEditar, validate(atualizarFormacaoSchema), patchFormacao)
formacaoRoutes.delete('/:id', podeEditar, deleteFormacao)

// RF22 — estado editorial.
formacaoRoutes.patch(
  '/:id/status',
  podeEditar,
  validate(alterarEstadoFormacaoSchema),
  patchEstadoFormacao,
)

// RF20/RF21 — micromódulos da formação e sua ordem recomendada.
formacaoRoutes.post(
  '/:id/micromodulos',
  podeEditar,
  validate(associarMicromoduloSchema),
  postMicromoduloFormacao,
)
formacaoRoutes.put(
  '/:id/micromodulos/ordem',
  podeEditar,
  validate(reordenarMicromodulosSchema),
  putOrdemMicromodulos,
)
formacaoRoutes.delete('/:id/micromodulos/:micromoduloId', podeEditar, deleteMicromoduloFormacao)
