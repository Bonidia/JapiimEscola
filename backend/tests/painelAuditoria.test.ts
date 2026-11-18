import { describe, expect, it } from 'vitest'
import { get, patch, post } from './helpers/api.js'
import {
  criarAdmin,
  criarAutor,
  criarMicromoduloPublicado,
  criarParticipante,
  prisma,
} from './helpers/banco.js'

// Participante com cadastro completo na categoria informada (CPF único por participante).
let cpfs = 0
async function participante(categoria: string, ativo = true) {
  const usuario = await criarParticipante()
  cpfs += 1
  const cpf = String(cpfs).padStart(11, '0')
  await prisma.participante.create({
    data: { usuarioId: usuario.id, cpf, categoria, estado: 'PR', municipio: 'X' },
  })
  if (!ativo) await prisma.usuario.update({ where: { id: usuario.id }, data: { ativo: false } })
  return usuario
}

describe('Painel administrativo (TL15)', () => {
  it('só o administrador consulta', async () => {
    expect((await get('/admin/painel')).status).toBe(401)
    expect((await get('/admin/painel', (await criarAutor()).token)).status).toBe(403)
    expect((await get('/admin/painel', (await criarParticipante()).token)).status).toBe(403)
  })

  it('conta formações e micromódulos por estado, participantes e certificados', async () => {
    await prisma.formacao.createMany({
      data: [
        { titulo: 'F1', status: 'PUBLICADO' },
        { titulo: 'F2', status: 'RASCUNHO' },
      ],
    })
    const publicado = await criarMicromoduloPublicado()
    await prisma.micromodulo.create({ data: { titulo: 'Em revisão', status: 'EM_REVISAO' } })

    const educadora = await participante('EDUCADOR')
    await participante('EDUCADOR', false)
    await participante('ESTUDANTE')
    // Conta com perfil de participante, mas sem cadastro: fica fora do total e dos ativos.
    await criarParticipante()
    await prisma.certificado.create({
      data: {
        participanteUsuarioId: educadora.id,
        micromoduloId: publicado.id,
        tipo: 'APROVACAO',
        codigoValidacao: 'JAP-PAINEL',
        dataEmissao: new Date(),
      },
    })

    const { status, body } = await get('/admin/painel', (await criarAdmin()).token)

    expect(status).toBe(200)
    expect(body).toEqual({
      formacoes: { total: 2, porEstado: { RASCUNHO: 1, EM_REVISAO: 0, PUBLICADO: 1 } },
      micromodulos: { total: 2, porEstado: { RASCUNHO: 0, EM_REVISAO: 1, PUBLICADO: 1 } },
      participantes: {
        total: 3,
        ativos: 2,
        porCategoria: { EDUCADOR: 2, ESTUDANTE: 1, OUTRO: 0 },
      },
      certificados: { total: 1, porTipo: { APROVACAO: 1, PARTICIPACAO: 0 } },
    })
  })
})

describe('Autoria na listagem de micromódulos (TL16)', () => {
  it('autores e administradores veem os autores; o participante não', async () => {
    const autor = await criarAutor()
    await criarMicromoduloPublicado(autor.id, 'Com autor')

    const paraAutor = (await get('/micromodulos', autor.token)).body
    expect(paraAutor[0].autores).toEqual([{ id: autor.id, nomeCompleto: autor.nomeCompleto }])
    expect((await get('/micromodulos', (await criarAdmin()).token)).body[0].autores).toHaveLength(1)

    const paraParticipante = (await get('/micromodulos', (await criarParticipante()).token)).body
    expect(paraParticipante[0]).not.toHaveProperty('autores')
  })
})

describe('Auditoria dos acessos sensíveis (seção 2.3)', () => {
  const registros = () => prisma.registroAcesso.findMany({ orderBy: { registradoEm: 'asc' } })

  it('registra a exportação de dados de pesquisa com os filtros', async () => {
    const admin = await criarAdmin()

    await get('/admin/exportacoes/tentativas?formato=json&de=2026-10-01', admin.token)

    const [registro] = await registros()
    expect(registro).toMatchObject({ usuarioId: admin.id, acao: 'EXPORTACAO_DADOS' })
    expect(JSON.parse(registro.detalhe!)).toMatchObject({
      conjunto: 'tentativas',
      formato: 'json',
      de: '2026-10-01',
      linhas: 0,
    })
  })

  it('não registra exportação recusada', async () => {
    await get('/admin/exportacoes/tentativas', (await criarAutor()).token)
    await get('/admin/exportacoes/tentativas?formato=xlsx', (await criarAdmin()).token)

    expect(await registros()).toEqual([])
  })

  it('registra mudança de perfil, bloqueio e convite, com a conta alvo', async () => {
    const admin = await criarAdmin()
    const autor = await criarAutor()

    await patch(`/admin/usuarios/${autor.id}/perfil`, admin.token, {
      perfilAcesso: 'ADMINISTRADOR',
    })
    await patch(`/admin/usuarios/${autor.id}/situacao`, admin.token, { ativo: false })
    const convite = await post('/admin/usuarios/convites', admin.token, {
      nomeCompleto: 'Nova Autora',
      email: 'nova.autora@teste.test',
      perfilAcesso: 'AUTOR',
    })

    expect(
      (await registros()).map(({ acao, usuarioId, usuarioAlvoId, detalhe }) => ({
        acao,
        usuarioId,
        usuarioAlvoId,
        detalhe,
      })),
    ).toEqual([
      {
        acao: 'ALTERACAO_PERFIL',
        usuarioId: admin.id,
        usuarioAlvoId: autor.id,
        detalhe: 'AUTOR -> ADMINISTRADOR',
      },
      {
        acao: 'ALTERACAO_SITUACAO',
        usuarioId: admin.id,
        usuarioAlvoId: autor.id,
        detalhe: 'bloqueio',
      },
      {
        acao: 'CONVITE_USUARIO',
        usuarioId: admin.id,
        usuarioAlvoId: convite.body.usuario.id,
        detalhe: 'AUTOR',
      },
    ])
  })

  it('operação sem efeito ou recusada não gera registro', async () => {
    const admin = await criarAdmin()
    const autor = await criarAutor()

    await patch(`/admin/usuarios/${autor.id}/perfil`, admin.token, { perfilAcesso: 'AUTOR' })
    await patch(`/admin/usuarios/${admin.id}/situacao`, admin.token, { ativo: false })

    expect(await registros()).toEqual([])
  })

  it('o administrador consulta os registros, com filtros; outros perfis não', async () => {
    const admin = await criarAdmin()
    const autor = await criarAutor()
    await patch(`/admin/usuarios/${autor.id}/situacao`, admin.token, { ativo: false })
    await get('/admin/exportacoes/respostas?formato=json', admin.token)

    const tudo = await get('/admin/auditoria', admin.token)
    expect(tudo.status).toBe(200)
    expect(tudo.body).toMatchObject({ total: 2, pagina: 1, porPagina: 20 })
    expect(tudo.body.itens[0]).toMatchObject({
      acao: 'EXPORTACAO_DADOS',
      usuario: { id: admin.id, nomeCompleto: admin.nomeCompleto },
      usuarioAlvo: null,
    })

    const doAutor = await get(`/admin/auditoria?usuarioId=${autor.id}`, admin.token)
    expect(doAutor.body.itens.map((r: { acao: string }) => r.acao)).toEqual(['ALTERACAO_SITUACAO'])
    const exportacoes = await get('/admin/auditoria?acao=EXPORTACAO_DADOS', admin.token)
    expect(exportacoes.body.total).toBe(1)

    expect((await get('/admin/auditoria?acao=OUTRA', admin.token)).status).toBe(422)
    expect((await get('/admin/auditoria', (await criarAutor()).token)).status).toBe(403)
  })

  it('se o registro do convite falhar, a conta não é criada', async () => {
    const admin = await criarAdmin()
    // Força a falha do registro de auditoria no banco.
    await prisma.$executeRawUnsafe(
      `ALTER TABLE registros_acesso ADD CONSTRAINT ck_teste_falha CHECK (acao <> 'CONVITE_USUARIO')`,
    )
    try {
      const r = await post('/admin/usuarios/convites', admin.token, {
        nomeCompleto: 'Convite Falho',
        email: 'convite.falho@teste.test',
        perfilAcesso: 'AUTOR',
      })

      expect(r.status).toBe(500)
      expect(await prisma.usuario.count({ where: { email: 'convite.falho@teste.test' } })).toBe(0)
    } finally {
      await prisma.$executeRawUnsafe('ALTER TABLE registros_acesso DROP CONSTRAINT ck_teste_falha')
    }
  })

  it('o registro permanece quando a conta alvo é excluída', async () => {
    const admin = await criarAdmin()
    const autor = await criarAutor()
    await patch(`/admin/usuarios/${autor.id}/situacao`, admin.token, { ativo: false })

    await prisma.usuario.delete({ where: { id: autor.id } })

    const [registro] = await registros()
    expect(registro).toMatchObject({ acao: 'ALTERACAO_SITUACAO', usuarioAlvoId: null })
  })
})
