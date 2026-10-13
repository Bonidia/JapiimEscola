import { randomBytes } from 'node:crypto'

// Gera um identificador pseudonimizado opaco e não reversível.
// De propósito NÃO é derivado de dados pessoais (CPF, e-mail), para que os
// dados de pesquisa não possam ser religados ao participante.
export function gerarIdentificadorPseudonimo(): string {
  return `part_${randomBytes(16).toString('hex')}`
}
