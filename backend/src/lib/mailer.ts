import nodemailer, { type Transporter } from 'nodemailer'
import { env } from '../config/env.js'

export interface EmailParams {
  para: string
  assunto: string
  html: string
  texto?: string
}

let transporter: Transporter | null = null

// Cria (uma vez) o transporte SMTP a partir das variáveis de ambiente.
// Retorna null quando o SMTP não está configurado.
function obterTransporte(): Transporter | null {
  if (!env.emailConfigurado) return null
  if (transporter) return transporter

  const { host, port, secure, user, pass } = env.smtp
  transporter = nodemailer.createTransport({
    host,
    port,
    secure,
    auth: { user, pass },
  })
  return transporter
}

// Envia um e-mail. Se o SMTP não estiver configurado (ambiente de dev sem
// credenciais), apenas registra no console e não falha o fluxo.
export async function enviarEmail(params: EmailParams): Promise<boolean> {
  const transporte = obterTransporte()

  if (!transporte) {
    console.warn(
      `[mailer] SMTP não configurado — e-mail para ${params.para} não enviado ("${params.assunto}").`,
    )
    return false
  }

  const { fromName, fromEmail } = env.smtp
  try {
    await transporte.sendMail({
      from: `"${fromName}" <${fromEmail}>`,
      to: params.para,
      subject: params.assunto,
      html: params.html,
      text: params.texto,
    })
    return true
  } catch (error) {
    // Não propaga o erro: evita derrubar o fluxo (ex.: recuperação de senha
    // precisa responder de forma neutra, mesmo se o envio falhar).
    console.error(`[mailer] falha ao enviar e-mail para ${params.para}:`, error)
    return false
  }
}
