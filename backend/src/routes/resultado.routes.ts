import { Router } from 'express'
import { authenticate } from '../middlewares/authenticate.js'
import { getResultado } from '../controllers/resultado.controller.js'

// Montado em /micromodulos/:micromoduloId/resultado; mergeParams expõe o micromoduloId.
export const resultadoRoutes = Router({ mergeParams: true })

// RF18/TL12 — resultado do participante (o service barra quem não é participante).
resultadoRoutes.use(authenticate)

resultadoRoutes.get('/', getResultado)
