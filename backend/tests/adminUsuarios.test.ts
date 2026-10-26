import { describe, expect, it } from 'vitest'
import { get, patch, post } from './helpers/api.js'
import { SENHA_PADRAO, criarAdmin, criarAutor, criarParticipante, prisma } from './helpers/banco.js'

const entrar = (email: string, senha = SENHA_PADRAO) =>
  post('/auth/login', undefined, { email, senha })

describe('Administração de contas — listagem e perfil (RF16/RF17)', () => {
  it('é exclusiva do administrador', async () => {
    const autor = await criarAutor()
    expect((await get('/admin/usuarios', autor.token)).status).toBe(403)
  })

  it('lista com filtros e paginação, sem dados sensíveis', async () => {
    const admin = await criarAdmin()
    await criarAutor()
    await criarAutor()
    await criarParticipante()

    const r = await get('/admin/usuarios?perfil=AUTOR&porPagina=1&pagina=2', admin.token)
    expect(r.status).toBe(200)
    expect(r.body).toMatchObject({ total: 2, pagina: 2, porPagina: 1 })
    expect(r.body.itens).toHaveLength(1)
    expect(r.texto).not.toMatch(/senha|hash|cpf|token/i)
    expect((await get('/admin/usuarios?porPagina=500', admin.token)).status).toBe(422)
  })

  it('altera o perfil e o novo perfil vale na próxima requisição', async () => {
    const admin = await criarAdmin()
    const autor = await criarAutor()

    const r = await patch(`/admin/usuarios/${autor.id}/perfil`, admin.token, {
      perfilAcesso: 'ADMINISTRADOR',
    })
    expect(r.status).toBe(200)
    expect(r.body.perfilAcesso).toBe('ADMINISTRADOR')
    // O token antigo ainda diz AUTOR, mas o perfil é lido do banco.
    expect((await get('/admin/usuarios', autor.token)).status).toBe(200)
  })

  it('não altera o próprio perfil nem dá perfil de participante a quem não tem os dados', async () => {
    const admin = await criarAdmin()
    const autor = await criarAutor()

    expect(
      (await patch(`/admin/usuarios/${admin.id}/perfil`, admin.token, { perfilAcesso: 'AUTOR' }))
        .status,
    ).toBe(409)
    expect(
      (
        await patch(`/admin/usuarios/${autor.id}/perfil`, admin.token, {
          perfilAcesso: 'PARTICIPANTE',
        })
      ).status,
    ).toBe(409)
  })
})

describe('Administração de contas — bloqueio (RF17)', () => {
  it('bloqueio derruba a sessão e impede o login; desbloqueio devolve o acesso', async () => {
    const admin = await criarAdmin()
    const autor = await criarAutor()
    const { body: sessao } = await entrar(autor.email)

    const bloqueio = await patch(`/admin/usuarios/${autor.id}/situacao`, admin.token, {
      ativo: false,
    })
    expect(bloqueio.status).toBe(200)
    expect(bloqueio.body.ativo).toBe(false)

    expect((await get('/me', sessao.token)).status).toBe(401)
    expect((await entrar(autor.email)).status).toBe(403)
    // Senha errada continua 401: o bloqueio não é revelado a quem não sabe a senha.
    expect((await entrar(autor.email, 'senhaErrada1')).status).toBe(401)

    const filtro = await get('/admin/usuarios?ativo=false', admin.token)
    expect(filtro.body.itens.map((u: { id: string }) => u.id)).toEqual([autor.id])

    expect(
      (await patch(`/admin/usuarios/${autor.id}/situacao`, admin.token, { ativo: true })).status,
    ).toBe(200)
    expect((await entrar(autor.email)).status).toBe(200)
  })

  it('bloqueio invalida a recuperação pendente e silencia novos pedidos', async () => {
    const admin = await criarAdmin()
    const autor = await criarAutor()
    const { body: pedido } = await post('/auth/forgot-password', undefined, { email: autor.email })
    expect(pedido.token).toBeTruthy()

    await patch(`/admin/usuarios/${autor.id}/situacao`, admin.token, { ativo: false })

    const reset = await post('/auth/reset-password', undefined, {
      token: pedido.token,
      novaSenha: 'novaSenha12',
    })
    expect(reset.status).toBe(401)
    const novoPedido = await post('/auth/forgot-password', undefined, { email: autor.email })
    expect(novoPedido.status).toBe(200)
    expect(novoPedido.body.token).toBeUndefined()
  })

  it('administrador não bloqueia a si mesmo e conta bloqueada não age', async () => {
    const admin = await criarAdmin()
    const outroAdmin = await criarAdmin()

    expect(
      (await patch(`/admin/usuarios/${admin.id}/situacao`, admin.token, { ativo: false })).status,
    ).toBe(409)

    await prisma.usuario.update({ where: { id: outroAdmin.id }, data: { ativo: false } })
    const r = await patch(`/admin/usuarios/${admin.id}/situacao`, outroAdmin.token, {
      ativo: false,
    })
    expect(r.status).toBe(403)
  })

  it('valida o corpo e o participante não bloqueia ninguém', async () => {
    const admin = await criarAdmin()
    const participante = await criarParticipante()

    expect(
      (await patch(`/admin/usuarios/${participante.id}/situacao`, admin.token, { ativo: 'nao' }))
        .status,
    ).toBe(422)
    expect(
      (await patch(`/admin/usuarios/${admin.id}/situacao`, participante.token, { ativo: false }))
        .status,
    ).toBe(403)
  })
})

describe('Administração de contas — convite (RF17)', () => {
  it('convidada cria a senha pelo link e entra com o perfil definido', async () => {
    const admin = await criarAdmin()

    const convite = await post('/admin/usuarios/convites', admin.token, {
      nomeCompleto: 'Maria Souza',
      email: 'MARIA@Exemplo.test',
      perfilAcesso: 'AUTOR',
    })
    expect(convite.status).toBe(201)
    expect(convite.body.usuario).toMatchObject({
      email: 'maria@exemplo.test',
      perfilAcesso: 'AUTOR',
      ativo: true,
    })
    expect(convite.body.emailEnviado).toBe(false)
    expect(convite.body.token).toBeTruthy()

    // Antes de criar a senha, ninguém entra na conta.
    expect((await entrar('maria@exemplo.test', 'qualquerSenha1')).status).toBe(401)

    const reset = await post('/auth/reset-password', undefined, {
      token: convite.body.token,
      novaSenha: 'minhaSenha1',
    })
    expect(reset.status).toBe(200)
    const login = await entrar('maria@exemplo.test', 'minhaSenha1')
    expect(login.status).toBe(200)
    expect(login.body.usuario.perfilAcesso).toBe('AUTOR')

    // O link é de uso único.
    expect(
      (
        await post('/auth/reset-password', undefined, {
          token: convite.body.token,
          novaSenha: 'outraSenha1',
        })
      ).status,
    ).toBe(401)
  })

  it('o convite vale 7 dias', async () => {
    const admin = await criarAdmin()
    const { body } = await post('/admin/usuarios/convites', admin.token, {
      nomeCompleto: 'Ana',
      email: 'ana@exemplo.test',
      perfilAcesso: 'ADMINISTRADOR',
    })

    const usuario = await prisma.usuario.findUniqueOrThrow({ where: { id: body.usuario.id } })
    const dias = (usuario.resetTokenExpiraEm!.getTime() - Date.now()) / 86_400_000
    expect(dias).toBeGreaterThan(6.9)
    expect(dias).toBeLessThanOrEqual(7)
  })

  it('recusa participante, e-mail em uso e quem não é administrador', async () => {
    const admin = await criarAdmin()
    const autor = await criarAutor()
    const corpo = { nomeCompleto: 'X', email: autor.email, perfilAcesso: 'AUTOR' }

    expect(
      (
        await post('/admin/usuarios/convites', admin.token, {
          ...corpo,
          perfilAcesso: 'PARTICIPANTE',
        })
      ).status,
    ).toBe(422)
    expect((await post('/admin/usuarios/convites', admin.token, corpo)).status).toBe(409)
    expect(
      (
        await post('/admin/usuarios/convites', autor.token, {
          ...corpo,
          email: 'novo@exemplo.test',
        })
      ).status,
    ).toBe(403)
  })
})
