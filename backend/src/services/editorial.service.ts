import { prisma } from '../lib/prisma.js'
import type { Prisma } from '../generated/prisma/client.js'
import { badRequest, conflict, forbidden, notFound } from '../errors/app-error.js'
import { PerfilAcesso } from '../constants/perfilAcesso.js'
import { AcaoEditorial, EstadoEditorial } from '../constants/estadoEditorial.js'

function temCodigoPrisma(error: unknown, codigo: string) {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === codigo
}

export interface UsuarioAutenticado {
  id: string
  perfilAcesso: string
}

// RF22 — o participante só enxerga conteúdo publicado; autores e administradores
// veem também rascunhos e itens em revisão.
export function filtroVisibilidade(perfilAcesso: string) {
  return perfilAcesso === PerfilAcesso.PARTICIPANTE ? { status: EstadoEditorial.PUBLICADO } : {}
}

export function podeVerNaoPublicados(perfilAcesso: string) {
  return perfilAcesso !== PerfilAcesso.PARTICIPANTE
}

// RF10 — a jornada (diagnóstico, avaliação final, atividade e progresso) só
// acontece em micromódulo publicado, seja qual for o perfil de quem a faz.
// Fora de publicação, o micromódulo é tratado como inexistente.
export async function exigirMicromoduloPublicado(micromoduloId: string) {
  const micromodulo = await prisma.micromodulo.findUnique({
    where: { id: micromoduloId, status: EstadoEditorial.PUBLICADO },
    select: { id: true },
  })
  if (!micromodulo) throw notFound('Micromódulo não encontrado.')
}

// Para o participante, um micromódulo não publicado é tratado como inexistente.
export async function garantirMicromoduloVisivel(micromoduloId: string, perfilAcesso: string) {
  if (podeVerNaoPublicados(perfilAcesso)) return
  await exigirMicromoduloPublicado(micromoduloId)
}

interface RegistroHistorico {
  micromoduloId: string
  usuarioId: string
  acao: string
  estadoAnterior?: string
  estadoNovo?: string
  detalhe?: string
}

// Recebe o cliente da transação para que a alteração e o registro sejam gravados juntos.
export async function registrarHistorico(
  cliente: Prisma.TransactionClient,
  registro: RegistroHistorico,
) {
  await cliente.historicoEditorial.create({ data: registro })
}

// Para alterações feitas pelos serviços de conteúdo (unidades e questões).
export async function registrarEdicao(micromoduloId: string, usuarioId: string, detalhe: string) {
  await registrarHistorico(prisma, {
    micromoduloId,
    usuarioId,
    acao: AcaoEditorial.EDICAO,
    detalhe,
  })
}

// RF22 — o autor só altera os micromódulos em que está registrado como autor; o
// administrador altera qualquer um.
export async function garantirPodeEditarMicromodulo(
  usuario: UsuarioAutenticado,
  micromoduloId: string,
) {
  const micromodulo = await prisma.micromodulo.findUnique({
    where: { id: micromoduloId },
    select: { autores: { where: { usuarioId: usuario.id }, select: { usuarioId: true } } },
  })

  if (!micromodulo) throw notFound('Micromódulo não encontrado.')

  if (usuario.perfilAcesso !== PerfilAcesso.ADMINISTRADOR && micromodulo.autores.length === 0) {
    throw forbidden('Apenas os autores deste micromódulo ou um administrador podem alterá-lo.')
  }
}

// RF22 — rascunho, revisão e publicação. Publicar exige ao menos uma unidade de
// conteúdo e uma questão, sem a qual não há diagnóstico nem avaliação final (RF03/RF05). Como só micromódulos publicados entram em formações, um micromódulo
// associado a alguma formação não pode sair de publicação.
export async function alterarEstadoMicromodulo(id: string, novoEstado: string, usuarioId: string) {
  const micromodulo = await prisma.micromodulo.findUnique({
    where: { id },
    select: {
      status: true,
      duracaoEstimadaMinutos: true,
      _count: { select: { unidadesConteudo: true, formacoes: true, questoes: true } },
      atividade: { select: { _count: { select: { perguntas: true } } } },
    },
  })

  if (!micromodulo) throw notFound('Micromódulo não encontrado.')

  const estadoAnterior = micromodulo.status
  if (estadoAnterior === novoEstado) {
    throw badRequest(`O micromódulo já está no estado ${novoEstado}.`)
  }

  if (novoEstado === EstadoEditorial.PUBLICADO && micromodulo._count.unidadesConteudo === 0) {
    throw conflict('Adicione ao menos uma unidade de conteúdo antes de publicar o micromódulo.')
  }

  if (novoEstado === EstadoEditorial.PUBLICADO && micromodulo._count.questoes === 0) {
    throw conflict('Adicione ao menos uma questão antes de publicar o micromódulo.')
  }

  // RF15 — a atividade obrigatória é de escolha única: sem perguntas, o
  // participante não teria como respondê-la e não concluiria o micromódulo.
  if (
    novoEstado === EstadoEditorial.PUBLICADO &&
    micromodulo.atividade !== null &&
    micromodulo.atividade._count.perguntas === 0
  ) {
    throw conflict('Cadastre as perguntas da atividade antes de publicar o micromódulo.')
  }

  // RF19 — a duração estimada é a carga horária do certificado.
  if (novoEstado === EstadoEditorial.PUBLICADO && micromodulo.duracaoEstimadaMinutos === null) {
    throw conflict('Informe a duração estimada antes de publicar o micromódulo.')
  }

  if (estadoAnterior === EstadoEditorial.PUBLICADO && micromodulo._count.formacoes > 0) {
    throw conflict(
      'O micromódulo está associado a formações. Desassocie-o antes de tirá-lo de publicação.',
    )
  }

  await prisma.$transaction(async (tx) => {
    // A condição no estado anterior impede que duas mudanças simultâneas gravem
    // um histórico inconsistente.
    const { count } = await tx.micromodulo.updateMany({
      where: { id, status: estadoAnterior },
      data: { status: novoEstado },
    })
    if (count === 0) {
      throw conflict(
        'O estado do micromódulo foi alterado por outra pessoa. Recarregue e tente novamente.',
      )
    }

    await registrarHistorico(tx, {
      micromoduloId: id,
      usuarioId,
      acao: AcaoEditorial.MUDANCA_ESTADO,
      estadoAnterior,
      estadoNovo: novoEstado,
    })
  })
}

async function garantirMicromodulo(id: string) {
  const micromodulo = await prisma.micromodulo.findUnique({ where: { id }, select: { id: true } })
  if (!micromodulo) throw notFound('Micromódulo não encontrado.')
}

// RF22 — histórico editorial, do registro mais recente para o mais antigo.
export async function listarHistorico(micromoduloId: string) {
  await garantirMicromodulo(micromoduloId)

  return prisma.historicoEditorial.findMany({
    where: { micromoduloId },
    orderBy: { registradoEm: 'desc' },
    select: {
      id: true,
      acao: true,
      estadoAnterior: true,
      estadoNovo: true,
      detalhe: true,
      registradoEm: true,
      usuario: { select: { id: true, nomeCompleto: true } },
    },
  })
}

export async function listarAutores(micromoduloId: string) {
  await garantirMicromodulo(micromoduloId)

  const autores = await prisma.autorMicromodulo.findMany({
    where: { micromoduloId },
    orderBy: { usuario: { nomeCompleto: 'asc' } },
    select: {
      atribuidoEm: true,
      usuario: { select: { id: true, nomeCompleto: true, email: true, perfilAcesso: true } },
    },
  })

  return autores.map(({ usuario, atribuidoEm }) => ({ ...usuario, atribuidoEm }))
}

// RF22 — o administrador define quem é autor de cada micromódulo. Só contas com
// perfil de autor ou administrador podem ser autoras.
export async function adicionarAutor(
  micromoduloId: string,
  usuarioId: string,
  administradorId: string,
) {
  await garantirMicromodulo(micromoduloId)

  const usuario = await prisma.usuario.findUnique({
    where: { id: usuarioId },
    select: { nomeCompleto: true, perfilAcesso: true },
  })
  if (!usuario) throw notFound('Usuário não encontrado.')

  if (usuario.perfilAcesso === PerfilAcesso.PARTICIPANTE) {
    throw badRequest('Somente usuários com perfil AUTOR ou ADMINISTRADOR podem ser autores.')
  }

  try {
    await prisma.$transaction(async (tx) => {
      await tx.autorMicromodulo.create({ data: { micromoduloId, usuarioId } })
      await registrarHistorico(tx, {
        micromoduloId,
        usuarioId: administradorId,
        acao: AcaoEditorial.AUTORIA,
        detalhe: `Autor adicionado: ${usuario.nomeCompleto}.`,
      })
    })
  } catch (error) {
    if (temCodigoPrisma(error, 'P2002')) throw conflict('O usuário já é autor deste micromódulo.')
    throw error
  }

  return listarAutores(micromoduloId)
}

export async function removerAutor(
  micromoduloId: string,
  usuarioId: string,
  administradorId: string,
) {
  await garantirMicromodulo(micromoduloId)

  const autoria = await prisma.autorMicromodulo.findUnique({
    where: { usuarioId_micromoduloId: { usuarioId, micromoduloId } },
    select: { usuario: { select: { nomeCompleto: true } } },
  })
  if (!autoria) throw notFound('O usuário não é autor deste micromódulo.')

  await prisma.$transaction(async (tx) => {
    const { count } = await tx.autorMicromodulo.deleteMany({ where: { usuarioId, micromoduloId } })
    if (count === 0) throw notFound('O usuário não é autor deste micromódulo.')

    await registrarHistorico(tx, {
      micromoduloId,
      usuarioId: administradorId,
      acao: AcaoEditorial.AUTORIA,
      detalhe: `Autor removido: ${autoria.usuario.nomeCompleto}.`,
    })
  })

  return listarAutores(micromoduloId)
}
