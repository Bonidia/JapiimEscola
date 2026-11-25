import { urlDoBancoDeCarga } from './bancoDeCarga.js'

// RNF07 — sobe a API apontada para o banco de carga.
process.env.DATABASE_URL = urlDoBancoDeCarga()

// Com 50 cadastros simultâneos, os hashes do bcryptjs ocupam o event loop por
// vários segundos somados, e transações abertas por outras requisições estouram o
// limite padrão do Prisma com P2028. O limite maior vale só aqui: em produção,
// prolongar a espera apenas segura a conexão por mais tempo. A causa real é o
// hash ocupar o processo, e está registrada como pendência em docs/teste-carga.md.
process.env.PRISMA_TRANSACTION_TIMEOUT_MS ??= '15000'

// Todos os participantes virtuais saem do mesmo IP, e cada um faz cadastro e login.
// O limite por IP das rotas de autenticação (RNF05) é feito para barrar força bruta
// de um mesmo cliente, não para simular 50 pessoas: aqui ele passa a comportar o
// cenário. Em produção, cada participante tem o próprio IP e o limite padrão vale.
process.env.RATE_LIMIT_AUTH_MAX ??= '1000'

await import('../src/server.js')
