import { randomBytes } from 'node:crypto'
import QRCode from 'qrcode'
import { env } from '../config/env.js'

// Código de validação público e único do certificado (ex.: JAP-9F3A1C7B2D4E5061).
export function gerarCodigoValidacao(): string {
  return `JAP-${randomBytes(8).toString('hex').toUpperCase()}`
}

// URL pública de validação (o verificador abre e confere a autenticidade).
export function montarUrlValidacao(codigo: string): string {
  return `${env.appUrl}/certificados/validar/${codigo}`
}

// QR code (PNG em data URL) apontando para a URL de validação.
export function gerarQrCode(url: string): Promise<string> {
  return QRCode.toDataURL(url, { margin: 1, width: 240 })
}
