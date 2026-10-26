import { prisma } from '../lib/prisma.js'
import { signToken } from '../lib/jwt.js'
import { gerarHashSenha, conferirSenha } from '../lib/senha.js'
import {
  gerarResetToken,
  hashResetToken,
  RESET_TOKEN_VALIDADE_MS,
} from '../lib/resetToken.js'
import { criarIdentidadeLongitudinal } from './identidadeLongitudinal.service.js'
import { enviarEmailRecuperacaoSenha } from './email.service.js'
import { env } from '../config/env.js'
import { PerfilAcesso } from '../constants/perfilAcesso.js'
import { conflict, forbidden, unauthorized } from '../errors/app-error.js'
import type { Usuario } from '../generated/prisma/client.js'
import type {
  RegisterInput,
  LoginInput,
  ForgotPasswordInput,
  ResetPasswordInput,
} from '../schemas/auth.schemas.js'

// Representação de um usuário 
export interface UsuarioPublico {
  id: string
  nomeCompleto: string
  email: string
  perfilAcesso: string
}

function paraPublico(usuario: Usuario): UsuarioPublico {
  return {
    id: usuario.id,
    nomeCompleto: usuario.nomeCompleto,
    email: usuario.email,
    perfilAcesso: usuario.perfilAcesso,
  }
}

function ehErroDeUnicidade(error: unknown): error is { code: string } {
  return typeof error === 'object' && error !== null && 'code' in error
}

function emitirToken(usuario: Usuario) {
  return signToken({
    sub: usuario.id,
    perfilAcesso: usuario.perfilAcesso,
    ver: usuario.versaoToken,
  })
}

// RF01/RF02: cria conta, perfil de participante

export async function registrarParticipante(input: RegisterInput) {
  // Checagem prévia para informar qual campo já existe. Com o adapter-pg o
  // erro P2002 nem sempre diz qual restrição falhou.
  const [emailEmUso, cpfEmUso] = await Promise.all([
    prisma.usuario.findUnique({ where: { email: input.email }, select: { id: true } }),
    prisma.participante.findUnique({ where: { cpf: input.cpf }, select: { usuarioId: true } }),
  ])
  if (emailEmUso) throw conflict('Já existe um cadastro com este e-mail.')
  if (cpfEmUso) throw conflict('Já existe um cadastro com este CPF.')

  const senhaHash = await gerarHashSenha(input.senha)

  try {
    const usuario = await prisma.$transaction(async (tx) => {
      const criado = await tx.usuario.create({
        data: {
          nomeCompleto: input.nomeCompleto,
          email: input.email,
          senhaHash,
          perfilAcesso: PerfilAcesso.PARTICIPANTE,
          participante: {
            create: {
              cpf: input.cpf,
              categoria: input.categoria,
              estado: input.estado,
              municipio: input.municipio,
              telefone: input.telefone,
              consentimentoPrivacidade: input.consentimentoPrivacidade,
              instituicao: input.instituicao,
              redeEnsino: input.redeEnsino,
              nivelAtuacao: input.nivelAtuacao,
              nivelEnsino: input.nivelEnsino,
              tempoExperiencia: input.tempoExperiencia,
              perfilComunidade: input.perfilComunidade,
              contextoLivre: input.contextoLivre,
            },
          },
        },
      })

      // Pseudônimo que separa os dados de pesquisa dos dados pessoais.
      await criarIdentidadeLongitudinal(criado.id, tx)

      return criado
    })

    return { usuario: paraPublico(usuario), token: emitirToken(usuario) }
  } catch (error) {
    // Dois cadastros simultâneos com os mesmos dados passam pela checagem prévia;
    // a restrição única do banco barra o segundo.
    if (ehErroDeUnicidade(error) && error.code === 'P2002') {
      throw conflict('Já existe um cadastro com este e-mail ou CPF.')
    }
    throw error
  }
}

// RF02 - autentica por e-mail e senha e devolve um token de acesso.
export async function autenticar(input: LoginInput) {
  const usuario = await prisma.usuario.findUnique({ where: { email: input.email } })

  const credenciaisInvalidas = unauthorized('E-mail ou senha inválidos.')
  if (!usuario) throw credenciaisInvalidas

  const senhaConfere = await conferirSenha(input.senha, usuario.senhaHash)
  if (!senhaConfere) throw credenciaisInvalidas

  // RF17 — verificado só depois da senha, para não revelar a quem não tem a
  // senha que a conta existe e está bloqueada.
  if (!usuario.ativo) {
    throw forbidden('Conta bloqueada. Procure a administração da plataforma.')
  }

  return { usuario: paraPublico(usuario), token: emitirToken(usuario) }
}

// RF13 - inicia a recuperação de senha. Gera um token de uso único com validade
// Para não revelar quais e-mails existem, o controller sempre responde sucesso
// o token só é retornado quando o e-mail existe (em produção seria enviado por e-mail).
export async function solicitarResetSenha(input: ForgotPasswordInput) {
  const usuario = await prisma.usuario.findUnique({ where: { email: input.email } })
  // Conta bloqueada recebe a mesma resposta neutra de um e-mail inexistente.
  if (!usuario || !usuario.ativo) return { token: null }

  const { token, tokenHash } = gerarResetToken()
  await prisma.usuario.update({
    where: { id: usuario.id },
    data: {
      resetTokenHash: tokenHash,
      resetTokenExpiraEm: new Date(Date.now() + RESET_TOKEN_VALIDADE_MS),
    },
  })

  // Envia o link por e-mail (quando o SMTP está configurado).
  await enviarEmailRecuperacaoSenha(usuario.email, token)

  // Só em desenvolvimento declarado e sem SMTP o token volta na resposta, para
  // viabilizar o teste local. Em qualquer outro caso, nada sensível é devolvido.
  return { token: env.ehDesenvolvimento && !env.emailConfigurado ? token : null }
}

// RF13 - conclui a recuperação: valida o token, troca a senha e invalida o token.
// Incrementar versaoToken derruba as sessões abertas antes da troca de senha.
export async function redefinirSenha(input: ResetPasswordInput) {
  const tokenHash = hashResetToken(input.token)
  const usuario = await prisma.usuario.findFirst({
    where: {
      resetTokenHash: tokenHash,
      resetTokenExpiraEm: { gt: new Date() },
      ativo: true,
    },
  })

  if (!usuario) throw unauthorized('Token de recuperação inválido ou expirado.')

  const senhaHash = await gerarHashSenha(input.novaSenha)
  await prisma.usuario.update({
    where: { id: usuario.id },
    data: {
      senhaHash,
      resetTokenHash: null,
      resetTokenExpiraEm: null,
      versaoToken: { increment: 1 },
    },
  })
}
