import { Router } from 'express'
import { authenticate } from '../middlewares/authenticate.js'
import { authorize } from '../middlewares/authorize.js'
import { exigirAutoria } from '../middlewares/exigirAutoria.js'
import { validate } from '../middlewares/validate.js'
import { PerfilAcesso } from '../constants/perfilAcesso.js'
import { questaoSchema } from '../schemas/questao.schemas.js'
import {
  getQuestoes,
  getQuestao,
  postQuestao,
  putQuestao,
  deleteQuestao,
} from '../controllers/questao.controller.js'

// Montado em /micromodulos/:micromoduloId/questoes; mergeParams expõe o micromoduloId.
export const questaoRoutes = Router({ mergeParams: true })

// O banco de questões traz o gabarito, por isso até a consulta é restrita a
// autores e administradores. O participante recebe as questões pelo fluxo do
// diagnóstico e da avaliação final, sem a indicação da alternativa correta.
questaoRoutes.use(authenticate, authorize(PerfilAcesso.AUTOR, PerfilAcesso.ADMINISTRADOR))

// RF22 — alterações: apenas os autores do micromódulo ou um administrador.
const podeEditar = exigirAutoria('micromoduloId')

questaoRoutes.get('/', getQuestoes)
questaoRoutes.post('/', podeEditar, validate(questaoSchema), postQuestao)
questaoRoutes.get('/:questaoId', getQuestao)
questaoRoutes.put('/:questaoId', podeEditar, validate(questaoSchema), putQuestao)
questaoRoutes.delete('/:questaoId', podeEditar, deleteQuestao)
