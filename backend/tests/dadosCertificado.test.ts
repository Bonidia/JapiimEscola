import { beforeEach, describe, expect, it } from 'vitest'
import { api, get } from './helpers/api.js'
import {
  criarAdmin,
  criarAutor,
  criarMicromoduloPublicado,
  criarUsuario,
  prisma,
  type UsuarioDeTeste,
} from './helpers/banco.js'

let ana: UsuarioDeTeste
let bruno: UsuarioDeTeste
let prompts: string
let etica: string

// Participante com cadastro completo e um certificado emitido.
async function participanteComCertificado(
  nomeCompleto: string,
  cpf: string,
  micromoduloId: string,
  tipo: string,
  codigoValidacao: string,
  dataEmissao: string,
) {
  const usuario = await criarUsuario('PARTICIPANTE', { nomeCompleto })
  await prisma.participante.create({
    data: { usuarioId: usuario.id, cpf, categoria: 'OUTRO', estado: 'PR', municipio: 'X' },
  })
  await prisma.identidadeLongitudinal.create({
    data: { participanteUsuarioId: usuario.id, identificadorPseudonimo: `P-${codigoValidacao}` },
  })
  await prisma.certificado.create({
    data: {
      participanteUsuarioId: usuario.id,
      micromoduloId,
      tipo,
      codigoValidacao,
      dataEmissao: new Date(dataEmissao),
    },
  })
  return usuario
}

beforeEach(async () => {
  prompts = (await criarMicromoduloPublicado(undefined, 'Prompts')).id
  etica = (await criarMicromoduloPublicado(undefined, 'Ética')).id
  await prisma.micromodulo.update({ where: { id: prompts }, data: { duracaoEstimadaMinutos: 15 } })

  ana = await participanteComCertificado(
    'Ana Lima',
    '11122233344',
    prompts,
    'APROVACAO',
    'JAP-AAA',
    '2026-11-02T13:00:00Z',
  )
  bruno = await participanteComCertificado(
    'Bruno Reis',
    '55566677788',
    etica,
    'PARTICIPACAO',
    'JAP-BBB',
    '2026-11-03T13:00:00Z',
  )
})

describe('Dados do certificado (RF19)', () => {
  it('traz nome, CPF, carga horária e data de conclusão para o participante', async () => {
    const { status, body } = await get(`/micromodulos/${prompts}/certificado`, ana.token)

    expect(status).toBe(200)
    expect(body).toMatchObject({
      codigoValidacao: 'JAP-AAA',
      tipo: 'APROVACAO',
      participante: { nomeCompleto: 'Ana Lima', cpf: '11122233344' },
      micromodulo: { id: prompts, titulo: 'Prompts', cargaHorariaMinutos: 15 },
    })
    expect(body.dataConclusao).toBe(body.dataEmissao)
  })

  it('sem duração estimada, a carga horária fica nula', async () => {
    const { body } = await get(`/micromodulos/${etica}/certificado`, bruno.token)

    expect(body.micromodulo.cargaHorariaMinutos).toBeNull()
  })

  it('a validação pública mostra a carga horária e nunca o CPF', async () => {
    const r = await api('GET', '/certificados/validar/JAP-AAA')

    expect(r.status).toBe(200)
    expect(r.body).toMatchObject({
      valido: true,
      nomeParticipante: 'Ana Lima',
      micromodulo: 'Prompts',
      cargaHorariaMinutos: 15,
      tipo: 'APROVACAO',
    })
    expect(r.body.dataConclusao).toBe(r.body.dataEmissao)
    expect(JSON.stringify(r.body)).not.toContain('11122233344')
  })
})

describe('Gestão de certificados pelo administrador (RF19)', () => {
  it('só o administrador lista', async () => {
    expect((await get('/admin/certificados')).status).toBe(401)
    expect((await get('/admin/certificados', (await criarAutor()).token)).status).toBe(403)
    expect((await get('/admin/certificados', ana.token)).status).toBe(403)
  })

  it('lista do mais recente ao mais antigo, sem CPF', async () => {
    const { status, body } = await get('/admin/certificados', (await criarAdmin()).token)

    expect(status).toBe(200)
    expect(body).toMatchObject({ total: 2, pagina: 1, porPagina: 20 })
    expect(body.itens.map((c: { codigoValidacao: string }) => c.codigoValidacao)).toEqual([
      'JAP-BBB',
      'JAP-AAA',
    ])
    expect(body.itens[1]).toMatchObject({
      tipo: 'APROVACAO',
      micromodulo: { id: prompts, titulo: 'Prompts', cargaHorariaMinutos: 15 },
      participante: { id: ana.id, nomeCompleto: 'Ana Lima', email: ana.email },
    })
    expect(JSON.stringify(body)).not.toMatch(/11122233344|55566677788/)
  })

  it('filtra por micromódulo, tipo e busca por nome ou código, com paginação', async () => {
    const token = (await criarAdmin()).token
    const codigos = async (query: string) =>
      (await get(`/admin/certificados?${query}`, token)).body.itens.map(
        (c: { codigoValidacao: string }) => c.codigoValidacao,
      )

    expect(await codigos(`micromoduloId=${etica}`)).toEqual(['JAP-BBB'])
    expect(await codigos('tipo=APROVACAO')).toEqual(['JAP-AAA'])
    expect(await codigos('busca=bruno')).toEqual(['JAP-BBB'])
    expect(await codigos('busca=jap-aaa')).toEqual(['JAP-AAA'])
    expect(await codigos('porPagina=1&pagina=2')).toEqual(['JAP-AAA'])
    expect((await get('/admin/certificados?tipo=OUTRO', token)).status).toBe(422)
  })
})
