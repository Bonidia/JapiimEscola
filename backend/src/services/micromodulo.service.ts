import { prisma } from '../lib/prisma.js'
import { conflict, notFound } from '../errors/app-error.js'
import { conteudoBloqueadoPeloDiagnostico } from './unidadeConteudo.service.js'
import { AcaoEditorial, EstadoEditorial } from '../constants/estadoEditorial.js'
import {
  filtroVisibilidade,
  podeVerNaoPublicados,
  registrarHistorico,
  type UsuarioAutenticado,
} from './editorial.service.js'
import type {
  AtualizarMicromoduloInput,
  CriarMicromoduloInput,
} from '../schemas/micromodulo.schemas.js'

function temCodigoPrisma(error: unknown, codigo: string) {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === codigo
}

// RF04/RF10 — catálogo de micromódulos, com o total de unidades de conteúdo e de
// formações em que cada um é usado. RF22 — participantes veem só os publicados.
// TL16 — autores e administradores também recebem os autores de cada um.
export async function listarMicromodulos(perfilAcesso: string) {
  const comAutores = podeVerNaoPublicados(perfilAcesso)

  const micromodulos = await prisma.micromodulo.findMany({
    where: filtroVisibilidade(perfilAcesso),
    orderBy: { titulo: 'asc' },
    include: {
      _count: { select: { unidadesConteudo: true, formacoes: true } },
      autores: {
        orderBy: { usuario: { nomeCompleto: 'asc' } },
        select: { usuario: { select: { id: true, nomeCompleto: true } } },
      },
    },
  })

  return micromodulos.map(({ _count, autores, ...micromodulo }) => ({
    ...micromodulo,
    totalUnidades: _count.unidadesConteudo,
    totalFormacoes: _count.formacoes,
    ...(comAutores ? { autores: autores.map(({ usuario }) => usuario) } : {}),
  }))
}

// Micromódulo com suas unidades de conteúdo em ordem, as formações que o utilizam
// e, para autores e administradores, seus autores. Para o participante, um
// micromódulo não publicado é tratado como inexistente.
// RF03 — antes do diagnóstico, o participante recebe a sequência das unidades
// (id, ordem e tipo) sem o texto nem a mídia, e conteudoLiberado vem falso.
export async function buscarMicromodulo(id: string, perfilAcesso: string, usuarioId?: string) {
  const comAutores = podeVerNaoPublicados(perfilAcesso)

  const micromodulo = await prisma.micromodulo.findUnique({
    where: { id, ...filtroVisibilidade(perfilAcesso) },
    include: {
      unidadesConteudo: {
        orderBy: { ordem: 'asc' },
        select: { id: true, ordem: true, tipoConteudo: true, conteudoTexto: true, urlMidia: true },
      },
      formacoes: {
        where: { formacao: filtroVisibilidade(perfilAcesso) },
        orderBy: { formacao: { titulo: 'asc' } },
        include: { formacao: { select: { id: true, titulo: true, status: true } } },
      },
      autores: {
        orderBy: { usuario: { nomeCompleto: 'asc' } },
        select: { usuario: { select: { id: true, nomeCompleto: true } } },
      },
    },
  })

  if (!micromodulo) throw notFound('Micromódulo não encontrado.')

  const { unidadesConteudo, formacoes, autores, ...dadosMicromodulo } = micromodulo
  const bloqueado =
    usuarioId !== undefined && (await conteudoBloqueadoPeloDiagnostico(usuarioId, perfilAcesso, id))

  return {
    ...dadosMicromodulo,
    conteudoLiberado: !bloqueado,
    unidadesConteudo: bloqueado
      ? unidadesConteudo.map((unidade) => ({ ...unidade, conteudoTexto: null, urlMidia: null }))
      : unidadesConteudo,
    formacoes: formacoes.map((vinculo) => ({ ...vinculo.formacao, ordem: vinculo.ordem })),
    ...(comAutores ? { autores: autores.map((autoria) => autoria.usuario) } : {}),
  }
}

// RF22 — o micromódulo nasce como rascunho e quem o cria passa a ser seu autor.
export async function criarMicromodulo(input: CriarMicromoduloInput, usuario: UsuarioAutenticado) {
  const micromodulo = await prisma.$transaction(async (tx) => {
    const criado = await tx.micromodulo.create({
      data: { ...input, autores: { create: { usuarioId: usuario.id } } },
    })
    await registrarHistorico(tx, {
      micromoduloId: criado.id,
      usuarioId: usuario.id,
      acao: AcaoEditorial.CRIACAO,
      estadoNovo: EstadoEditorial.RASCUNHO,
    })
    return criado
  })

  return buscarMicromodulo(micromodulo.id, usuario.perfilAcesso)
}

export async function atualizarMicromodulo(
  id: string,
  input: AtualizarMicromoduloInput,
  usuario: UsuarioAutenticado,
) {
  // RF19 — a duração estimada é a carga horária do certificado: o micromódulo
  // publicado não pode ficar sem ela.
  if (input.duracaoEstimadaMinutos === null) {
    const atual = await prisma.micromodulo.findUnique({ where: { id }, select: { status: true } })
    if (atual?.status === EstadoEditorial.PUBLICADO) {
      throw conflict('Um micromódulo publicado precisa manter a duração estimada.')
    }
  }

  try {
    await prisma.$transaction(async (tx) => {
      await tx.micromodulo.update({ where: { id }, data: input })
      await registrarHistorico(tx, {
        micromoduloId: id,
        usuarioId: usuario.id,
        acao: AcaoEditorial.EDICAO,
        detalhe: `Campos alterados: ${Object.keys(input).join(', ')}.`,
      })
    })
  } catch (error) {
    if (temCodigoPrisma(error, 'P2025')) throw notFound('Micromódulo não encontrado.')
    throw error
  }

  return buscarMicromodulo(id, usuario.perfilAcesso)
}

// Remove o micromódulo com sua estrutura (unidades, atividade, avaliações e questões).
// O cascade do banco também apagaria progresso, tentativas, respostas e certificados
// dos participantes, por isso a exclusão é recusada quando já existem esses
// registros. Também é recusada enquanto ele estiver em alguma formação, para que a
// remoção da formação seja uma decisão explícita.
export async function removerMicromodulo(id: string) {
  const micromodulo = await prisma.micromodulo.findUnique({
    where: { id },
    include: { _count: { select: { formacoes: true, progressos: true, certificados: true } } },
  })

  if (!micromodulo) throw notFound('Micromódulo não encontrado.')

  if (micromodulo._count.formacoes > 0) {
    throw conflict('O micromódulo está associado a formações. Desassocie-o antes de excluir.')
  }

  const [tentativas, respostasAtividade] = await Promise.all([
    prisma.tentativa.count({ where: { avaliacao: { micromoduloId: id } } }),
    prisma.respostaAtividade.count({ where: { pergunta: { atividade: { micromoduloId: id } } } }),
  ])

  const possuiRegistrosDeParticipantes =
    micromodulo._count.progressos > 0 ||
    micromodulo._count.certificados > 0 ||
    tentativas > 0 ||
    respostasAtividade > 0

  if (possuiRegistrosDeParticipantes) {
    throw conflict(
      'O micromódulo possui progresso, avaliações ou certificados de participantes e não pode ser excluído.',
    )
  }

  try {
    await prisma.micromodulo.delete({ where: { id } })
  } catch (error) {
    if (temCodigoPrisma(error, 'P2025')) throw notFound('Micromódulo não encontrado.')
    throw error
  }
}
