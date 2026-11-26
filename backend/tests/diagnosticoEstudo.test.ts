import { randomUUID } from 'node:crypto'
import { describe, expect, it } from 'vitest'
import { get, post } from './helpers/api.js'
import { criarParticipante, criarMicromoduloPublicado, prisma } from './helpers/banco.js'

async function cenario(comDiagnostico = true, comQuestoes = true) {
  const participante = await criarParticipante()
  await prisma.participante.create({
    data: {
      usuarioId: participante.id, cpf: '99999999901', categoria: 'OUTRO',
      estado: 'PR', municipio: 'Cidade fictícia', consentimentoPrivacidade: true,
      contextoLivre: 'Teste de diagnóstico e estudo',
      identidadeLongitudinal: { create: { identificadorPseudonimo: randomUUID() } },
    },
  })
  const modulo = await criarMicromoduloPublicado(undefined, 'Diagnóstico e estudo fictícios')
  await prisma.unidadeConteudo.create({
    data: {
      micromoduloId: modulo.id, ordem: 2, tipoConteudo: 'IMAGEM',
      conteudoTexto: 'Diagrama fictício de um prompt',
      urlMidia: 'http://localhost:5173/teste-prompt.svg',
    },
  })
  if (comDiagnostico) await prisma.avaliacao.create({ data: { micromoduloId: modulo.id, tipo: 'DIAGNOSTICO' } })
  if (comQuestoes) {
    for (const enunciado of ['O que é um prompt?', 'É necessário revisar a resposta da IA?']) {
      await prisma.questao.create({
        data: {
          micromoduloId: modulo.id, enunciado,
          alternativas: { create: [{ texto: 'Alternativa A', isCorreta: true }, { texto: 'Alternativa B', isCorreta: false }] },
        },
      })
    }
  }
  const unidades = await prisma.unidadeConteudo.findMany({ where: { micromoduloId: modulo.id }, orderBy: { ordem: 'asc' } })
  return { token: participante.token, id: modulo.id, unidades, rota: `/micromodulos/${modulo.id}/diagnostico` }
}

describe('Contrato diagnóstico → primeira unidade (sem alterar regras do backend)', () => {
  it('envia uma única tentativa, persiste respostas e libera a conclusão da primeira unidade', async () => {
    const { token, id, unidades, rota } = await cenario()
    const concluir = `/me/micromodulos/${id}/unidades/${unidades[0].id}/concluir`
    const inicial = await get(rota, token)
    expect(inicial.status).toBe(200)
    expect(inicial.body.jaRealizado).toBe(false)
    expect(inicial.body.questoes).toHaveLength(2)
    expect(JSON.stringify(inicial.body)).not.toContain('isCorreta')
    // Leitura é permitida hoje; o bloqueio está na conclusão, não no GET.
    expect((await get(`/micromodulos/${id}`, token)).status).toBe(200)
    expect((await post(concluir, token)).status).toBe(409)
    const respostas = inicial.body.questoes.map((q: { id: string; alternativas: { id: string }[] }) => ({ questaoId: q.id, alternativaId: q.alternativas[0].id }))
    const envios = await Promise.all([post(rota, token, { respostas }), post(rota, token, { respostas })])
    expect(envios.map((e) => e.status).sort()).toEqual([201, 409])
    expect(await prisma.tentativa.count()).toBe(1)
    expect(await prisma.resposta.count()).toBe(2)
    expect((await get(rota, token)).body.jaRealizado).toBe(true)
    const progresso = await get(`/me/micromodulos/${id}/progresso`, token)
    expect(progresso.body).toMatchObject({ unidadesConcluidas: 0, unidadeRetomada: { id: unidades[0].id } })
    expect((await post(concluir, token)).body).toMatchObject({ unidadesConcluidas: 1, percentualProgresso: 50, unidadeRetomada: { id: unidades[1].id } })
    expect((await get(`/micromodulos/${id}/unidades`, token)).body.map((u: { tipoConteudo: string }) => u.tipoConteudo)).toEqual(['TEXTO', 'IMAGEM'])
  })

  it('envio incompleto ou inválido não grava tentativa e permite nova tentativa válida', async () => {
    const { token, rota } = await cenario()
    const { body } = await get(rota, token)
    const respostas = body.questoes.map((q: { id: string; alternativas: { id: string }[] }) => ({ questaoId: q.id, alternativaId: q.alternativas[0].id }))
    expect((await post(rota, token, { respostas: [] })).status).toBe(422)
    expect((await post(rota, token, { respostas: respostas.slice(0, 1) })).status).toBe(400)
    expect(await prisma.tentativa.count()).toBe(0)
    expect((await post(rota, token, { respostas })).status).toBe(201)
  })

  it('distingue ausência de diagnóstico, módulo inexistente e questões vazias', async () => {
    const sem = await cenario(false)
    expect((await get(sem.rota, sem.token)).body.message).toBe('Este micromódulo não possui diagnóstico configurado.')
    const inexistente = await get(`/micromodulos/${randomUUID()}/diagnostico`, sem.token)
    expect(inexistente.status).toBe(404)
    expect(inexistente.body.message).toBe('Micromódulo não encontrado.')
    const vazio = await criarMicromoduloPublicado()
    await prisma.avaliacao.create({ data: { micromoduloId: vazio.id, tipo: 'DIAGNOSTICO' } })
    expect((await get(`/micromodulos/${vazio.id}/diagnostico`, sem.token)).body).toEqual({ jaRealizado: false, tentativaEmAndamento: null, questoes: [] })
    const unidades = await prisma.unidadeConteudo.findMany({ where: { micromoduloId: vazio.id } })
    expect((await post(`/me/micromodulos/${vazio.id}/unidades/${unidades[0].id}/concluir`, sem.token)).status).toBe(409)
  })
})
