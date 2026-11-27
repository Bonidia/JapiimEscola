import { urlDoBancoDeCarga } from './bancoDeCarga.js'

// RNF07 — sobe a API apontada para o banco de carga.
process.env.DATABASE_URL = urlDoBancoDeCarga()

// Os limites de transação são os de produção (padrão do Prisma), para o resultado
// valer para a aplicação real. No teste de pico, com 50 cadastros no mesmo instante,
// os hashes do bcryptjs ocupam o event loop e parte dos cadastros falha com P2028;
// esse limite está registrado em docs/teste-carga.md. Para medir o pico com limites
// maiores, suba o servidor com PRISMA_TRANSACTION_TIMEOUT_MS=15000.

// Todos os participantes virtuais saem do mesmo IP, e cada um faz cadastro e login.
// O limite por IP das rotas de autenticação (RNF05) é feito para barrar força bruta
// de um mesmo cliente, não para simular 50 pessoas: aqui ele passa a comportar o
// cenário. Em produção, cada participante tem o próprio IP e o limite padrão vale.
process.env.RATE_LIMIT_AUTH_MAX ??= '1000'

await import('../src/server.js')
