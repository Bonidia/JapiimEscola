import type { Request, Response } from 'express'
import {
  buscarPerfil,
  atualizarPerfil,
  concluirOrientacaoPrimeiroAcesso,
  listarProgresso,
  listarCertificados,
  removerConta,
} from '../services/me.service.js'

// O middleware authenticate garante request.user; o '!' apenas afirma isso ao TS.
export async function getMe(request: Request, response: Response) {
  const perfil = await buscarPerfil(request.user!.id)
  response.status(200).json(perfil)
}

export async function patchMe(request: Request, response: Response) {
  const perfil = await atualizarPerfil(request.user!.id, request.body)
  response.status(200).json(perfil)
}

export async function deleteMe(request: Request, response: Response) {
  await removerConta(request.user!.id)
  response.status(204).send()
}

export async function concluirOrientacao(request: Request, response: Response) {
  await concluirOrientacaoPrimeiroAcesso(request.user!.id)
  response.status(200).json({ mensagem: 'Orientações de primeiro acesso concluídas.' })
}

export async function getMeuProgresso(request: Request, response: Response) {
  const progresso = await listarProgresso(request.user!.id)
  response.status(200).json(progresso)
}

export async function getMeusCertificados(request: Request, response: Response) {
  const certificados = await listarCertificados(request.user!.id)
  response.status(200).json(certificados)
}
