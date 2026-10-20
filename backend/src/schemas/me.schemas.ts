import { z } from 'zod'

// Atualização parcial do perfil. Todos os campos são opcionais, mas é preciso
// enviar ao menos um. Campos de identidade (e-mail, CPF, categoria) não são
// editáveis por aqui.
export const atualizarPerfilSchema = z
  .object({
    nomeCompleto: z.string().trim().min(1).max(150).optional(),
    telefone: z.string().trim().max(30).nullable().optional(),
    estado: z.string().trim().min(1).max(100).optional(),
    municipio: z.string().trim().min(1).max(150).optional(),
    instituicao: z.string().trim().max(150).nullable().optional(),
    redeEnsino: z.string().trim().max(100).nullable().optional(),
    nivelAtuacao: z.string().trim().max(100).nullable().optional(),
    nivelEnsino: z.string().trim().max(100).nullable().optional(),
    tempoExperiencia: z.string().trim().max(100).nullable().optional(),
    perfilComunidade: z.string().trim().max(150).nullable().optional(),
    contextoLivre: z.string().trim().nullable().optional(),
  })
  .refine((dados) => Object.keys(dados).length > 0, {
    message: 'Informe ao menos um campo para atualizar.',
  })

export type AtualizarPerfilInput = z.infer<typeof atualizarPerfilSchema>
