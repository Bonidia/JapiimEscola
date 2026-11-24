import type { Request, Response } from 'express'
import { gerarCsv } from '../lib/csv.js'
import { diaBrasilia } from '../lib/fusoHorario.js'
import { AcaoAuditada } from '../constants/acaoAuditada.js'
import { registrarAcesso } from '../services/auditoria.service.js'
import { exportacaoParamSchema, exportacaoQuerySchema } from '../schemas/exportacao.schemas.js'
import {
  exportarRespostas,
  exportarTentativas,
  exportarAtividades,
  exportarResultados,
} from '../services/exportacao.service.js'

const geradores = {
  respostas: exportarRespostas,
  tentativas: exportarTentativas,
  atividades: exportarAtividades,
  resultados: exportarResultados,
}

// RF11 — devolve o conjunto como arquivo para download (CSV ou JSON).
// Os parâmetros de rota e a query são validados aqui; um ZodError segue para o errorHandler (422).
export async function getExportacao(request: Request, response: Response) {
  const { conjunto } = exportacaoParamSchema.parse(request.params)
  const filtros = exportacaoQuerySchema.parse(request.query)

  const { colunas, linhas } = await geradores[conjunto](filtros)

  // Seção 2.3 — quem exportou o quê, com quais filtros e quantas linhas.
  await registrarAcesso({
    usuarioId: request.user!.id,
    acao: AcaoAuditada.EXPORTACAO_DADOS,
    detalhe: JSON.stringify({ conjunto, ...filtros, linhas: linhas.length }),
  })
  const nomeArquivo = `japiim-${conjunto}-${diaBrasilia(new Date())}`

  // Dados de pesquisa não devem ficar guardados em cache de navegador ou proxy.
  response.set('Cache-Control', 'no-store')

  if (filtros.formato === 'json') {
    response.attachment(`${nomeArquivo}.json`)
    response.status(200).json(linhas)
    return
  }

  response.attachment(`${nomeArquivo}.csv`)
  response.type('text/csv; charset=utf-8')
  response.status(200).send(gerarCsv(colunas, linhas))
}
