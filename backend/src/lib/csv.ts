export type ValorCelula = string | number | boolean | null

// Células de texto que começam com = + - @ (ou tabulação/quebra) seriam
// interpretadas como fórmula por planilhas (CSV injection). Um apóstrofo no
// início faz a planilha tratá-las como texto.
function escaparCelula(valor: ValorCelula): string {
  if (valor === null) return ''

  let texto = String(valor)
  if (typeof valor === 'string' && /^[=+\-@\t\r]/.test(texto)) texto = `'${texto}`
  if (/[",\r\n]/.test(texto)) texto = `"${texto.replace(/"/g, '""')}"`

  return texto
}

// Gera CSV no padrão RFC 4180 (separador vírgula, linhas CRLF). O BOM inicial
// faz as planilhas reconhecerem o arquivo como UTF-8, preservando os acentos.
export function gerarCsv(colunas: readonly string[], linhas: Record<string, ValorCelula>[]) {
  const registros = linhas.map((linha) =>
    colunas.map((coluna) => escaparCelula(linha[coluna] ?? null)).join(','),
  )

  return '﻿' + [colunas.join(','), ...registros].join('\r\n') + '\r\n'
}
