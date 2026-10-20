import { Router } from 'express'
import { authenticate } from '../middlewares/authenticate.js'
import { validate } from '../middlewares/validate.js'
import { responderAtividadeSchema } from '../schemas/atividade.schemas.js'
import { getAtividade, postRespostaAtividade } from '../controllers/atividade.controller.js'

// Montado em /micromodulos/:micromoduloId/atividade; mergeParams expõe o micromoduloId.
export const atividadeRoutes = Router({ mergeParams: true })

atividadeRoutes.use(authenticate)

atividadeRoutes.get('/', getAtividade)
atividadeRoutes.post('/respostas', validate(responderAtividadeSchema), postRespostaAtividade)
