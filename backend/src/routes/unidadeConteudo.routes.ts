import { Router } from 'express'
import { authenticate } from '../middlewares/authenticate.js'
import { authorize } from '../middlewares/authorize.js'
import { exigirAutoria } from '../middlewares/exigirAutoria.js'
import { validate } from '../middlewares/validate.js'
import { PerfilAcesso } from '../constants/perfilAcesso.js'
import {
  criarUnidadeSchema,
  atualizarUnidadeSchema,
  reordenarUnidadesSchema,
} from '../schemas/unidadeConteudo.schemas.js'
import {
  getUnidades,
  getUnidade,
  postUnidade,
  patchUnidade,
  putOrdemUnidades,
  deleteUnidade,
} from '../controllers/unidadeConteudo.controller.js'

// Montado em /micromodulos/:micromoduloId/unidades; mergeParams expõe o micromoduloId.
export const unidadeConteudoRoutes = Router({ mergeParams: true })

// Consulta: qualquer usuário autenticado (o participante só acessa micromódulos publicados).
unidadeConteudoRoutes.use(authenticate)

// RF12/RF22 — criação e manutenção do conteúdo: autores do micromódulo e administradores.
const podeEditar = [
  authorize(PerfilAcesso.AUTOR, PerfilAcesso.ADMINISTRADOR),
  exigirAutoria('micromoduloId'),
]

unidadeConteudoRoutes.get('/', getUnidades)
unidadeConteudoRoutes.post('/', podeEditar, validate(criarUnidadeSchema), postUnidade)
unidadeConteudoRoutes.put('/ordem', podeEditar, validate(reordenarUnidadesSchema), putOrdemUnidades)
unidadeConteudoRoutes.get('/:unidadeId', getUnidade)
unidadeConteudoRoutes.patch('/:unidadeId', podeEditar, validate(atualizarUnidadeSchema), patchUnidade)
unidadeConteudoRoutes.delete('/:unidadeId', podeEditar, deleteUnidade)
