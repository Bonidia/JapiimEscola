import { fileURLToPath } from 'node:url'
import dotenv from 'dotenv'
import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '../generated/prisma/client.js'

dotenv.config({
  path: fileURLToPath(new URL('../../../.env', import.meta.url)),
})

const connectionString = process.env.DATABASE_URL

if (!connectionString) {
  throw new Error('DATABASE_URL não está definida.')
}

const adapter = new PrismaPg({
  connectionString,
})

// RNF07 — sob carga, o hash de senhas (bcrypt) ocupa o processo e as transações
// esperam mais por uma conexão. O padrão do Prisma (2 s para começar e 5 s para
// concluir) fazia cadastros simultâneos falharem com P2028; estes limites absorvem
// o pico do cenário de 50 acessos sem esconder transações travadas.
export const prisma = new PrismaClient({
  adapter,
  transactionOptions: { maxWait: 10_000, timeout: 15_000 },
})
