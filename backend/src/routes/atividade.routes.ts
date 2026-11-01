import { Router } from 'express'
import { authenticate } from '../middlewares/authenticate.js'
import { authorize } from '../middlewares/authorize.js'
import { exigirAutoria } from '../middlewares/exigirAutoria.js'
import { validate } from '../middlewares/validate.js'
import { PerfilAcesso } from '../constants/perfilAcesso.js'
import { responderAtividadeSchema, salvarAtividadeSchema } from '../schemas/atividade.schemas.js'
import {
  getAtividade,
  postRespostaAtividade,
  putAtividade,
  deleteAtividade,
} from '../controllers/atividade.controller.js'

// Montado em /micromodulos/:micromoduloId/atividade; mergeParams expõe o micromoduloId.
export const atividadeRoutes = Router({ mergeParams: true })

atividadeRoutes.use(authenticate)

// RF15/RF22 — manutenção: apenas os autores do micromódulo ou um administrador.
const podeEditar = [
  authorize(PerfilAcesso.AUTOR, PerfilAcesso.ADMINISTRADOR),
  exigirAutoria('micromoduloId'),
]

atividadeRoutes.get('/', getAtividade)
atividadeRoutes.put('/', podeEditar, validate(salvarAtividadeSchema), putAtividade)
atividadeRoutes.delete('/', podeEditar, deleteAtividade)
atividadeRoutes.post('/respostas', validate(responderAtividadeSchema), postRespostaAtividade)
