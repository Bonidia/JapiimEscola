import { z } from 'zod'
import { CategoriaParticipante } from '../constants/categoriaParticipante.js'

// Senha forte: mínimo de 8 caracteres, com ao menos uma letra e um número.
const senhaSchema = z
  .string()
  .min(8, 'A senha deve ter ao menos 8 caracteres.')
  .regex(/[A-Za-z]/, 'A senha deve conter ao menos uma letra.')
  .regex(/[0-9]/, 'A senha deve conter ao menos um número.')

export const registerSchema = z
  .object({
    nomeCompleto: z.string().trim().min(1).max(150),
    email: z.string().trim().toLowerCase().email().max(100),
    senha: senhaSchema,
    cpf: z.string().regex(/^[0-9]{11}$/, 'O CPF deve conter exatamente 11 dígitos.'),
    categoria: z.nativeEnum(CategoriaParticipante),
    estado: z.string().trim().min(1).max(100),
    municipio: z.string().trim().min(1).max(150),
    telefone: z.string().trim().max(30).optional(),
    consentimentoPrivacidade: z.literal(true, {
      message: 'É necessário aceitar a política de privacidade.',
    }),
    // Campos condicionais por categoria (validados no superRefine abaixo).
    instituicao: z.string().trim().max(150).optional(),
    redeEnsino: z.string().trim().max(100).optional(),
    nivelAtuacao: z.string().trim().max(100).optional(),
    nivelEnsino: z.string().trim().max(100).optional(),
    tempoExperiencia: z.string().trim().max(100).optional(),
    perfilComunidade: z.string().trim().max(150).optional(),
    contextoLivre: z.string().trim().optional(),
  })
  .superRefine((dados, ctx) => {
    const exigir = (campo: keyof typeof dados) => {
      if (!dados[campo]) {
        ctx.addIssue({
          code: 'custom',
          path: [campo],
          message: `Campo obrigatório para a categoria ${dados.categoria}.`,
        })
      }
    }

    if (dados.categoria === CategoriaParticipante.EDUCADOR) {
      exigir('instituicao')
      exigir('redeEnsino')
      exigir('nivelAtuacao')
      exigir('tempoExperiencia')
      exigir('perfilComunidade')
    } else if (dados.categoria === CategoriaParticipante.ESTUDANTE) {
      exigir('instituicao')
      exigir('redeEnsino')
      exigir('nivelEnsino')
      exigir('perfilComunidade')
    } else if (dados.categoria === CategoriaParticipante.OUTRO) {
      exigir('contextoLivre')
    }
  })

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  senha: z.string().min(1, 'Informe a senha.'),
})

export const forgotPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
})

export const resetPasswordSchema = z.object({
  token: z.string().min(1, 'Token de recuperação ausente.'),
  novaSenha: senhaSchema,
})

export type RegisterInput = z.infer<typeof registerSchema>
export type LoginInput = z.infer<typeof loginSchema>
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>
