import { randomBytes } from 'node:crypto'

// Gera um identificador pseudonimizado aleatório e opaco,
// não derivado diretamente de dados pessoais, como CPF ou e-mail.
// A pseudonimização reduz a exposição de identificadores diretos,
// mas não garante anonimização nem elimina riscos de reidentificação.
export function gerarIdentificadorPseudonimo(): string {
  return `part_${randomBytes(16).toString('hex')}`
}
