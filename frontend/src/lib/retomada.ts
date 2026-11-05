import type { ProgressoDetalhe, Unidade } from './types'

// O percentual é apenas apresentação. A posição vem do ID calculado pelo servidor.
// null indica contrato inconsistente; não escolher outra unidade silenciosamente.
export function indiceRetomada(unidades: Unidade[], progresso: ProgressoDetalhe, temAtividade: boolean): number | null {
  if (progresso.unidadeRetomada) {
    const indice = unidades.findIndex((u) => u.id === progresso.unidadeRetomada!.id)
    return indice === -1 ? null : indice
  }
  if (progresso.unidadesConcluidas !== unidades.length) return null
  if (temAtividade) return unidades.length
  return Math.max(unidades.length - 1, 0)
}

export function limiteNavegacao(unidades: Unidade[], progresso: ProgressoDetalhe): number | null {
  if (!progresso.unidadeRetomada) {
    return progresso.unidadesConcluidas === unidades.length ? unidades.length : null
  }
  const indice = unidades.findIndex((u) => u.id === progresso.unidadeRetomada!.id)
  return indice === -1 ? null : indice
}
