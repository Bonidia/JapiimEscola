import { prisma } from '../lib/prisma.js'
import type { Prisma } from '../generated/prisma/client.js'
import { gerarIdentificadorPseudonimo } from '../lib/pseudonimo.js'

// Aceita tanto o prisma normal quanto um client de transação,
// para que a criação da identidade rode dentro do cadastro (mesma transação).
type DbClient = Prisma.TransactionClient

// Cria a identidade longitudinal (pseudônimo) de um participante.
// Deve ser chamada no cadastro, logo após criar o participante.
// Existe no máximo uma identidade por participante (UNIQUE no banco).
export async function criarIdentidadeLongitudinal(
  participanteUsuarioId: string,
  client: DbClient = prisma,
) {
  return client.identidadeLongitudinal.create({
    data: {
      participanteUsuarioId,
      identificadorPseudonimo: gerarIdentificadorPseudonimo(),
    },
  })
}

// Busca a identidade longitudinal de um participante (ou null se não existir).
// Usada por progresso, tentativas e respostas para referenciar a identidade
// pseudonimizada em vez dos dados pessoais.
export async function buscarIdentidadePorParticipante(
  participanteUsuarioId: string,
  client: DbClient = prisma,
) {
  return client.identidadeLongitudinal.findUnique({
    where: { participanteUsuarioId },
  })
}
