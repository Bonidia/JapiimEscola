import type { NextFunction, Request, Response } from 'express'
import { z } from 'zod'
import { unauthorized } from '../errors/app-error.js'
import { garantirPodeEditarMicromodulo } from '../services/editorial.service.js'

const idSchema = z.uuid()

// RF22 — guarda de autoria: o autor só altera micromódulos dos quais é autor; o
// administrador altera qualquer um. Deve ser usado depois de authenticate e
// authorize. `parametro` é o nome do parâmetro de rota com o id do micromódulo.
export function exigirAutoria(parametro: 'id' | 'micromoduloId') {
  return async (request: Request, _response: Response, next: NextFunction) => {
    if (!request.user) {
      throw unauthorized('Usuário não autenticado.')
    }

    // Um id malformado segue adiante e é recusado pela validação do controller (422).
    const id = idSchema.safeParse(request.params[parametro])
    if (id.success) {
      await garantirPodeEditarMicromodulo(request.user, id.data)
    }

    next()
  }
}
