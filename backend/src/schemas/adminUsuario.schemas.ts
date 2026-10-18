import { z } from 'zod'
import { PerfilAcesso } from '../constants/perfilAcesso.js'

// Validar o formato evita que um id malformado chegue ao banco e vire erro 500.
export const usuarioIdParamSchema = z.object({
  id: z.uuid('Identificador de usuário inválido.'),
})

// Filtros da listagem. Os valores chegam como texto na query string.
export const listarUsuariosQuerySchema = z.object({
  perfil: z.enum(PerfilAcesso).optional(),
  busca: z.string().trim().min(1).max(100).optional(),
  pagina: z.coerce.number().int().positive().default(1),
  porPagina: z.coerce.number().int().min(1).max(100).default(20),
})

// RF17 — concessão de permissões: define o perfil de acesso da conta.
export const alterarPerfilSchema = z.object({
  perfilAcesso: z.enum(PerfilAcesso),
})

export type ListarUsuariosQuery = z.infer<typeof listarUsuariosQuerySchema>
export type AlterarPerfilInput = z.infer<typeof alterarPerfilSchema>
