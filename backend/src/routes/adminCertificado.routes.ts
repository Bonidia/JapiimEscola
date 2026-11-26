import { Router } from 'express'
import { authenticate } from '../middlewares/authenticate.js'
import { authorize } from '../middlewares/authorize.js'
import { PerfilAcesso } from '../constants/perfilAcesso.js'
import { getCertificados } from '../controllers/adminCertificado.controller.js'

export const adminCertificadoRoutes = Router()

// RF19 — gestão dos certificados emitidos: exclusiva do administrador.
adminCertificadoRoutes.use(authenticate, authorize(PerfilAcesso.ADMINISTRADOR))

adminCertificadoRoutes.get('/', getCertificados)
