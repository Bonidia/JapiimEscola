import { Router } from 'express'
import { authenticate } from '../middlewares/authenticate.js'
import { authorize } from '../middlewares/authorize.js'
import { exigirAutoria } from '../middlewares/exigirAutoria.js'
import { validate } from '../middlewares/validate.js'
import { PerfilAcesso } from '../constants/perfilAcesso.js'
import {
  criarMicromoduloSchema,
  atualizarMicromoduloSchema,
  alterarEstadoSchema,
  adicionarAutorSchema,
} from '../schemas/micromodulo.schemas.js'
import {
  getMicromodulos,
  getMicromodulo,
  postMicromodulo,
  patchMicromodulo,
  deleteMicromodulo,
  patchEstadoMicromodulo,
  getHistoricoMicromodulo,
  getAutoresMicromodulo,
  postAutorMicromodulo,
  deleteAutorMicromodulo,
} from '../controllers/micromodulo.controller.js'

export const micromoduloRoutes = Router()

// Consulta do catálogo: qualquer usuário autenticado (o participante vê só os publicados).
micromoduloRoutes.use(authenticate)

// RF10 — criação: autores e administradores.
const autorOuAdmin = authorize(PerfilAcesso.AUTOR, PerfilAcesso.ADMINISTRADOR)
// RF22 — manutenção: apenas os autores do micromódulo ou um administrador.
const podeEditar = [autorOuAdmin, exigirAutoria('id')]
const somenteAdmin = authorize(PerfilAcesso.ADMINISTRADOR)

micromoduloRoutes.get('/', getMicromodulos)
micromoduloRoutes.get('/:id', getMicromodulo)
micromoduloRoutes.post('/', autorOuAdmin, validate(criarMicromoduloSchema), postMicromodulo)
micromoduloRoutes.patch('/:id', podeEditar, validate(atualizarMicromoduloSchema), patchMicromodulo)
micromoduloRoutes.delete('/:id', podeEditar, deleteMicromodulo)

// RF22 — estado editorial, histórico e autoria.
micromoduloRoutes.patch(
  '/:id/status',
  podeEditar,
  validate(alterarEstadoSchema),
  patchEstadoMicromodulo,
)
micromoduloRoutes.get('/:id/historico', autorOuAdmin, getHistoricoMicromodulo)
micromoduloRoutes.get('/:id/autores', autorOuAdmin, getAutoresMicromodulo)
micromoduloRoutes.post(
  '/:id/autores',
  somenteAdmin,
  validate(adicionarAutorSchema),
  postAutorMicromodulo,
)
micromoduloRoutes.delete('/:id/autores/:usuarioId', somenteAdmin, deleteAutorMicromodulo)
