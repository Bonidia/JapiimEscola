import type { Request, Response } from 'express'
import { PerfilAcesso } from '../constants/perfilAcesso.js'
import { atividadeParamSchema } from '../schemas/atividade.schemas.js'
import {
  obterAtividade,
  obterAtividadeParaEdicao,
  responderAtividade,
  salvarAtividade,
  removerAtividade,
} from '../services/atividade.service.js'
import { garantirPodeEditarMicromodulo, registrarEdicao } from '../services/editorial.service.js'

// O participante recebe a atividade da sua jornada; os autores do micromódulo e
// os administradores, a de edição (os demais autores recebem 403).
export async function getAtividade(request: Request, response: Response) {
  const { micromoduloId } = atividadeParamSchema.parse(request.params)
  if (request.user!.perfilAcesso === PerfilAcesso.PARTICIPANTE) {
    response.status(200).json(await obterAtividade(request.user!.id, micromoduloId))
    return
  }

  await garantirPodeEditarMicromodulo(request.user!, micromoduloId)
  response.status(200).json(await obterAtividadeParaEdicao(micromoduloId))
}

export async function postRespostaAtividade(request: Request, response: Response) {
  const { micromoduloId } = atividadeParamSchema.parse(request.params)
  const resultado = await responderAtividade(request.user!.id, micromoduloId, request.body)
  response.status(resultado.atualizado ? 200 : 201).json(resultado)
}

export async function putAtividade(request: Request, response: Response) {
  const { micromoduloId } = atividadeParamSchema.parse(request.params)
  const { criada, atividade } = await salvarAtividade(micromoduloId, request.body)
  await registrarEdicao(
    micromoduloId,
    request.user!.id,
    criada ? 'Atividade de aprendizagem criada.' : 'Atividade de aprendizagem alterada.',
  )
  response.status(criada ? 201 : 200).json(atividade)
}

export async function deleteAtividade(request: Request, response: Response) {
  const { micromoduloId } = atividadeParamSchema.parse(request.params)
  await removerAtividade(micromoduloId)
  await registrarEdicao(micromoduloId, request.user!.id, 'Atividade de aprendizagem removida.')
  response.status(204).send()
}
