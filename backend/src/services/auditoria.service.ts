import type { Prisma } from '../generated/prisma/client.js'
import { prisma } from '../lib/prisma.js'
import type { AcaoAuditada } from '../constants/acaoAuditada.js'
import type { ListarRegistrosQuery } from '../schemas/auditoria.schemas.js'

interface RegistroAcesso {
  usuarioId: string
  acao: AcaoAuditada
  usuarioAlvoId?: string
  detalhe?: string
}

// Seção 2.3 — registra um acesso sensível. Aceita a transação de quem chama, para
// o registro só existir se a operação também for gravada.
export async function registrarAcesso(
  registro: RegistroAcesso,
  cliente: Prisma.TransactionClient = prisma,
) {
  await cliente.registroAcesso.create({
    data: {
      usuarioId: registro.usuarioId,
      acao: registro.acao,
      usuarioAlvoId: registro.usuarioAlvoId ?? null,
      detalhe: registro.detalhe ?? null,
    },
  })
}

const usuarioResumo = { select: { id: true, nomeCompleto: true } } as const

// Registros do mais recente ao mais antigo. Os registros permanecem mesmo se as
// contas envolvidas forem excluídas (usuario e usuarioAlvo ficam nulos).
export async function listarRegistros(filtros: ListarRegistrosQuery) {
  const where: Prisma.RegistroAcessoWhereInput = {
    ...(filtros.acao ? { acao: filtros.acao } : {}),
    ...(filtros.usuarioId
      ? { OR: [{ usuarioId: filtros.usuarioId }, { usuarioAlvoId: filtros.usuarioId }] }
      : {}),
  }

  const [total, registros] = await prisma.$transaction([
    prisma.registroAcesso.count({ where }),
    prisma.registroAcesso.findMany({
      where,
      orderBy: { registradoEm: 'desc' },
      skip: (filtros.pagina - 1) * filtros.porPagina,
      take: filtros.porPagina,
      select: {
        id: true,
        acao: true,
        detalhe: true,
        registradoEm: true,
        usuario: usuarioResumo,
        usuarioAlvo: usuarioResumo,
      },
    }),
  ])

  return { itens: registros, total, pagina: filtros.pagina, porPagina: filtros.porPagina }
}
