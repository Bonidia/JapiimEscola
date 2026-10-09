// Estende o tipo Request do Express para carregar o usuário autenticado
declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string
        perfilAcesso: string
      }
    }
  }
}

export {}
