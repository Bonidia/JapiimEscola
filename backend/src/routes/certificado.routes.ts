import { Router } from 'express'
import { authenticate } from '../middlewares/authenticate.js'
import { getCertificado, postCertificado } from '../controllers/certificado.controller.js'

// Montado em /micromodulos/:micromoduloId/certificado; mergeParams expõe o micromoduloId.
export const certificadoRoutes = Router({ mergeParams: true })

certificadoRoutes.use(authenticate)

certificadoRoutes.get('/', getCertificado)
certificadoRoutes.post('/', postCertificado)
