import { describe, expect, it } from 'vitest'
import { del, get, post, put } from './helpers/api.js'
import { criarAutor, criarParticipante, prisma } from './helpers/banco.js'

const questao = (enunciado = 'O que é um prompt?') => ({
  enunciado,
  alternativas: [
    { texto: 'A instrução dada ao modelo', isCorreta: true },
    { texto: 'Um tipo de vírus', isCorreta: false },
  ],
})

async function cenario() {
  const autor = await criarAutor()
  const { body: micro } = await post('/micromodulos', autor.token, { titulo: 'M' })
  return { autor, micro, rota: `/micromodulos/${micro.id}/questoes` }
}

describe('Banco de questões (RF03/RF05)', () => {
  it('participante não acessa o banco, nem para consulta', async () => {
    const { rota } = await cenario()
    const participante = await criarParticipante()

    expect((await get(rota, participante.token)).status).toBe(403)
  })

  it('cria a questão com o gabarito', async () => {
    const { autor, rota } = await cenario()
    const r = await post(rota, autor.token, questao())

    expect(r.status).toBe(201)
    expect(r.body.possuiRespostas).toBe(false)
    expect(r.body.alternativas.filter((a: { isCorreta: boolean }) => a.isCorreta)).toHaveLength(1)
  })

  it('valida alternativas: quantidade, uma correta e sem repetição', async () => {
    const { autor, rota } = await cenario()
    const alternativas = (lista: [string, boolean][]) => ({
      enunciado: 'Q',
      alternativas: lista.map(([texto, isCorreta]) => ({ texto, isCorreta })),
    })

    expect((await post(rota, autor.token, alternativas([['A', true]]))).status).toBe(422)
    expect(
      (
        await post(
          rota,
          autor.token,
          alternativas([
            ['A', true],
            ['B', true],
          ]),
        )
      ).status,
    ).toBe(422)
    expect(
      (
        await post(
          rota,
          autor.token,
          alternativas([
            ['A', false],
            ['B', false],
          ]),
        )
      ).status,
    ).toBe(422)
    expect(
      (
        await post(
          rota,
          autor.token,
          alternativas([
            ['Sim', true],
            ['sim', false],
          ]),
        )
      ).status,
    ).toBe(422)
    const sete = Array.from({ length: 7 }, (_, i) => [`A${i}`, i === 0] as [string, boolean])
    expect((await post(rota, autor.token, alternativas(sete))).status).toBe(422)
  })

  it('substitui a questão e exclui', async () => {
    const { autor, rota } = await cenario()
    const { body: criada } = await post(rota, autor.token, questao())

    const r = await put(`${rota}/${criada.id}`, autor.token, questao('Novo enunciado'))
    expect(r.status).toBe(200)
    expect(r.body.enunciado).toBe('Novo enunciado')

    expect((await del(`${rota}/${criada.id}`, autor.token)).status).toBe(204)
    expect((await get(rota, autor.token)).body).toEqual([])
  })

  it('só autores do micromódulo alteram o banco', async () => {
    const { rota } = await cenario()
    const outroAutor = await criarAutor()

    expect((await get(rota, outroAutor.token)).status).toBe(200)
    expect((await post(rota, outroAutor.token, questao())).status).toBe(403)
  })

  it('questão já respondida não pode ser alterada nem excluída', async () => {
    const { autor, micro, rota } = await cenario()
    const { body: criada } = await post(rota, autor.token, questao())

    const participante = await criarParticipante()
    await prisma.participante.create({
      data: {
        usuarioId: participante.id,
        cpf: '12345678901',
        categoria: 'OUTRO',
        estado: 'PR',
        municipio: 'X',
      },
    })
    const identidade = await prisma.identidadeLongitudinal.create({
      data: { participanteUsuarioId: participante.id, identificadorPseudonimo: 'P-1' },
    })
    const avaliacao = await prisma.avaliacao.findUniqueOrThrow({
      where: { micromoduloId_tipo: { micromoduloId: micro.id, tipo: 'DIAGNOSTICO' } },
    })
    const tentativa = await prisma.tentativa.create({
      data: {
        identidadeLongitudinalId: identidade.id,
        avaliacaoId: avaliacao.id,
        numeroTentativa: 1,
        status: 'CONCLUIDA',
      },
    })
    await prisma.resposta.create({
      data: {
        tentativaId: tentativa.id,
        questaoId: criada.id,
        alternativaId: criada.alternativas[0].id,
      },
    })

    expect((await get(`${rota}/${criada.id}`, autor.token)).body.possuiRespostas).toBe(true)
    expect((await put(`${rota}/${criada.id}`, autor.token, questao('Outro'))).status).toBe(409)
    expect((await del(`${rota}/${criada.id}`, autor.token)).status).toBe(409)
  })
})
