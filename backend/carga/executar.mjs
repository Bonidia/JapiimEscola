import { readFileSync } from 'node:fs'
import { randomBytes } from 'node:crypto'

// RNF07 — cenário de teste de carga: N participantes (50 por padrão) percorrem todo
// o fluxo principal, do cadastro à validação do certificado. No cenário padrão, eles
// chegam ao longo de 30 s (CARGA_CHEGADA_S) e fazem uma pausa aleatória de 1 a 3 s
// antes de cada passo (CARGA_PAUSA_MIN_MS e CARGA_PAUSA_MAX_MS), como o tempo de
// leitura de uma pessoa; a sessão dura mais que a janela de chegada, então todos
// ficam no fluxo ao mesmo tempo. Com CARGA_CHEGADA_S=0 e pausas 0, todos começam no
// mesmo instante (teste de pico). Mede o tempo de resposta de cada passo e quantos
// participantes ficaram no fluxo ao mesmo tempo. O limite de 2 s por passo é uma
// referência proposta pelo grupo: o RNF07 não fixa tempo de resposta.

const BASE = process.env.CARGA_URL ?? 'http://localhost:3000/api/v1'
const USUARIOS = Number(process.env.CARGA_USUARIOS ?? 50)
const LIMITE_P95_MS = Number(process.env.CARGA_LIMITE_P95_MS ?? 2000)
const CHEGADA_MS = Number(process.env.CARGA_CHEGADA_S ?? 30) * 1000
const PAUSA_MIN_MS = Number(process.env.CARGA_PAUSA_MIN_MS ?? 1000)
const PAUSA_MAX_MS = Number(process.env.CARGA_PAUSA_MAX_MS ?? Math.max(PAUSA_MIN_MS, 3000))

const esperar = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

const cenario = JSON.parse(readFileSync(new URL('./.cenario.json', import.meta.url), 'utf-8'))
const { formacaoId, micromoduloId, gabarito } = cenario
const micro = `/micromodulos/${micromoduloId}`

// Senha de teste gerada a cada execução, comum aos participantes virtuais.
const SENHA = `Carga${randomBytes(6).toString('hex')}1`
// Identifica a execução: torna e-mails e CPFs únicos sem precisar limpar o banco.
const EXECUCAO = String(Date.now() % 1e8).padStart(8, '0')

const tempos = new Map()
const falhas = []
let noFluxo = 0
let picoNoFluxo = 0

async function chamar(passo, metodo, caminho, { token, corpo } = {}) {
  // Tempo de leitura antes de cada passo, exceto o primeiro.
  if (PAUSA_MAX_MS > 0 && !passo.startsWith('01')) {
    await esperar(PAUSA_MIN_MS + Math.random() * (PAUSA_MAX_MS - PAUSA_MIN_MS))
  }
  const inicio = performance.now()
  let status = 'erro de rede'
  let json = null
  try {
    const resposta = await fetch(BASE + caminho, {
      method: metodo,
      headers: {
        ...(corpo !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: corpo !== undefined ? JSON.stringify(corpo) : undefined,
    })
    status = resposta.status
    json = await resposta.json().catch(() => null)
  } catch (erro) {
    throw Object.assign(new Error(erro.cause?.code ?? erro.message), { passo, status })
  } finally {
    const lista = tempos.get(passo) ?? []
    lista.push(performance.now() - inicio)
    tempos.set(passo, lista)
  }
  if (typeof status !== 'number' || status >= 300) {
    throw Object.assign(new Error(json?.message ?? String(status)), { passo, status })
  }
  return json
}

async function participante(i) {
  const id = String(i).padStart(3, '0')
  const email = `carga.${EXECUCAO}.${id}@teste.test`

  await chamar('01 cadastro', 'POST', '/auth/register', {
    corpo: {
      nomeCompleto: `Participante de carga ${id}`,
      email,
      senha: SENHA,
      cpf: `${EXECUCAO}${id}`,
      categoria: 'OUTRO',
      estado: 'PR',
      municipio: 'Curitiba',
      contextoLivre: 'Teste de carga',
      consentimentoPrivacidade: true,
    },
  })
  const { token } = await chamar('02 login', 'POST', '/auth/login', {
    corpo: { email, senha: SENHA },
  })
  const opcoes = { token }

  await chamar('03 orientação de primeiro acesso', 'POST', '/me/orientacoes/concluir', opcoes)
  await chamar('04 catálogo de formações', 'GET', '/formacoes', opcoes)
  await chamar('05 formação', 'GET', `/formacoes/${formacaoId}`, opcoes)
  await chamar('06 micromódulo', 'GET', micro, opcoes)

  const diagnostico = await chamar(
    '07 diagnóstico (questões)',
    'GET',
    `${micro}/diagnostico`,
    opcoes,
  )
  await chamar('08 diagnóstico (envio)', 'POST', `${micro}/diagnostico`, {
    token,
    corpo: {
      respostas: diagnostico.questoes.map((q) => ({
        questaoId: q.id,
        alternativaId: q.alternativas[0].id,
      })),
    },
  })

  const unidades = await chamar('09 unidades de conteúdo', 'GET', `${micro}/unidades`, opcoes)
  for (const unidade of [...unidades].sort((a, b) => a.ordem - b.ordem)) {
    await chamar(
      '10 concluir unidade',
      'POST',
      `/me/micromodulos/${micromoduloId}/unidades/${unidade.id}/concluir`,
      opcoes,
    )
  }
  await chamar('11 progresso', 'GET', `/me/micromodulos/${micromoduloId}/progresso`, opcoes)

  const { atividade } = await chamar('12 atividade', 'GET', `${micro}/atividade`, opcoes)
  // Uma resposta por pergunta, escolhendo a primeira alternativa apresentada.
  for (const pergunta of atividade.perguntas) {
    await chamar('13 atividade (resposta)', 'POST', `${micro}/atividade/respostas`, {
      token,
      corpo: { perguntaId: pergunta.id, alternativaId: pergunta.alternativas[0].id },
    })
  }

  const avaliacao = await chamar(
    '14 avaliação final (questões)',
    'GET',
    `${micro}/avaliacao`,
    opcoes,
  )
  await chamar('15 avaliação final (envio)', 'POST', `${micro}/avaliacao`, {
    token,
    corpo: {
      respostas: avaliacao.questoes.map((q) => ({
        questaoId: q.id,
        alternativaId: gabarito[q.id],
      })),
    },
  })

  // encerrarAvaliacao confirma o encerramento quando ainda há tentativas restantes.
  const certificado = await chamar('16 emissão do certificado', 'POST', `${micro}/certificado`, {
    token,
    corpo: { encerrarAvaliacao: true },
  })
  await chamar(
    '17 validação pública',
    'GET',
    `/certificados/validar/${certificado.codigoValidacao}`,
  )
  await chamar('18 meus certificados', 'GET', '/me/certificados', opcoes)
}

function percentil(valores, p) {
  const ordenados = [...valores].sort((a, b) => a - b)
  return ordenados[Math.min(ordenados.length - 1, Math.ceil((p / 100) * ordenados.length) - 1)]
}

const ms = (valor) => `${Math.round(valor)} ms`

// Cada participante chega no seu momento e conta como "no fluxo" do cadastro até o
// último passo (ou até falhar).
async function chegar(i) {
  await esperar(USUARIOS > 1 ? (CHEGADA_MS * (i - 1)) / (USUARIOS - 1) : 0)
  noFluxo += 1
  picoNoFluxo = Math.max(picoNoFluxo, noFluxo)
  try {
    await participante(i)
  } finally {
    noFluxo -= 1
  }
}

console.log(`Teste de carga (RNF07): ${USUARIOS} participantes em ${BASE}`)
console.log(
  `Chegadas ao longo de ${CHEGADA_MS / 1000} s; pausa antes de cada passo de ${PAUSA_MIN_MS} a ${PAUSA_MAX_MS} ms\n`,
)
const inicio = performance.now()
const resultados = await Promise.allSettled(
  Array.from({ length: USUARIOS }, (_, i) => chegar(i + 1)),
)
const duracao = performance.now() - inicio

for (const resultado of resultados) {
  if (resultado.status === 'rejected') {
    const { passo, status, message } = resultado.reason
    falhas.push(`${passo ?? 'execução'}: ${status ?? ''} ${message}`)
  }
}

const todos = [...tempos.values()].flat()
const p95Geral = percentil(todos, 95)

console.log('| Passo | Requisições | Mediana | p95 | Máximo |')
console.log('|---|---|---|---|---|')
for (const [passo, lista] of [...tempos.entries()].sort()) {
  console.log(
    `| ${passo} | ${lista.length} | ${ms(percentil(lista, 50))} | ${ms(percentil(lista, 95))} | ${ms(Math.max(...lista))} |`,
  )
}
console.log(
  `| **Total** | ${todos.length} | ${ms(percentil(todos, 50))} | ${ms(p95Geral)} | ${ms(Math.max(...todos))} |`,
)

const concluidos = resultados.filter((r) => r.status === 'fulfilled').length
console.log(`\nParticipantes que concluíram o fluxo: ${concluidos} de ${USUARIOS}`)
console.log(`Máximo de participantes no fluxo ao mesmo tempo: ${picoNoFluxo}`)
console.log(
  `Duração total: ${(duracao / 1000).toFixed(1)} s (${(todos.length / (duracao / 1000)).toFixed(1)} requisições/s)`,
)

if (falhas.length > 0) {
  console.log(`\nFalhas (${falhas.length}):`)
  for (const falha of falhas.slice(0, 10)) console.log(`- ${falha}`)
}

// Critério obrigatório (RNF07): os N participantes estiveram no fluxo ao mesmo tempo
// e todos o concluíram, sem erro.
const aprovado = concluidos === USUARIOS && falhas.length === 0 && picoNoFluxo === USUARIOS
console.log(
  `\nCritério do RNF07 (${USUARIOS} participantes simultâneos concluem o fluxo, sem erro): ${aprovado ? 'ATENDIDO' : 'NÃO ATENDIDO'}`,
)

const lentos = [...tempos.entries()].filter(([, lista]) => percentil(lista, 95) > LIMITE_P95_MS)
console.log(
  lentos.length === 0
    ? `Referência de desempenho (p95 por passo até ${LIMITE_P95_MS} ms): atendida em todos os passos`
    : `Referência de desempenho (p95 por passo até ${LIMITE_P95_MS} ms): acima em ${lentos.map(([passo]) => passo).join(', ')}`,
)
process.exitCode = aprovado ? 0 : 1
