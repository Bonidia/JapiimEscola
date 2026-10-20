import { enviarEmail } from '../lib/mailer.js'
import { env } from '../config/env.js'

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
