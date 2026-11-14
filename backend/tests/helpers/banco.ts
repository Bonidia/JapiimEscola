import { prisma } from '../../src/lib/prisma.js'
import { signToken } from '../../src/lib/jwt.js'
import { gerarHashSenha } from '../../src/lib/senha.js'
import { PerfilAcesso } from '../../src/constants/perfilAcesso.js'
import { EstadoEditorial } from '../../src/constants/estadoEditorial.js'

// Apaga todos os dados (mantém o histórico de migrations).
export async function limparBanco() {
  const tabelas = await prisma.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables
    WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`
  const lista = tabelas.map(({ tablename }) => `"${tablename}"`).join(', ')
  await prisma.$executeRawUnsafe(`TRUNCATE ${lista} CASCADE`)
}

export const SENHA_PADRAO = 'senhaForte1'
let contador = 0

export interface UsuarioDeTeste {
  id: string
  email: string
  nomeCompleto: string
  token: string
}

// Cria uma conta e devolve um token de acesso válido para ela.
export async function criarUsuario(
  perfilAcesso: string = PerfilAcesso.PARTICIPANTE,
  dados: { nomeCompleto?: string; email?: string } = {},
): Promise<UsuarioDeTeste> {
  contador += 1
  const usuario = await prisma.usuario.create({
    data: {
      nomeCompleto: dados.nomeCompleto ?? `${perfilAcesso} ${contador}`,
      email: dados.email ?? `usuario${contador}@teste.test`,
      senhaHash: await gerarHashSenha(SENHA_PADRAO),
      perfilAcesso,
    },
  })
  return {
    id: usuario.id,
    email: usuario.email,
    nomeCompleto: usuario.nomeCompleto,
    token: signToken({ sub: usuario.id, perfilAcesso, ver: usuario.versaoToken }),
  }
}

export const criarAdmin = () => criarUsuario(PerfilAcesso.ADMINISTRADOR)
export const criarAutor = () => criarUsuario(PerfilAcesso.AUTOR)
export const criarParticipante = () => criarUsuario(PerfilAcesso.PARTICIPANTE)

// Micromódulo com uma unidade de texto, já publicado e com o autor informado.
export async function criarMicromoduloPublicado(
  autorId?: string,
  titulo = 'Micromódulo publicado',
) {
  return prisma.micromodulo.create({
    data: {
      titulo,
      status: EstadoEditorial.PUBLICADO,
      unidadesConteudo: { create: { tipoConteudo: 'TEXTO', ordem: 1, conteudoTexto: 'Conteúdo' } },
      ...(autorId ? { autores: { create: { usuarioId: autorId } } } : {}),
    },
  })
}

export { prisma }

// Questão gravada direto no banco, para quem só precisa cumprir o requisito de publicação.
export async function criarQuestaoNoBanco(micromoduloId: string) {
  return prisma.questao.create({
    data: {
      micromoduloId,
      enunciado: 'Questão de teste',
      alternativas: {
        create: [
          { texto: 'Certa', isCorreta: true },
          { texto: 'Errada', isCorreta: false },
        ],
      },
    },
  })
}
