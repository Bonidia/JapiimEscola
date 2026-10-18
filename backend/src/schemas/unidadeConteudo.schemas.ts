import { z } from 'zod'
import { TipoConteudo } from '../constants/tipoConteudo.js'

// Validar o formato evita que um id malformado chegue ao banco e vire erro 500.
export const micromoduloParamSchema = z.object({
  micromoduloId: z.uuid('Identificador de micromódulo inválido.'),
})

export const unidadeParamSchema = z.object({
  micromoduloId: z.uuid('Identificador de micromódulo inválido.'),
  unidadeId: z.uuid('Identificador de unidade de conteúdo inválido.'),
})

const conteudoTextoSchema = z.string().trim().min(1).nullable().optional()

// Apenas links http(s): a URL é exibida ao participante.
const urlMidiaSchema = z
  .url({ protocol: /^https?$/, message: 'Informe uma URL http(s) válida.' })
  .max(255)
  .nullable()
  .optional()

// RF12 — o que cada tipo precisa para ser exibido: TEXTO exige o texto; IMAGEM,
// SLIDE e VIDEO exigem a mídia (o texto, nesses casos, é opcional, como legenda).
// Usada na criação (pelo schema) e na atualização (pelo service, sobre os dados já mesclados).
export function problemasDeConteudo(dados: {
  tipoConteudo: TipoConteudo
  conteudoTexto?: string | null
  urlMidia?: string | null
}) {
  if (dados.tipoConteudo === TipoConteudo.TEXTO) {
    return dados.conteudoTexto
      ? []
      : [{ campo: 'conteudoTexto', mensagem: 'Obrigatório para unidades do tipo TEXTO.' }]
  }

  return dados.urlMidia
    ? []
    : [{ campo: 'urlMidia', mensagem: `Obrigatório para unidades do tipo ${dados.tipoConteudo}.` }]
}

// Sem ordem informada, a unidade entra no fim do micromódulo.
export const criarUnidadeSchema = z
  .object({
    tipoConteudo: z.enum(TipoConteudo),
    ordem: z.number().int().positive().optional(),
    conteudoTexto: conteudoTextoSchema,
    urlMidia: urlMidiaSchema,
  })
  .superRefine((dados, ctx) => {
    for (const problema of problemasDeConteudo(dados)) {
      ctx.addIssue({ code: 'custom', path: [problema.campo], message: problema.mensagem })
    }
  })

// Atualização parcial do conteúdo. A posição muda apenas pela rota de reordenação.
export const atualizarUnidadeSchema = z
  .object({
    tipoConteudo: z.enum(TipoConteudo).optional(),
    conteudoTexto: conteudoTextoSchema,
    urlMidia: urlMidiaSchema,
  })
  .refine((dados) => Object.keys(dados).length > 0, {
    message: 'Informe ao menos um campo para atualizar.',
  })

// Nova sequência: lista completa das unidades do micromódulo, na ordem desejada.
export const reordenarUnidadesSchema = z.object({
  unidadeIds: z
    .array(z.uuid('Identificador de unidade de conteúdo inválido.'))
    .min(1)
    .refine((ids) => new Set(ids).size === ids.length, {
      message: 'A lista contém unidades repetidas.',
    }),
})

export type CriarUnidadeInput = z.infer<typeof criarUnidadeSchema>
export type AtualizarUnidadeInput = z.infer<typeof atualizarUnidadeSchema>
