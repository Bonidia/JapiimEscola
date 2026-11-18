import { urlDoBancoDeCarga } from './bancoDeCarga.js'

// RNF07 — sobe a API apontada para o banco de carga.
process.env.DATABASE_URL = urlDoBancoDeCarga()
await import('../src/server.js')
