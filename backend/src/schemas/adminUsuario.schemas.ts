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
  ativo: z
    .enum(['true', 'false'])
    .transform((valor) => valor === 'true')
    .optional(),
  pagina: z.coerce.number().int().positive().default(1),
  porPagina: z.coerce.number().int().min(1).max(100).default(20),
})

// RF17 — concessão de permissões: define o perfil de acesso da conta.
export const alterarPerfilSchema = z.object({
  perfilAcesso: z.enum(PerfilAcesso),
})

// RF17 — bloqueio (false) ou desbloqueio (true) da conta.
export const alterarSituacaoSchema = z.object({
  ativo: z.boolean(),
})

// RF17 — convite de autor ou administrador. Participantes se cadastram sozinhos,
// porque o cadastro exige os dados de participante (CPF, categoria etc.).
export const convidarUsuarioSchema = z.object({
  nomeCompleto: z.string().trim().min(1).max(150),
  email: z.string().trim().toLowerCase().email().max(100),
  perfilAcesso: z.enum([PerfilAcesso.AUTOR, PerfilAcesso.ADMINISTRADOR]),
})

export type ListarUsuariosQuery = z.infer<typeof listarUsuariosQuerySchema>
export type AlterarPerfilInput = z.infer<typeof alterarPerfilSchema>
export type AlterarSituacaoInput = z.infer<typeof alterarSituacaoSchema>
export type ConvidarUsuarioInput = z.infer<typeof convidarUsuarioSchema>
