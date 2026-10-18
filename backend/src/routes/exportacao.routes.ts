import { Router } from 'express'
import { authenticate } from '../middlewares/authenticate.js'
import { authorize } from '../middlewares/authorize.js'
import { PerfilAcesso } from '../constants/perfilAcesso.js'
import { getExportacao } from '../controllers/exportacao.controller.js'

export const exportacaoRoutes = Router()

// RF11/RF17 — exportação de dados de pesquisa: exclusiva do administrador.
exportacaoRoutes.use(authenticate, authorize(PerfilAcesso.ADMINISTRADOR))

// GET /admin/exportacoes/:conjunto?formato=csv|json&micromoduloId=&de=&ate=
exportacaoRoutes.get('/:conjunto', getExportacao)
