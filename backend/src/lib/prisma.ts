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

// RNF07 — o bcryptjs é JavaScript puro, então o hash de senha ocupa o event loop
// em vez de uma thread separada. Com dezenas de cadastros simultâneos os hashes se
// enfileiram, e transações que outras requisições já tinham aberto estouram o
// limite padrão do Prisma com P2028.
//
// Esperar mais não desbloqueia o processo mais cedo: só prolonga o tempo em que a
// conexão fica presa a uma transação parada, o que aproxima o pool do esgotamento.
// Por isso os limites maiores valem apenas no cenário de carga (carga/servidor.ts),
// que define PRISMA_TRANSACTION_TIMEOUT_MS. Sem ela, vale o padrão do Prisma.
// A espera por uma conexão é dois terços do limite total, mantendo a proporção
// entre os padrões do Prisma (2 s de espera para 5 s de transação).
const PROPORCAO_ESPERA = 2 / 3

const limiteTransacaoMs = Number(process.env.PRISMA_TRANSACTION_TIMEOUT_MS)
const transactionOptions =
  Number.isFinite(limiteTransacaoMs) && limiteTransacaoMs > 0
    ? {
        maxWait: Math.round(limiteTransacaoMs * PROPORCAO_ESPERA),
        timeout: limiteTransacaoMs,
      }
    : undefined

export const prisma = new PrismaClient({
  adapter,
  ...(transactionOptions ? { transactionOptions } : {}),
})
