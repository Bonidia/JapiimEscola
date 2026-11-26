import { z } from 'zod'

// atividades: uma linha por participante e atividade prática respondida.
// respostas: uma linha por questão respondida em cada tentativa.
// tentativas: uma linha por tentativa (diagnóstico ou avaliação final).
// resultados: uma linha por participante e micromódulo (progresso, notas e certificado).
export const exportacaoParamSchema = z.object({
  conjunto: z.enum(['respostas', 'tentativas', 'atividades', 'resultados'], {
    message: 'Conjunto inválido. Use respostas, tentativas, atividades ou resultados.',
  }),
})

// Recorte da exportação (RF11). O período considera a data de realização da
// tentativa, em dias do horário de Brasília, e não se aplica ao conjunto de
// resultados, que é consolidado.
export const exportacaoQuerySchema = z
  .object({
    formato: z.enum(['csv', 'json']).default('csv'),
    micromoduloId: z.uuid('Identificador de micromódulo inválido.').optional(),
    de: z.iso.date('Use o formato AAAA-MM-DD.').optional(),
    ate: z.iso.date('Use o formato AAAA-MM-DD.').optional(),
  })
  .refine((filtros) => !filtros.de || !filtros.ate || filtros.de <= filtros.ate, {
    message: 'A data inicial deve ser anterior ou igual à data final.',
    path: ['de'],
  })

export type ConjuntoExportacao = z.infer<typeof exportacaoParamSchema>['conjunto']
export type ExportacaoQuery = z.infer<typeof exportacaoQuerySchema>
