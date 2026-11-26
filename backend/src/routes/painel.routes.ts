import { Router } from 'express'
import { authenticate } from '../middlewares/authenticate.js'
import { authorize } from '../middlewares/authorize.js'
import { PerfilAcesso } from '../constants/perfilAcesso.js'
import { getAuditoria, getPainel } from '../controllers/painel.controller.js'

const somenteAdministrador = [authenticate, authorize(PerfilAcesso.ADMINISTRADOR)]

// TL15 — painel administrativo, montado em /admin/painel.
export const painelRoutes = Router()
painelRoutes.get('/', somenteAdministrador, getPainel)

// Seção 2.3 — auditoria dos acessos sensíveis, montada em /admin/auditoria.
export const auditoriaRoutes = Router()
auditoriaRoutes.get('/', somenteAdministrador, getAuditoria)
