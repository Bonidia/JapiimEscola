import { Router } from 'express'
import { authenticate } from '../middlewares/authenticate.js'
import { authorize } from '../middlewares/authorize.js'
import { validate } from '../middlewares/validate.js'
import { PerfilAcesso } from '../constants/perfilAcesso.js'
import {
  alterarPerfilSchema,
  alterarSituacaoSchema,
  convidarUsuarioSchema,
} from '../schemas/adminUsuario.schemas.js'
import {
  getUsuarios,
  getUsuario,
  patchPerfilUsuario,
  patchSituacaoUsuario,
  postConvite,
} from '../controllers/adminUsuario.controller.js'

export const adminUsuarioRoutes = Router()

// RF17 — gestão de contas e permissões: exclusiva do administrador.
adminUsuarioRoutes.use(authenticate, authorize(PerfilAcesso.ADMINISTRADOR))

adminUsuarioRoutes.get('/', getUsuarios)
adminUsuarioRoutes.post('/convites', validate(convidarUsuarioSchema), postConvite)
adminUsuarioRoutes.get('/:id', getUsuario)
adminUsuarioRoutes.patch('/:id/perfil', validate(alterarPerfilSchema), patchPerfilUsuario)
adminUsuarioRoutes.patch('/:id/situacao', validate(alterarSituacaoSchema), patchSituacaoUsuario)
