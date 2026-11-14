import type { Prisma } from '../generated/prisma/client.js'
import { prisma } from '../lib/prisma.js'
import {
  gerarCodigoValidacao,
  montarUrlValidacao,
  gerarQrCode,
} from '../lib/certificado.js'
import { buscarIdentidadePorParticipante } from './identidadeLongitudinal.service.js'
import { calcularProgresso } from './progresso.service.js'
import { conflict, forbidden, notFound } from '../errors/app-error.js'
import type { ListarCertificadosQuery } from '../schemas/certificado.schemas.js'

const TIPO_APROVACAO = 'APROVACAO'
const TIPO_PARTICIPACAO = 'PARTICIPACAO'
const NOTA_MINIMA_APROVACAO = 60
const MAX_TENTATIVAS = 3

function temCodigoPrisma(error: unknown, codigo: string) {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === codigo
}

async function exigirIdentidade(usuarioId: string) {
  const identidade = await buscarIdentidadePorParticipante(usuarioId)
  if (!identidade) throw forbidden('Somente participantes possuem certificados.')
  return identidade
}

// Tentativas concluídas da avaliação final do micromódulo e a maior nota entre elas.
async function resumirAvaliacaoFinal(identidadeId: string, micromoduloId: string) {
  const avaliacao = await prisma.avaliacao.findUnique({
    where: { micromoduloId_tipo: { micromoduloId, tipo: 'AVALIACAO_FINAL' } },
    select: { id: true },
  })
  if (!avaliacao) return { tentativas: 0, melhorNota: null, emAndamento: 0 }

  const { _count, _max } = await prisma.tentativa.aggregate({
    where: {
      identidadeLongitudinalId: identidadeId,
      avaliacaoId: avaliacao.id,
      status: 'CONCLUIDA',
    },
    _count: { _all: true },
    _max: { nota: true },
  })

  const emAndamento = await prisma.tentativa.count({
    where: {
      identidadeLongitudinalId: identidadeId,
      avaliacaoId: avaliacao.id,
      status: 'EM_ANDAMENTO',
    },
  })

  return {
    emAndamento,
    tentativas: _count._all,
    melhorNota: _max.nota === null || _max.nota === undefined ? null : Number(_max.nota),
  }
}

// RF05/RF07 — emitir o certificado encerra a avaliação final. Ele sai depois do
// conteúdo concluído (unidades e atividade obrigatória) e de ao menos uma tentativa
// concluída: APROVACAO quando a maior nota atinge 60%, PARTICIPACAO caso contrário.
// Tentativas restantes não impedem o encerramento, mas ele é irreversível: com
// tentativas restantes, a emissão só acontece com encerrarAvaliacao explícito.
async function avaliarElegibilidade(
  identidadeId: string,
  micromoduloId: string,
  encerrarAvaliacao: boolean,
) {
  const { concluido } = await calcularProgresso(identidadeId, micromoduloId)
  if (!concluido) {
    throw conflict('Conclua o conteúdo do micromódulo antes de emitir o certificado.')
  }

  const { tentativas, melhorNota, emAndamento } = await resumirAvaliacaoFinal(
    identidadeId,
    micromoduloId,
  )
  if (emAndamento > 0) {
    throw conflict('Conclua a tentativa em andamento antes de encerrar a avaliação final.')
  }
  const restantes = MAX_TENTATIVAS - tentativas
  if (tentativas > 0 && restantes > 0 && !encerrarAvaliacao) {
    throw conflict(
      `Ainda há ${restantes} tentativa(s) da avaliação final. Emitir o certificado encerra a avaliação e descarta essas tentativas; para confirmar, envie encerrarAvaliacao: true.`,
    )
  }
  if (melhorNota !== null && melhorNota >= NOTA_MINIMA_APROVACAO) return TIPO_APROVACAO
  if (tentativas > 0) return TIPO_PARTICIPACAO

  throw conflict('Realize a avaliação final antes de emitir o certificado.')
}

// RF19 — conteúdo do certificado: nome e CPF vêm do cadastro do participante;
// título e carga horária (duração estimada, em minutos), do micromódulo. A data
// de conclusão é a data de emissão. O selo institucional é fixo e faz parte do
// modelo visual (frontend).
async function montarCertificado(certificado: {
  codigoValidacao: string
  tipo: string
  dataEmissao: Date
  micromoduloId: string
  participanteUsuarioId: string
}) {
  const [micromodulo, participante] = await Promise.all([
    prisma.micromodulo.findUnique({
      where: { id: certificado.micromoduloId },
      select: { id: true, titulo: true, duracaoEstimadaMinutos: true },
    }),
    prisma.participante.findUnique({
      where: { usuarioId: certificado.participanteUsuarioId },
      select: { cpf: true, usuario: { select: { nomeCompleto: true } } },
    }),
  ])
  const url = montarUrlValidacao(certificado.codigoValidacao)

  return {
    codigoValidacao: certificado.codigoValidacao,
    tipo: certificado.tipo,
    dataEmissao: certificado.dataEmissao,
    dataConclusao: certificado.dataEmissao,
    participante: participante && {
      nomeCompleto: participante.usuario.nomeCompleto,
      cpf: participante.cpf,
    },
    micromodulo: micromodulo && {
      id: micromodulo.id,
      titulo: micromodulo.titulo,
      cargaHorariaMinutos: micromodulo.duracaoEstimadaMinutos,
    },
    urlValidacao: url,
    qrCode: await gerarQrCode(url),
  }
}

// RF07 — emite o certificado automaticamente ao concluir o micromódulo.
// Idempotente: se já existe, devolve o mesmo (não reemite nem troca o tipo).
export async function emitirCertificado(
  usuarioId: string,
  micromoduloId: string,
  encerrarAvaliacao = false,
) {
  const identidade = await exigirIdentidade(usuarioId)

  const chave = {
    participanteUsuarioId_micromoduloId: { participanteUsuarioId: usuarioId, micromoduloId },
  }

  const existente = await prisma.certificado.findUnique({ where: chave })
  if (existente) return { novo: false, certificado: await montarCertificado(existente) }

  const tipo = await avaliarElegibilidade(identidade.id, micromoduloId, encerrarAvaliacao)

  try {
    const criado = await prisma.certificado.create({
      data: {
        participanteUsuarioId: usuarioId,
        micromoduloId,
        tipo,
        codigoValidacao: gerarCodigoValidacao(),
        dataEmissao: new Date(),
      },
    })
    return { novo: true, certificado: await montarCertificado(criado) }
  } catch (error) {
    // Dois pedidos simultâneos: o segundo esbarra na restrição única e devolve o já emitido.
    if (!temCodigoPrisma(error, 'P2002')) throw error
    const emitido = await prisma.certificado.findUnique({ where: chave })
    if (!emitido) throw error
    return { novo: false, certificado: await montarCertificado(emitido) }
  }
}

// RF07 — certificado do participante para um micromódulo (404 se não emitido).
export async function obterCertificadoDoParticipante(usuarioId: string, micromoduloId: string) {
  await exigirIdentidade(usuarioId)

  const certificado = await prisma.certificado.findUnique({
    where: {
      participanteUsuarioId_micromoduloId: { participanteUsuarioId: usuarioId, micromoduloId },
    },
  })
  if (!certificado) throw notFound('Certificado ainda não emitido para este micromódulo.')

  return montarCertificado(certificado)
}

// RF08/TL14 — validação pública por código (sem autenticação). Mostra o essencial
// para conferir a autenticidade: nome, micromódulo, carga horária, tipo e data.
// O CPF nunca aparece aqui.
export async function validarPorCodigo(codigo: string) {
  const certificado = await prisma.certificado.findUnique({
    where: { codigoValidacao: codigo },
    select: {
      tipo: true,
      dataEmissao: true,
      micromodulo: { select: { titulo: true, duracaoEstimadaMinutos: true } },
      participante: { select: { usuario: { select: { nomeCompleto: true } } } },
    },
  })

  if (!certificado) {
    throw notFound('Certificado não encontrado. Verifique o código informado.')
  }

  return {
    valido: true,
    nomeParticipante: certificado.participante.usuario.nomeCompleto,
    micromodulo: certificado.micromodulo.titulo,
    cargaHorariaMinutos: certificado.micromodulo.duracaoEstimadaMinutos,
    tipo: certificado.tipo,
    dataEmissao: certificado.dataEmissao,
    dataConclusao: certificado.dataEmissao,
    codigoValidacao: codigo,
  }
}

// RF19 — gestão dos certificados emitidos pelo administrador. Sem CPF: para
// identificar o participante bastam o nome e o e-mail.
export async function listarCertificados(filtros: ListarCertificadosQuery) {
  const where: Prisma.CertificadoWhereInput = {
    ...(filtros.micromoduloId ? { micromoduloId: filtros.micromoduloId } : {}),
    ...(filtros.tipo ? { tipo: filtros.tipo } : {}),
    ...(filtros.busca
      ? {
          OR: [
            { codigoValidacao: { contains: filtros.busca, mode: 'insensitive' } },
            {
              participante: {
                usuario: { nomeCompleto: { contains: filtros.busca, mode: 'insensitive' } },
              },
            },
          ],
        }
      : {}),
  }

  const [total, certificados] = await prisma.$transaction([
    prisma.certificado.count({ where }),
    prisma.certificado.findMany({
      where,
      orderBy: { dataEmissao: 'desc' },
      skip: (filtros.pagina - 1) * filtros.porPagina,
      take: filtros.porPagina,
      select: {
        codigoValidacao: true,
        tipo: true,
        dataEmissao: true,
        micromodulo: { select: { id: true, titulo: true, duracaoEstimadaMinutos: true } },
        participante: {
          select: { usuario: { select: { id: true, nomeCompleto: true, email: true } } },
        },
      },
    }),
  ])

  return {
    itens: certificados.map((certificado) => ({
      codigoValidacao: certificado.codigoValidacao,
      tipo: certificado.tipo,
      dataEmissao: certificado.dataEmissao,
      micromodulo: {
        id: certificado.micromodulo.id,
        titulo: certificado.micromodulo.titulo,
        cargaHorariaMinutos: certificado.micromodulo.duracaoEstimadaMinutos,
      },
      participante: certificado.participante.usuario,
    })),
    total,
    pagina: filtros.pagina,
    porPagina: filtros.porPagina,
  }
}
