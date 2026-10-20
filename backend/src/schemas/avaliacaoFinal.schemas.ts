import { z } from 'zod'

export const avaliacaoFinalParamSchema = z.object({
  micromoduloId: z.uuid('Identificador de micromódulo inválido.'),
})

// Envio de uma tentativa: uma alternativa escolhida por questão.
export const enviarAvaliacaoFinalSchema = z.object({
  respostas: z
    .array(
      z.object({
        questaoId: z.uuid('Identificador de questão inválido.'),
        alternativaId: z.uuid('Identificador de alternativa inválido.'),
      }),
    )
    .min(1, 'Informe ao menos uma resposta.')
    .refine(
      (respostas) => new Set(respostas.map((r) => r.questaoId)).size === respostas.length,
      { message: 'Há mais de uma resposta para a mesma questão.' },
    ),
})

export type EnviarAvaliacaoFinalInput = z.infer<typeof enviarAvaliacaoFinalSchema>
