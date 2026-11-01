import { Router } from 'express'
import { authenticate } from '../middlewares/authenticate.js'
import { validate } from '../middlewares/validate.js'
import { enviarDiagnosticoSchema } from '../schemas/diagnostico.schemas.js'
import {
  getDiagnostico,
  postDiagnostico,
  postPausaDiagnostico,
  postTentativaDiagnostico,
  putRespostasDiagnostico,
} from '../controllers/diagnostico.controller.js'

// Montado em /micromodulos/:micromoduloId/diagnostico
export const diagnosticoRoutes = Router({ mergeParams: true })

// Fluxo do participante: exige apenas usuário autenticado 
diagnosticoRoutes.use(authenticate)

diagnosticoRoutes.get('/', getDiagnostico)
diagnosticoRoutes.post('/', validate(enviarDiagnosticoSchema), postDiagnostico)
diagnosticoRoutes.post('/tentativa', postTentativaDiagnostico)
diagnosticoRoutes.put(
  '/tentativa/respostas',
  validate(enviarDiagnosticoSchema),
  putRespostasDiagnostico,
)
diagnosticoRoutes.post('/tentativa/pausa', postPausaDiagnostico)
