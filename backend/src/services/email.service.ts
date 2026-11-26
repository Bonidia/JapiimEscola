import { enviarEmail } from '../lib/mailer.js'
import { env } from '../config/env.js'
import { CONVITE_VALIDADE_DIAS } from '../lib/resetToken.js'

// RF13 — envia o e-mail de recuperação de senha com o link contendo o token.
// Retorna true se o e-mail foi efetivamente enviado (SMTP configurado).
export async function enviarEmailRecuperacaoSenha(
  destinatario: string,
  token: string,
): Promise<boolean> {
  const link = `${env.appUrl}/redefinir-senha?token=${token}`

  const html = `
    <p>Olá,</p>
    <p>Recebemos um pedido para redefinir a senha da sua conta no <strong>Japiim Educadores</strong>.</p>
    <p>Para criar uma nova senha, clique no link abaixo (válido por 1 hora):</p>
    <p><a href="${link}">Redefinir minha senha</a></p>
    <p>Se você não solicitou isso, pode ignorar este e-mail com segurança.</p>
  `

  const texto =
    `Recebemos um pedido para redefinir a senha da sua conta no Japiim Educadores.\n` +
    `Acesse o link a seguir (válido por 1 hora): ${link}\n` +
    `Se você não solicitou isso, ignore este e-mail.`

  return enviarEmail({
    para: destinatario,
    assunto: 'Recuperação de senha — Japiim Educadores',
    html,
    texto,
  })
}

// RF17 — convite de autor ou administrador: o link leva à mesma tela de
// redefinição de senha, onde a pessoa cria a senha da conta.
export async function enviarEmailConvite(
  destinatario: string,
  nome: string,
  token: string,
): Promise<boolean> {
  const link = `${env.appUrl}/redefinir-senha?token=${token}`

  const html = `
    <p>Olá, ${escaparHtml(nome)},</p>
    <p>Você foi convidado(a) para colaborar no <strong>Japiim Educadores</strong>.</p>
    <p>Para ativar o acesso, crie sua senha pelo link abaixo (válido por ${CONVITE_VALIDADE_DIAS} dias):</p>
    <p><a href="${link}">Criar minha senha</a></p>
    <p>Se você não esperava este convite, pode ignorar este e-mail.</p>
  `

  const texto =
    `Olá, ${nome}. Você foi convidado(a) para colaborar no Japiim Educadores.\n` +
    `Crie sua senha pelo link a seguir (válido por ${CONVITE_VALIDADE_DIAS} dias): ${link}\n` +
    `Se você não esperava este convite, ignore este e-mail.`

  return enviarEmail({
    para: destinatario,
    assunto: 'Convite para o Japiim Educadores',
    html,
    texto,
  })
}

// O nome é digitado pelo administrador e entra no HTML do e-mail.
function escaparHtml(texto: string) {
  return texto
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}
