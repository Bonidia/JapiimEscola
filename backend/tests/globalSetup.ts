import { execSync } from 'node:child_process'
import pg from 'pg'
import { urlDoBancoDeTeste } from './bancoDeTeste.js'

// Executado uma vez antes de todos os testes: cria o banco de teste, se ainda não
// existir, e aplica as migrations nele.
export default async function prepararBancoDeTeste() {
  const url = urlDoBancoDeTeste()
  const nome = decodeURIComponent(new URL(url).pathname.slice(1))

  const servidor = new URL(url)
  servidor.pathname = '/postgres'
  const cliente = new pg.Client({ connectionString: servidor.toString() })
  await cliente.connect()
  try {
    const { rowCount } = await cliente.query('SELECT 1 FROM pg_database WHERE datname = $1', [nome])
    if (!rowCount) await cliente.query(`CREATE DATABASE "${nome.replaceAll('"', '""')}"`)
  } finally {
    await cliente.end()
  }

  execSync('npx prisma migrate deploy --config prisma7.config.ts', {
    env: { ...process.env, DATABASE_URL: url },
    stdio: 'pipe',
  })
}
