import { execSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import pg from 'pg'
import { urlDoBancoDeCarga } from './bancoDeCarga.js'

// RNF07 — prepara o banco de carga: cria o banco se precisar, aplica as migrations,
// apaga os dados e publica uma formação com um micromódulo completo (unidades,
// questões, diagnóstico, avaliação final e atividade). Os participantes não são
// criados aqui: o cadastro faz parte do fluxo medido.

const url = urlDoBancoDeCarga()
process.env.DATABASE_URL = url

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

const { prisma } = await import('../src/lib/prisma.js')

const tabelas = await prisma.$queryRaw<{ tablename: string }[]>`
  SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`
await prisma.$executeRawUnsafe(
  `TRUNCATE ${tabelas.map((t) => `"${t.tablename}"`).join(', ')} CASCADE`,
)

const TOTAL_UNIDADES = 4
const TOTAL_QUESTOES = 5

const micromodulo = await prisma.micromodulo.create({
  data: {
    titulo: 'Micromódulo do teste de carga',
    duracaoEstimadaMinutos: 15,
    status: 'PUBLICADO',
    unidadesConteudo: {
      create: Array.from({ length: TOTAL_UNIDADES }, (_, i) => ({
        tipoConteudo: 'TEXTO',
        ordem: i + 1,
        conteudoTexto: `Conteúdo da unidade ${i + 1}.`,
      })),
    },
    avaliacoes: { create: [{ tipo: 'DIAGNOSTICO' }, { tipo: 'AVALIACAO_FINAL' }] },
    // Mesmo formato da atividade da formação piloto: duas perguntas de escolha única,
    // cada uma com quatro alternativas, gabarito e feedback.
    atividade: {
      create: {
        enunciado: 'Uma professora quer usar IA para planejar uma aula.',
        mensagemConclusao: 'Atividade concluída.',
        perguntas: {
          create: [1, 2].map((ordem) => ({
            ordem,
            enunciado: `Pergunta ${ordem} da atividade`,
            alternativas: {
              create: ['A', 'B', 'C', 'D'].map((letra) => ({
                texto: `Alternativa ${letra}`,
                isCorreta: letra === 'A',
                feedback: `Feedback da alternativa ${letra}.`,
              })),
            },
          })),
        },
      },
    },
  },
})

const gabarito: Record<string, string> = {}
for (let i = 1; i <= TOTAL_QUESTOES; i++) {
  const questao = await prisma.questao.create({
    data: {
      micromoduloId: micromodulo.id,
      enunciado: `Questão ${i}`,
      alternativas: {
        create: [
          { texto: 'Alternativa correta', isCorreta: true },
          { texto: 'Alternativa errada A', isCorreta: false },
          { texto: 'Alternativa errada B', isCorreta: false },
          { texto: 'Alternativa errada C', isCorreta: false },
        ],
      },
    },
    include: { alternativas: true },
  })
  gabarito[questao.id] = questao.alternativas.find((a) => a.isCorreta)!.id
}

const formacao = await prisma.formacao.create({
  data: {
    titulo: 'Formação do teste de carga',
    status: 'PUBLICADO',
    micromodulos: { create: { micromoduloId: micromodulo.id, ordem: 1 } },
  },
})

// O gabarito permite que os participantes virtuais sejam aprovados e emitam o certificado.
writeFileSync(
  new URL('./.cenario.json', import.meta.url),
  JSON.stringify({ formacaoId: formacao.id, micromoduloId: micromodulo.id, gabarito }, null, 2),
)

await prisma.$disconnect()
console.log(
  `Banco de carga pronto (${nome}): 1 formação, 1 micromódulo, ${TOTAL_UNIDADES} unidades, ${TOTAL_QUESTOES} questões e atividade.`,
)
