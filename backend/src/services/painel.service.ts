import { prisma } from '../lib/prisma.js'
import { EstadoEditorial } from '../constants/estadoEditorial.js'
import { PerfilAcesso } from '../constants/perfilAcesso.js'

const ESTADOS = Object.values(EstadoEditorial)
const CATEGORIAS = ['EDUCADOR', 'ESTUDANTE', 'OUTRO']
const TIPOS_CERTIFICADO = ['APROVACAO', 'PARTICIPACAO']

// Transforma o resultado de um groupBy em { valor: total }, com zero para os ausentes.
function contar<T extends { _count: { _all: number } }>(
  grupos: T[],
  campo: keyof T,
  valores: string[],
) {
  const porValor = Object.fromEntries(valores.map((valor) => [valor, 0]))
  for (const grupo of grupos) porValor[String(grupo[campo])] = grupo._count._all
  return porValor
}

const somar = (porValor: Record<string, number>) =>
  Object.values(porValor).reduce((total, valor) => total + valor, 0)

// TL15 — visão geral para o administrador: formações e micromódulos por estado
// editorial, participantes e certificados. Só contagens operacionais: nenhum
// dado individual nem de desempenho, que ficam nas exportações de pesquisa.
export async function obterPainel() {
  const participante = { perfilAcesso: PerfilAcesso.PARTICIPANTE }

  const [formacoes, micromodulos, categorias, participantesAtivos, certificados] =
    await Promise.all([
      prisma.formacao.groupBy({ by: ['status'], _count: { _all: true } }),
      prisma.micromodulo.groupBy({ by: ['status'], _count: { _all: true } }),
      prisma.participante.groupBy({
        by: ['categoria'],
        where: { usuario: participante },
        _count: { _all: true },
      }),
      // Mesma base do total (cadastros de participante), para ativos nunca passar dele.
      prisma.participante.count({ where: { usuario: { ...participante, ativo: true } } }),
      prisma.certificado.groupBy({ by: ['tipo'], _count: { _all: true } }),
    ])

  const formacoesPorEstado = contar(formacoes, 'status', ESTADOS)
  const micromodulosPorEstado = contar(micromodulos, 'status', ESTADOS)
  const participantesPorCategoria = contar(categorias, 'categoria', CATEGORIAS)
  const certificadosPorTipo = contar(certificados, 'tipo', TIPOS_CERTIFICADO)

  return {
    formacoes: { total: somar(formacoesPorEstado), porEstado: formacoesPorEstado },
    micromodulos: { total: somar(micromodulosPorEstado), porEstado: micromodulosPorEstado },
    participantes: {
      total: somar(participantesPorCategoria),
      ativos: participantesAtivos,
      porCategoria: participantesPorCategoria,
    },
    certificados: { total: somar(certificadosPorTipo), porTipo: certificadosPorTipo },
  }
}
