import bcrypt from 'bcryptjs'

// Custo do bcrypt. 10 rodadas é um bom equilíbrio entre segurança e desempenho.
const ROUNDS = 10

// Gera o hash de uma senha em texto puro (RNF05 — senhas nunca são armazenadas em claro).
export async function gerarHashSenha(senha: string): Promise<string> {
  return bcrypt.hash(senha, ROUNDS)
}

// Confere uma senha em texto puro contra o hash armazenado.
export async function conferirSenha(senha: string, hash: string): Promise<boolean> {
  return bcrypt.compare(senha, hash)
}
