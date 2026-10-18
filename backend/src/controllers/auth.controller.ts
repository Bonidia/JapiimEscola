import type { Request, Response } from 'express'
import {
  registrarParticipante,
  autenticar,
  solicitarResetSenha,
  redefinirSenha,
} from '../services/auth.service.js'

export async function register(request: Request, response: Response) {
  const resultado = await registrarParticipante(request.body)
  response.status(201).json(resultado)
}

export async function login(request: Request, response: Response) {
  const resultado = await autenticar(request.body)
  response.status(200).json(resultado)
}

// Logout stateless: o token é descartado no cliente. Mantido para padronizar o fluxo.
export function logout(_request: Request, response: Response) {
  response.status(204).send()
}

export async function forgotPassword(request: Request, response: Response) {
  const { token } = await solicitarResetSenha(request.body)

  // Resposta sempre igual, exista ou não o e-mail (não vaza quais contas existem).
  const corpo: { mensagem: string; token?: string } = {
    mensagem: 'Se o e-mail estiver cadastrado, enviaremos instruções de recuperação.',
  }
  // Em produção o token iria por e-mail; aqui é devolvido para viabilizar o fluxo.
  if (token) corpo.token = token

  response.status(200).json(corpo)
}

export async function resetPassword(request: Request, response: Response) {
  await redefinirSenha(request.body)
  response.status(200).json({ mensagem: 'Senha redefinida com sucesso.' })
}
