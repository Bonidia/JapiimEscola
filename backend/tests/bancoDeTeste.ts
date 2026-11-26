import { fileURLToPath } from 'node:url'
import dotenv from 'dotenv'

dotenv.config({ path: fileURLToPath(new URL('../../.env', import.meta.url)), quiet: true })

// Os testes nunca usam o banco de desenvolvimento: usam TEST_DATABASE_URL ou, na
// falta dela, o mesmo servidor do DATABASE_URL com o sufixo _test no nome do banco.
export function urlDoBancoDeTeste() {
  const definida = process.env.TEST_DATABASE_URL
  const base = process.env.DATABASE_URL
  if (!definida && !base) throw new Error('Defina DATABASE_URL ou TEST_DATABASE_URL no .env.')

  const url = new URL(definida ?? base!)
  if (!definida) url.pathname = `${url.pathname}_test`

  // Proteção: os testes apagam todos os dados do banco.
  if (!url.pathname.endsWith('_test')) {
    throw new Error('O nome do banco de teste precisa terminar em _test.')
  }
  return url.toString()
}
