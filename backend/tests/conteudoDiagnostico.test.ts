import { describe, expect, it } from 'vitest'
import { get } from './helpers/api.js'
import {
  criarAutor,
  criarMicromoduloPublicado,
  criarParticipante,
  prisma,
  type UsuarioDeTeste,
} from './helpers/banco.js'

let cpf = 10000000000

// Participante com os dados de cadastro e a identidade longitudinal, como no
// cadastro real.
async function participanteCompleto() {
  const participante = await criarParticipante()
  cpf += 1
  await prisma.participante.create({
    data: {
      usuarioId: participante.id,
      cpf: String(cpf),
      categoria: 'OUTRO',
      estado: 'PR',
      municipio: 'X',
    },
  })
  const identidade = await prisma.identidadeLongitudinal.create({
    data: { participanteUsuarioId: participante.id, identificadorPseudonimo: `P-${cpf}` },
  })
  return { ...participante, identidadeId: identidade.id }
}

async function micromoduloComDiagnostico() {
  const micro = await criarMicromoduloPublicado()
  const diagnostico = await prisma.avaliacao.create({
    data: { micromoduloId: micro.id, tipo: 'DIAGNOSTICO' },
  })
  return { micro, diagnosticoId: diagnostico.id }
}

async function concluirDiagnostico(identidadeId: string, avaliacaoId: string) {
  await prisma.tentativa.create({
    data: {
      identidadeLongitudinalId: identidadeId,
      avaliacaoId,
      numeroTentativa: 1,
      status: 'CONCLUIDA',
    },
  })
}

const unidades = (micromoduloId: string, usuario: UsuarioDeTeste) =>
  get(`/micromodulos/${micromoduloId}/unidades`, usuario.token)

describe('Conteúdo bloqueado até o diagnóstico (RF03)', () => {
  it('antes do diagnóstico, o participante não lê as unidades', async () => {
    const { micro } = await micromoduloComDiagnostico()
    const participante = await participanteCompleto()
    const { body: lista } = await get(`/micromodulos/${micro.id}`, (await criarAutor()).token)

    expect((await unidades(micro.id, participante)).status).toBe(403)
    const uma = await get(
      `/micromodulos/${micro.id}/unidades/${lista.unidadesConteudo[0].id}`,
      participante.token,
    )
    expect(uma.status).toBe(403)
  })

  it('antes do diagnóstico, o micromódulo vem com a sequência das unidades, sem o conteúdo', async () => {
    const { micro } = await micromoduloComDiagnostico()
    const participante = await participanteCompleto()

    const r = await get(`/micromodulos/${micro.id}`, participante.token)
    expect(r.status).toBe(200)
    expect(r.body.conteudoLiberado).toBe(false)
    expect(r.body.unidadesConteudo).toHaveLength(1)
    expect(r.body.unidadesConteudo[0]).toMatchObject({
      ordem: 1,
      tipoConteudo: 'TEXTO',
      conteudoTexto: null,
      urlMidia: null,
    })
  })

  it('depois do diagnóstico, o conteúdo é liberado', async () => {
    const { micro, diagnosticoId } = await micromoduloComDiagnostico()
    const participante = await participanteCompleto()
    await concluirDiagnostico(participante.identidadeId, diagnosticoId)

    const lista = await unidades(micro.id, participante)
    expect(lista.status).toBe(200)
    expect(lista.body[0].conteudoTexto).toBe('Conteúdo')

    const r = await get(`/micromodulos/${micro.id}`, participante.token)
    expect(r.body.conteudoLiberado).toBe(true)
    expect(r.body.unidadesConteudo[0].conteudoTexto).toBe('Conteúdo')
  })

  it('diagnóstico em andamento não libera o conteúdo', async () => {
    const { micro, diagnosticoId } = await micromoduloComDiagnostico()
    const participante = await participanteCompleto()
    await prisma.tentativa.create({
      data: {
        identidadeLongitudinalId: participante.identidadeId,
        avaliacaoId: diagnosticoId,
        numeroTentativa: 1,
        status: 'EM_ANDAMENTO',
      },
    })

    expect((await unidades(micro.id, participante)).status).toBe(403)
  })

  it('micromódulo sem diagnóstico configurado fica liberado', async () => {
    const micro = await criarMicromoduloPublicado()
    const participante = await participanteCompleto()

    expect((await unidades(micro.id, participante)).status).toBe(200)
    expect((await get(`/micromodulos/${micro.id}`, participante.token)).body.conteudoLiberado).toBe(
      true,
    )
  })

  it('participante sem identidade longitudinal não lê micromódulo com diagnóstico', async () => {
    const { micro } = await micromoduloComDiagnostico()
    const semIdentidade = await criarParticipante()

    expect((await unidades(micro.id, semIdentidade)).status).toBe(403)
  })

  it('o diagnóstico de um micromódulo não libera outro', async () => {
    const a = await micromoduloComDiagnostico()
    const b = await micromoduloComDiagnostico()
    const participante = await participanteCompleto()
    await concluirDiagnostico(participante.identidadeId, a.diagnosticoId)

    expect((await unidades(a.micro.id, participante)).status).toBe(200)
    expect((await unidades(b.micro.id, participante)).status).toBe(403)
  })

  it('autores e administradores sempre veem o conteúdo', async () => {
    const { micro } = await micromoduloComDiagnostico()
    const autor = await criarAutor()

    expect((await unidades(micro.id, autor)).status).toBe(200)
    const r = await get(`/micromodulos/${micro.id}`, autor.token)
    expect(r.body.conteudoLiberado).toBe(true)
    expect(r.body.unidadesConteudo[0].conteudoTexto).toBe('Conteúdo')
  })
})
