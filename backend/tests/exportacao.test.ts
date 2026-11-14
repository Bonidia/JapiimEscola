import { beforeEach, describe, expect, it } from 'vitest'
import { get } from './helpers/api.js'
import { criarAdmin, criarAutor, prisma, type UsuarioDeTeste } from './helpers/banco.js'

// Dados pessoais que nunca podem aparecer em uma exportação (RF11/RNF08).
const pessoais = {
  nomes: ['Fulana Exportação', 'Ciclano Exportação'],
  emails: ['fulana@exportacao.test', 'ciclano@exportacao.test'],
  cpfs: ['99999999905', '99999999906'],
  telefones: ['(43) 99999-0001', '(43) 99999-0002'],
  instituicoes: ['Escola Estadual Segredo Absoluto', 'Colégio Identificável'],
  contexto: 'Texto livre que identifica a pessoa',
}

let admin: UsuarioDeTeste
let micromoduloId: string
let proibidos: string[]

const em = (dia: string) => new Date(`${dia}T12:00:00.000Z`)

async function criarParticipante(i: number, extra: Record<string, string>) {
  const usuario = await prisma.usuario.create({
    data: {
      nomeCompleto: pessoais.nomes[i],
      email: pessoais.emails[i],
      senhaHash: 'x',
      perfilAcesso: 'PARTICIPANTE',
    },
  })
  await prisma.participante.create({
    data: {
      usuarioId: usuario.id,
      cpf: pessoais.cpfs[i],
      telefone: pessoais.telefones[i],
      instituicao: pessoais.instituicoes[i],
      categoria: 'EDUCADOR',
      estado: 'PR',
      municipio: 'Cornélio Procópio',
      redeEnsino: 'Estadual',
      ...extra,
    },
  })
  const identidade = await prisma.identidadeLongitudinal.create({
    data: { participanteUsuarioId: usuario.id, identificadorPseudonimo: `P-${i}` },
  })
  return { usuario, identidade }
}

// Cenário: o participante 0 fez o diagnóstico (40), duas avaliações finais
// concluídas (60 e 80), uma terceira em andamento, concluiu o micromódulo e tem
// certificado. O participante 1 fez só o diagnóstico (20).
beforeEach(async () => {
  admin = await criarAdmin()
  const micro = await prisma.micromodulo.create({
    data: { titulo: 'Prompts', status: 'PUBLICADO' },
  })
  micromoduloId = micro.id
  const diagnostico = await prisma.avaliacao.create({
    data: { micromoduloId, tipo: 'DIAGNOSTICO' },
  })
  const final = await prisma.avaliacao.create({ data: { micromoduloId, tipo: 'AVALIACAO_FINAL' } })
  const questao = await prisma.questao.create({
    data: {
      micromoduloId,
      enunciado: 'Q1',
      alternativas: {
        create: [
          { texto: 'Certa', isCorreta: true },
          { texto: 'Errada', isCorreta: false },
        ],
      },
    },
    include: { alternativas: true },
  })
  const certa = questao.alternativas.find((a) => a.isCorreta)!.id
  const errada = questao.alternativas.find((a) => !a.isCorreta)!.id

  const p0 = await criarParticipante(0, { contextoLivre: pessoais.contexto })
  const p1 = await criarParticipante(1, { municipio: '=HYPERLINK("http://malicioso")' })

  const tentativa = async (
    identidadeId: string,
    avaliacaoId: string,
    numero: number,
    status: string,
    nota: number | null,
    dia: string,
    alternativaId: string,
  ) => {
    const t = await prisma.tentativa.create({
      data: {
        identidadeLongitudinalId: identidadeId,
        avaliacaoId,
        numeroTentativa: numero,
        status,
        nota,
        dataRealizacao: em(dia),
      },
    })
    await prisma.resposta.create({
      data: { tentativaId: t.id, questaoId: questao.id, alternativaId },
    })
  }

  await tentativa(p0.identidade.id, diagnostico.id, 1, 'CONCLUIDA', 40, '2026-10-10', errada)
  await tentativa(p0.identidade.id, final.id, 1, 'CONCLUIDA', 60, '2026-10-11', certa)
  await tentativa(p0.identidade.id, final.id, 2, 'CONCLUIDA', 80, '2026-10-12', certa)
  await tentativa(p0.identidade.id, final.id, 3, 'EM_ANDAMENTO', null, '2026-10-13', errada)
  await tentativa(p1.identidade.id, diagnostico.id, 1, 'CONCLUIDA', 20, '2026-10-15', errada)
  await prisma.progressoUsuario.create({
    data: {
      identidadeLongitudinalId: p0.identidade.id,
      micromoduloId,
      percentualProgresso: 100,
      concluido: true,
    },
  })
  await prisma.certificado.create({
    data: {
      participanteUsuarioId: p0.usuario.id,
      micromoduloId,
      tipo: 'APROVACAO',
      codigoValidacao: 'COD-001',
      dataEmissao: em('2026-10-12'),
    },
  })

  proibidos = [
    ...pessoais.nomes,
    ...pessoais.emails,
    ...pessoais.cpfs,
    ...pessoais.telefones,
    ...pessoais.instituicoes,
    pessoais.contexto,
    p0.usuario.id,
    p1.usuario.id,
    p0.identidade.id,
    p1.identidade.id,
  ]
})

const exportar = (conjunto: string, query = '', token = admin.token) =>
  get(`/admin/exportacoes/${conjunto}?micromoduloId=${micromoduloId}${query}`, token)

describe('Exportação de dados de pesquisa (RF11/RF18)', () => {
  it('é exclusiva do administrador', async () => {
    const autor = await criarAutor()
    expect((await get('/admin/exportacoes/tentativas')).status).toBe(401)
    expect((await exportar('tentativas', '', autor.token)).status).toBe(403)
  })

  it('valida conjunto, formato e período', async () => {
    expect((await get('/admin/exportacoes/usuarios', admin.token)).status).toBe(422)
    expect((await exportar('tentativas', '&formato=xlsx')).status).toBe(422)
    expect((await exportar('tentativas', '&de=10/10/2026')).status).toBe(422)
    expect((await exportar('tentativas', '&de=2026-10-20&ate=2026-10-10')).status).toBe(422)
  })

  it.each(['respostas', 'tentativas', 'resultados'])(
    '%s não expõe dados pessoais (CSV e JSON)',
    async (conjunto) => {
      for (const formato of ['csv', 'json']) {
        const r = await exportar(conjunto, `&formato=${formato}`)
        expect(r.status).toBe(200)
        expect(proibidos.filter((dado) => r.texto.includes(dado))).toEqual([])
      }
    },
  )

  it('tentativas: uma linha por tentativa concluída, com nota e acertos', async () => {
    const { body } = await exportar('tentativas', '&formato=json')
    expect(body).toHaveLength(4)
    expect(
      body.every((t: { status_tentativa: string }) => t.status_tentativa === 'CONCLUIDA'),
    ).toBe(true)

    const segunda = body.find(
      (t: { pseudonimo: string; tipo_avaliacao: string; numero_tentativa: number }) =>
        t.pseudonimo === 'P-0' &&
        t.tipo_avaliacao === 'AVALIACAO_FINAL' &&
        t.numero_tentativa === 2,
    )
    expect(segunda).toMatchObject({
      nota: 80,
      acertos: 1,
      questoes_respondidas: 1,
      categoria: 'EDUCADOR',
      data_realizacao: '2026-10-12T09:00:00-03:00',
    })
  })

  it('respostas: uma linha por questão respondida em tentativa concluída', async () => {
    const { body } = await exportar('respostas', '&formato=json')
    expect(body).toHaveLength(4)
    expect(body.filter((r: { acertou: boolean }) => r.acertou)).toHaveLength(2)
  })

  it('resultados: consolidado por participante, só com tentativas concluídas', async () => {
    const { body } = await exportar('resultados', '&formato=json')
    expect(body).toHaveLength(2)

    expect(body.find((r: { pseudonimo: string }) => r.pseudonimo === 'P-0')).toMatchObject({
      nota_diagnostico: 40,
      tentativas_avaliacao_final: 2,
      nota_primeira_tentativa_final: 60,
      melhor_nota_final: 80,
      percentual_progresso: 100,
      concluido: true,
      tipo_certificado: 'APROVACAO',
    })
    expect(body.find((r: { pseudonimo: string }) => r.pseudonimo === 'P-1')).toMatchObject({
      nota_diagnostico: 20,
      tentativas_avaliacao_final: 0,
      melhor_nota_final: null,
      percentual_progresso: null,
      tipo_certificado: null,
    })
  })

  it('CSV: arquivo para download, com BOM, sem cache e fórmulas neutralizadas', async () => {
    const r = await exportar('tentativas')

    expect(r.headers.get('content-type')).toMatch(/^text\/csv/)
    expect(r.headers.get('content-disposition')).toMatch(
      /attachment; filename="japiim-tentativas-\d{4}-\d{2}-\d{2}\.csv"/,
    )
    expect(r.headers.get('cache-control')).toBe('no-store')
    expect(r.texto.charCodeAt(0)).toBe(0xfeff)

    const linhas = r.texto.slice(1).trim().split('\r\n')
    expect(linhas).toHaveLength(5)
    expect(linhas[0]).toMatch(/^pseudonimo,categoria/)
    expect(r.texto).toContain(`"'=HYPERLINK(""http://malicioso"")"`)
  })

  it('recorta pelo período em dias inteiros do horário de Brasília', async () => {
    expect(
      (await exportar('tentativas', '&formato=json&de=2026-10-12&ate=2026-10-13')).body,
    ).toHaveLength(1)
    expect(
      (await exportar('tentativas', '&formato=json&de=2026-10-15&ate=2026-10-15')).body,
    ).toHaveLength(1)
  })
})
