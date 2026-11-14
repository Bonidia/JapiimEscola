import { z } from 'zod'

// Validar o formato evita que um id malformado chegue ao banco e vire erro 500.
export const micromoduloParamSchema = z.object({
  micromoduloId: z.uuid('Identificador de micromódulo inválido.'),
})

export const questaoParamSchema = z.object({
  micromoduloId: z.uuid('Identificador de micromódulo inválido.'),
  questaoId: z.uuid('Identificador de questão inválido.'),
})

const alternativaSchema = z.object({
  texto: z.string().trim().min(1),
  isCorreta: z.boolean(),
})

// RF03/RF05 — questões de escolha única, compartilhadas pelo diagnóstico e pela
// avaliação final do micromódulo. A questão é sempre gravada com o conjunto
// completo de alternativas, para nunca existir questão sem gabarito.
export const questaoSchema = z.object({
  enunciado: z.string().trim().min(1),
  // RF18 — unidade de conteúdo do mesmo micromódulo avaliada pela questão (opcional).
  unidadeConteudoId: z.uuid('Identificador de unidade de conteúdo inválido.').nullable().optional(),
  alternativas: z
    .array(alternativaSchema)
    .min(2, 'Informe ao menos 2 alternativas.')
    .max(6, 'Informe no máximo 6 alternativas.')
    .refine((alternativas) => alternativas.filter((a) => a.isCorreta).length === 1, {
      message: 'Marque exatamente uma alternativa como correta.',
    })
    .refine(
      (alternativas) =>
        new Set(alternativas.map((a) => a.texto.toLocaleLowerCase('pt-BR'))).size ===
        alternativas.length,
      { message: 'As alternativas não podem se repetir.' },
    ),
})

export type QuestaoInput = z.infer<typeof questaoSchema>
