import { Router } from 'express'
import { authenticate } from '../middlewares/authenticate.js'
import { authorize } from '../middlewares/authorize.js'
import { validate } from '../middlewares/validate.js'
import { PerfilAcesso } from '../constants/perfilAcesso.js'
import { alterarPerfilSchema } from '../schemas/adminUsuario.schemas.js'
import {
  getUsuarios,
  getUsuario,
  patchPerfilUsuario,
} from '../controllers/adminUsuario.controller.js'

export const adminUsuarioRoutes = Router()

// RF17 — gestão de contas e permissões: exclusiva do administrador.
adminUsuarioRoutes.use(authenticate, authorize(PerfilAcesso.ADMINISTRADOR))

adminUsuarioRoutes.get('/', getUsuarios)
adminUsuarioRoutes.get('/:id', getUsuario)
adminUsuarioRoutes.patch('/:id/perfil', validate(alterarPerfilSchema), patchPerfilUsuario)
