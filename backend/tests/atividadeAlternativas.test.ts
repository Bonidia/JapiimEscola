import { beforeEach, describe, expect, it } from 'vitest'
import { get, patch, post, put } from './helpers/api.js'
import { criarAutor, criarMicromoduloPublicado, criarParticipante, prisma } from './helpers/banco.js'

let autor: Awaited<ReturnType<typeof criarAutor>>
let participante: Awaited<ReturnType<typeof criarParticipante>>
let identidadeId = ''
let microId = ''
let questaoId = ''

// Duas perguntas, como na atividade da formação piloto.
const PERGUNTAS = [
  {
    enunciado: 'Qual pedido comunica melhor a necessidade?',
    alternativas: [
      { texto: 'Crie uma atividade bem feita sobre frações.', isCorreta: false, feedback: 'Expressões amplas deixam decisões abertas.' },
      { texto: 'Crie quatro questões de múltipla escolha para o 5º ano, sem calculadora.', isCorreta: true, feedback: 'Informa tarefa, público, restrições e formato.' },
      { texto: 'Crie algo perfeito e muito criativo sobre frações.', isCorreta: false, feedback: 'Mais palavras não significam mais clareza.' },
    ],
  },
  {
    enunciado: 'O gabarito parece incorreto. Qual é a atitude mais adequada?',
    alternativas: [
      { texto: 'Usar como foi gerado.', isCorreta: false, feedback: 'Um bom prompt não garante correção.' },
      { texto: 'Verificar o conteúdo e adaptar antes de usar.', isCorreta: true, feedback: 'A revisão é do professor.' },
    ],
  },
]

const MENSAGEM_FINAL = 'Atividade prática realizada. Você aplicou dois princípios importantes.'

beforeEach(async () => {
  autor = await criarAutor()
  participante = await criarParticipante()
  await prisma.participante.create({
    data: {
      usuarioId: participante.id,
      cpf: String(Date.now()).slice(-11),
      categoria: 'OUTRO',
      estado: 'PR',
      municipio: 'Dois Vizinhos',
    },
  })
  const identidade = await prisma.identidadeLongitudinal.create({
    data: { participanteUsuarioId: participante.id, identificadorPseudonimo: `P-${Date.now()}` },
  })
  identidadeId = identidade.id

  const micro = await criarMicromoduloPublicado(autor.id)
  microId = micro.id
  const unidade = await prisma.unidadeConteudo.findFirstOrThrow({ where: { micromoduloId: micro.id } })

  const questao = await prisma.questao.create({
    data: {
      micromoduloId: micro.id,
      enunciado: 'Q',
      alternativas: { create: [{ texto: 'Certa', isCorreta: true }, { texto: 'Errada', isCorreta: false }] },
    },
  })
  questaoId = questao.id

  const diagnostico = await prisma.avaliacao.create({
    data: { micromoduloId: micro.id, tipo: 'DIAGNOSTICO' },
  })
  await prisma.tentativa.create({
    data: {
      identidadeLongitudinalId: identidade.id,
      avaliacaoId: diagnostico.id,
      numeroTentativa: 1,
      status: 'CONCLUIDA',
      nota: 100,
      dataRealizacao: new Date(),
    },
  })
  await prisma.unidadeConcluida.create({
    data: { identidadeLongitudinalId: identidade.id, unidadeConteudoId: unidade.id },
  })
})

const rota = () => `/micromodulos/${microId}/atividade`

interface AtividadeEditada {
  id: string
  perguntas: {
    id: string
    ordem: number
    alternativas: { id: string; texto: string; isCorreta: boolean; feedback: string }[]
  }[]
}

async function criarAtividade() {
  const { body } = await put(rota(), autor.token, {
    enunciado: 'Uma professora do 5º ano quer revisar frações.',
    mensagemConclusao: MENSAGEM_FINAL,
    perguntas: PERGUNTAS,
  })
  return body as AtividadeEditada
}

const responder = (perguntaId: string, alternativaId: string) =>
  post(`${rota()}/respostas`, participante.token, { perguntaId, alternativaId })

describe('Atividade prática do piloto (RF15)', () => {
  it('o participante recebe as perguntas em ordem, sem gabarito nem feedback', async () => {
    await criarAtividade()

    const { status, body } = await get(rota(), participante.token)

    expect(status).toBe(200)
    expect(body.atividade.perguntas.map((p: { ordem: number }) => p.ordem)).toEqual([1, 2])
    expect(body.atividade.perguntas[0].alternativas).toHaveLength(3)
    for (const pergunta of body.atividade.perguntas) {
      for (const alternativa of pergunta.alternativas) {
        expect(Object.keys(alternativa).sort()).toEqual(['id', 'texto'])
      }
    }
    const texto = JSON.stringify(body)
    expect(texto).not.toContain('isCorreta')
    expect(texto).not.toContain('Informa tarefa')
    // A mensagem de fechamento só vem depois de responder tudo.
    expect(body.atividade.mensagemConclusao).toBeNull()
    expect(body.concluida).toBe(false)
  })

  it('cada escolha devolve o feedback daquela alternativa e informa o acerto', async () => {
    const atividade = await criarAtividade()
    const pergunta = atividade.perguntas[0]!
    const errada = pergunta.alternativas.find((a) => !a.isCorreta)!
    const certa = pergunta.alternativas.find((a) => a.isCorreta)!

    // O feedback é o da alternativa escolhida, seja ela qual for.
    const r1 = await responder(pergunta.id, errada.id)
    expect(r1.status).toBe(201)
    expect(r1.body.acertou).toBe(false)
    expect(r1.body.feedbackGerado).toBe(errada.feedback)

    const r2 = await responder(pergunta.id, certa.id)
    expect(r2.status).toBe(200)
    expect(r2.body.acertou).toBe(true)
    expect(r2.body.atualizado).toBe(true)
    expect(r2.body.feedbackGerado).toBe(certa.feedback)
    expect(certa.feedback).toBe('Informa tarefa, público, restrições e formato.')
  })

  it('a atividade só conclui quando todas as perguntas são respondidas', async () => {
    const atividade = await criarAtividade()
    const [primeira, segunda] = atividade.perguntas

    const parcial = await responder(primeira!.id, primeira!.alternativas[0]!.id)
    expect(parcial.body.atividadeConcluida).toBe(false)
    expect(parcial.body.mensagemConclusao).toBeNull()

    // Com a atividade pendente, o micromódulo ainda não está concluído.
    let progresso = await get(`/me/micromodulos/${microId}/progresso`, participante.token)
    expect(progresso.body.percentualProgresso).toBe(100)
    expect(progresso.body.concluido).toBe(false)

    const final = await responder(segunda!.id, segunda!.alternativas[0]!.id)
    expect(final.body.atividadeConcluida).toBe(true)
    expect(final.body.mensagemConclusao).toBe(MENSAGEM_FINAL)

    progresso = await get(`/me/micromodulos/${microId}/progresso`, participante.token)
    expect(progresso.body.concluido).toBe(true)
  })

  it('errar não impede concluir: a atividade é formativa, não uma avaliação', async () => {
    const atividade = await criarAtividade()
    for (const pergunta of atividade.perguntas) {
      const errada = pergunta.alternativas.find((a) => !a.isCorreta)!
      await responder(pergunta.id, errada.id)
    }

    const progresso = await get(`/me/micromodulos/${microId}/progresso`, participante.token)
    expect(progresso.body.concluido).toBe(true)
  })

  it('pergunta ou alternativa de outra atividade são recusadas com 400', async () => {
    const atividade = await criarAtividade()
    const outroMicro = await criarMicromoduloPublicado(autor.id)
    const { body: outra } = (await put(`/micromodulos/${outroMicro.id}/atividade`, autor.token, {
      enunciado: 'Outra',
      perguntas: PERGUNTAS,
    })) as { body: AtividadeEditada }

    const perguntaDeFora = await responder(outra.perguntas[0]!.id, outra.perguntas[0]!.alternativas[0]!.id)
    expect(perguntaDeFora.status).toBe(400)

    // Pergunta certa, alternativa de outra pergunta.
    const alternativaDeFora = await responder(
      atividade.perguntas[0]!.id,
      atividade.perguntas[1]!.alternativas[0]!.id,
    )
    expect(alternativaDeFora.status).toBe(400)
  })

  it('a resposta do participante acompanha a pergunta na consulta', async () => {
    const atividade = await criarAtividade()
    const pergunta = atividade.perguntas[0]!
    const certa = pergunta.alternativas.find((a) => a.isCorreta)!
    await responder(pergunta.id, certa.id)

    const { body } = await get(rota(), participante.token)
    const retornada = body.atividade.perguntas.find((p: { id: string }) => p.id === pergunta.id)

    expect(retornada.resposta.alternativaId).toBe(certa.id)
    expect(retornada.resposta.acertou).toBe(true)
    expect(retornada.resposta.feedbackGerado).toBe(certa.feedback)
    // A outra pergunta continua sem resposta.
    const outra = body.atividade.perguntas.find((p: { id: string }) => p.id !== pergunta.id)
    expect(outra.resposta).toBeNull()
  })

  it('o autor vê o gabarito e os feedbacks na visão de edição', async () => {
    await criarAtividade()

    const { body } = await get(rota(), autor.token)

    expect(body.perguntas).toHaveLength(2)
    expect(body.mensagemConclusao).toBe(MENSAGEM_FINAL)
    for (const pergunta of body.perguntas) {
      expect(pergunta.alternativas.filter((a: { isCorreta: boolean }) => a.isCorreta)).toHaveLength(1)
      for (const alternativa of pergunta.alternativas) expect(alternativa.feedback).toBeTruthy()
    }
  })

  it('alterar a atividade substitui as perguntas, sem sobra da versão anterior', async () => {
    const antes = await criarAtividade()

    await put(rota(), autor.token, {
      enunciado: 'Nova situação',
      perguntas: [
        {
          enunciado: 'Única pergunta',
          alternativas: [
            { texto: 'Nova A', isCorreta: true, feedback: 'Retorno A.' },
            { texto: 'Nova B', isCorreta: false, feedback: 'Retorno B.' },
          ],
        },
      ],
    })

    const { body } = await get(rota(), autor.token)
    expect(body.perguntas).toHaveLength(1)
    expect(body.perguntas[0].enunciado).toBe('Única pergunta')

    const sobraram = await prisma.perguntaAtividade.findMany({
      where: { id: { in: antes.perguntas.map((p) => p.id) } },
    })
    expect(sobraram).toHaveLength(0)
  })

  it('não publica micromódulo cuja atividade está sem perguntas', async () => {
    const micro = await prisma.micromodulo.create({
      data: { titulo: 'Rascunho', duracaoEstimadaMinutos: 15, status: 'RASCUNHO' },
    })
    await prisma.unidadeConteudo.create({
      data: { micromoduloId: micro.id, ordem: 1, tipoConteudo: 'TEXTO', conteudoTexto: 'x' },
    })
    await prisma.questao.create({
      data: {
        micromoduloId: micro.id,
        enunciado: 'Q',
        alternativas: { create: [{ texto: 'C', isCorreta: true }, { texto: 'E', isCorreta: false }] },
      },
    })
    await prisma.autorMicromodulo.create({ data: { micromoduloId: micro.id, usuarioId: autor.id } })
    await prisma.atividade.create({ data: { micromoduloId: micro.id, enunciado: 'Sem perguntas' } })

    const { status, body } = await patch(`/micromodulos/${micro.id}/status`, autor.token, {
      status: 'PUBLICADO',
    })

    expect(status).toBe(409)
    expect(body.message).toContain('perguntas da atividade')
  })
})

describe('Exportação das atividades (RF15/RF18)', () => {
  it('traz a pergunta, a escolha e o acerto, sem identificar o participante', async () => {
    const atividade = await criarAtividade()
    const pergunta = atividade.perguntas[0]!
    const certa = pergunta.alternativas.find((a) => a.isCorreta)!
    await responder(pergunta.id, certa.id)

    const admin = await criarParticipante()
    await prisma.usuario.update({ where: { id: admin.id }, data: { perfilAcesso: 'ADMINISTRADOR' } })
    const { status, body } = await get('/admin/exportacoes/atividades?formato=json', admin.token)

    expect(status).toBe(200)
    expect(body).toHaveLength(1)
    expect(body[0]).toMatchObject({
      micromodulo_id: microId,
      pergunta_id: pergunta.id,
      pergunta_ordem: 1,
      alternativa_id: certa.id,
      acertou: true,
    })

    const texto = JSON.stringify(body)
    expect(texto).not.toContain(participante.email)
    expect(texto).not.toContain(participante.nomeCompleto)
  })
})
