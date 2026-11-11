import { fileURLToPath } from 'node:url'
import dotenv from 'dotenv'

dotenv.config({ path: fileURLToPath(new URL('../../.env', import.meta.url)), quiet: true })

// O teste de carga nunca usa o banco de desenvolvimento: usa CARGA_DATABASE_URL ou,
// na falta dela, o mesmo servidor do DATABASE_URL com o sufixo _carga no nome do banco.
export function urlDoBancoDeCarga() {
  const definida = process.env.CARGA_DATABASE_URL
  const base = process.env.DATABASE_URL
  if (!definida && !base) throw new Error('Defina DATABASE_URL ou CARGA_DATABASE_URL no .env.')

  const url = new URL(definida ?? base!)
  if (!definida) url.pathname = `${url.pathname}_carga`

  // Proteção: a preparação apaga todos os dados do banco.
  if (!url.pathname.endsWith('_carga')) {
    throw new Error('O nome do banco de carga precisa terminar em _carga.')
  }
  return url.toString()
}
