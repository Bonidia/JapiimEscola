import { api, ApiError } from './api'
import type { DiagnosticoEstado } from './types'

// O backend ainda não fornece códigos de erro. Comparar status E mensagem
// evita confundir ausência de diagnóstico com módulo inexistente ou rota ausente.
export async function carregarDiagnostico(id: string): Promise<DiagnosticoEstado | null> {
  try {
    return await api<DiagnosticoEstado>(`/micromodulos/${id}/diagnostico`)
  } catch (erro) {
    if (erro instanceof ApiError && erro.status === 404 &&
      erro.message === 'Este micromódulo não possui diagnóstico configurado.') return null
    throw erro
  }
}
