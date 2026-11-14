import { Router } from 'express'
import { authenticate } from '../middlewares/authenticate.js'
import { validate } from '../middlewares/validate.js'
import { enviarAvaliacaoFinalSchema } from '../schemas/avaliacaoFinal.schemas.js'
import {
  getAvaliacaoFinal,
  postAvaliacaoFinal,
  postPausaFinal,
  postTentativaFinal,
  putRespostasFinal,
} from '../controllers/avaliacaoFinal.controller.js'

// Montado em /micromodulos/:micromoduloId/avaliacao
export const avaliacaoFinalRoutes = Router({ mergeParams: true })

avaliacaoFinalRoutes.use(authenticate)

avaliacaoFinalRoutes.get('/', getAvaliacaoFinal)
avaliacaoFinalRoutes.post('/', validate(enviarAvaliacaoFinalSchema), postAvaliacaoFinal)
avaliacaoFinalRoutes.post('/tentativa', postTentativaFinal)
avaliacaoFinalRoutes.put(
  '/tentativa/respostas',
  validate(enviarAvaliacaoFinalSchema),
  putRespostasFinal,
)
avaliacaoFinalRoutes.post('/tentativa/pausa', postPausaFinal)
