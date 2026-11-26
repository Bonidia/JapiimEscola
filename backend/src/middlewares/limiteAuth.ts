import rateLimit from 'express-rate-limit'
import { env } from '../config/env.js'

// RNF05 — as rotas de autenticação são as únicas abertas sem token, e cada
// tentativa custa um hash bcrypt, que ocupa o processo. Sem limite, força bruta
// de senha e enxurrada de pedidos de recuperação derrubam o tempo de resposta de
// toda a API. O limite é por IP e vale para a janela configurada.
// O logout não entra: exige token e não gera hash. O cadastro entra, porque gera.
export const ROTAS_LIMITADAS = [
  '/api/v1/auth/register',
  '/api/v1/auth/login',
  '/api/v1/auth/forgot-password',
  '/api/v1/auth/reset-password',
]

// Criado por aplicação (e não no carregamento do módulo) para que cada instância
// tenha a própria contagem e leia o ambiente vigente.
export function limiteAuth() {
  const { janelaMs, max } = env.limiteAuth

  return rateLimit({
    windowMs: janelaMs,
    limit: max,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    // Mesmo formato do errorHandler, para o front tratar como qualquer outro erro.
    message: { message: 'Muitas tentativas. Tente novamente em alguns minutos.' },
  })
}
