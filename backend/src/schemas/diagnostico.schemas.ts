import { z } from 'zod'

// Validar o formato evita que um id malformado chegue ao banco e vire erro 500.
export const diagnosticoParamSchema = z.object({
  micromoduloId: z.uuid('Identificador de micromódulo inválido.'),
})

// Envio do diagnóstico: uma alternativa escolhida por questão.
export const enviarDiagnosticoSchema = z.object({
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

export type EnviarDiagnosticoInput = z.infer<typeof enviarDiagnosticoSchema>
