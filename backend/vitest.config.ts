import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    // Cria o banco de teste (se preciso) e aplica as migrations uma vez.
    globalSetup: ['tests/globalSetup.ts'],
    // Aponta o Prisma para o banco de teste, sobe a API e limpa o banco antes de cada teste.
    setupFiles: ['tests/setup.ts'],
    // Os arquivos compartilham o mesmo banco, então rodam um de cada vez.
    fileParallelism: false,
    // Mesmo comportamento do ambiente local: sem SMTP, o token de recuperação e o
    // de convite voltam na resposta, o que permite testar esses fluxos.
    // O limite por IP das rotas de autenticação fica alto na suíte: os testes
    // criam muitas contas e fazem muitos logins. O limite em si tem teste próprio,
    // que sobe uma instância da API com o valor baixo.
    env: { NODE_ENV: 'development', SMTP_HOST: '', RATE_LIMIT_AUTH_MAX: '100000' },
    testTimeout: 20_000,
    hookTimeout: 120_000,
  },
})
