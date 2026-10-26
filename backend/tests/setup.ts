import { afterAll, beforeAll, beforeEach } from 'vitest'
import { urlDoBancoDeTeste } from './bancoDeTeste.js'

// Precisa vir antes de qualquer import que carregue o Prisma.
process.env.DATABASE_URL = urlDoBancoDeTeste()

const { iniciarApi, encerrarApi } = await import('./helpers/api.js')
const { limparBanco } = await import('./helpers/banco.js')

beforeAll(iniciarApi)
afterAll(encerrarApi)
beforeEach(limparBanco)
