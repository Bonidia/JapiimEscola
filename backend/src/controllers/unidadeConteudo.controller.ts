import type { Request, Response } from 'express'
import { micromoduloParamSchema, unidadeParamSchema } from '../schemas/unidadeConteudo.schemas.js'
import {
  listarUnidades,
  buscarUnidade,
  criarUnidade,
  atualizarUnidade,
  reordenarUnidades,
  removerUnidade,
  conteudoBloqueadoPeloDiagnostico,
} from '../services/unidadeConteudo.service.js'
import { forbidden } from '../errors/app-error.js'
import { garantirMicromoduloVisivel, registrarEdicao } from '../services/editorial.service.js'

// Os parâmetros de rota são validados aqui; um ZodError segue para o errorHandler (422).
// request.user é garantido pelo middleware authenticate. As alterações entram no
// histórico editorial do micromódulo (RF22).

// RF03 — o participante só lê as unidades depois do diagnóstico.
async function garantirConteudoLiberado(request: Request, micromoduloId: string) {
  const { id, perfilAcesso } = request.user!
  await garantirMicromoduloVisivel(micromoduloId, perfilAcesso)
  if (await conteudoBloqueadoPeloDiagnostico(id, perfilAcesso, micromoduloId)) {
    throw forbidden('Realize o diagnóstico do micromódulo antes de acessar o conteúdo.')
  }
}

export async function getUnidades(request: Request, response: Response) {
  const { micromoduloId } = micromoduloParamSchema.parse(request.params)
  await garantirConteudoLiberado(request, micromoduloId)
  const unidades = await listarUnidades(micromoduloId)
  response.status(200).json(unidades)
}

export async function getUnidade(request: Request, response: Response) {
  const { micromoduloId, unidadeId } = unidadeParamSchema.parse(request.params)
  await garantirConteudoLiberado(request, micromoduloId)
  const unidade = await buscarUnidade(micromoduloId, unidadeId)
  response.status(200).json(unidade)
}

export async function postUnidade(request: Request, response: Response) {
  const { micromoduloId } = micromoduloParamSchema.parse(request.params)
  const unidade = await criarUnidade(micromoduloId, request.body)
  await registrarEdicao(
    micromoduloId,
    request.user!.id,
    `Unidade de conteúdo ${unidade.ordem} criada.`,
  )
  response.status(201).json(unidade)
}

export async function patchUnidade(request: Request, response: Response) {
  const { micromoduloId, unidadeId } = unidadeParamSchema.parse(request.params)
  const unidade = await atualizarUnidade(micromoduloId, unidadeId, request.body)
  await registrarEdicao(
    micromoduloId,
    request.user!.id,
    `Unidade de conteúdo ${unidade.ordem} alterada.`,
  )
  response.status(200).json(unidade)
}

export async function putOrdemUnidades(request: Request, response: Response) {
  const { micromoduloId } = micromoduloParamSchema.parse(request.params)
  const unidades = await reordenarUnidades(micromoduloId, request.body.unidadeIds)
  await registrarEdicao(micromoduloId, request.user!.id, 'Unidades de conteúdo reordenadas.')
  response.status(200).json(unidades)
}

export async function deleteUnidade(request: Request, response: Response) {
  const { micromoduloId, unidadeId } = unidadeParamSchema.parse(request.params)
  await removerUnidade(micromoduloId, unidadeId)
  await registrarEdicao(micromoduloId, request.user!.id, 'Unidade de conteúdo removida.')
  response.status(204).send()
}
