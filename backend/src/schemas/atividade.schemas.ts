import { z } from 'zod'

// Validar o formato evita que um id malformado chegue ao banco e vire erro 500.
export const atividadeParamSchema = z.object({
  micromoduloId: z.uuid('Identificador de micromódulo inválido.'),
})

// RF15 — o participante responde uma pergunta da atividade por vez, escolhendo
// uma alternativa. A pergunta vem no corpo porque a atividade pode ter várias.
export const responderAtividadeSchema = z.object({
  perguntaId: z.uuid('Identificador de pergunta inválido.'),
  alternativaId: z.uuid('Identificador de alternativa inválido.'),
})

const alternativaSchema = z.object({
  texto: z.string().trim().min(1, 'Informe o texto da alternativa.').max(1000),
  isCorreta: z.boolean(),
  // O feedback explica a decisão, inclusive quando a escolha está errada: é o
  // retorno imediato que a atividade precisa dar (RF15).
  feedback: z
    .string()
    .trim()
    .min(1, 'Informe o feedback da alternativa.')
    .max(2000, 'O feedback deve ter no máximo 2000 caracteres.'),
})

const perguntaSchema = z.object({
  enunciado: z
    .string()
    .trim()
    .min(1, 'Informe o enunciado da pergunta.')
    .max(2000, 'O enunciado da pergunta deve ter no máximo 2000 caracteres.'),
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

// RF15 — o autor define a situação, as perguntas e o fechamento. Quando a
// atividade existe, responder todas as perguntas é obrigatório para concluir o
// micromódulo. As mesmas regras de alternativa do banco de questões valem aqui.
export const salvarAtividadeSchema = z.object({
  enunciado: z
    .string()
    .trim()
    .min(1, 'Informe o enunciado.')
    .max(5000, 'O enunciado deve ter no máximo 5000 caracteres.'),
  // Texto mostrado depois de todas as perguntas respondidas.
  mensagemConclusao: z
    .string()
    .trim()
    .min(1)
    .max(2000, 'A mensagem de conclusão deve ter no máximo 2000 caracteres.')
    .nullable()
    .optional(),
  perguntas: z
    .array(perguntaSchema)
    .min(1, 'Informe ao menos 1 pergunta.')
    .max(10, 'Informe no máximo 10 perguntas.'),
})

export type SalvarAtividadeInput = z.infer<typeof salvarAtividadeSchema>
export type ResponderAtividadeInput = z.infer<typeof responderAtividadeSchema>
