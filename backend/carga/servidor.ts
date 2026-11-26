import { urlDoBancoDeCarga } from './bancoDeCarga.js'

// RNF07 — sobe a API apontada para o banco de carga.
process.env.DATABASE_URL = urlDoBancoDeCarga()

// Com 50 cadastros simultâneos, os hashes do bcryptjs ocupam o event loop por
// vários segundos somados, e transações abertas por outras requisições estouram o
// limite padrão do Prisma com P2028. O limite maior vale só aqui: em produção,
// prolongar a espera apenas segura a conexão por mais tempo. A causa real é o
// hash ocupar o processo, e está registrada como pendência em docs/teste-carga.md.
process.env.PRISMA_TRANSACTION_TIMEOUT_MS ??= '15000'

await import('../src/server.js')
