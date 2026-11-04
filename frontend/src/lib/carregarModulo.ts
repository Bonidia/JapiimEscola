import { api, ApiError } from './api'
import { carregarDiagnostico } from './diagnostico'
import type { AtividadeEstado, Micromodulo, ProgressoDetalhe } from './types'

async function carregarAtividade(id: string) {
  try {
    return await api<AtividadeEstado>(`/micromodulos/${id}/atividade`)
  } catch (erro) {
    if (erro instanceof ApiError && erro.status === 404 &&
      erro.message === 'Este micromódulo não possui atividade.') return null
    throw erro
  }
}

export async function carregarModulo(id: string) {
  // Não iniciar consultas de estudo antes de decidir se o diagnóstico é devido.
  const diagnostico = await carregarDiagnostico(id)
  if (diagnostico && !diagnostico.jaRealizado) {
    return { etapa: 'diagnostico' } as const
  }

  // Mesmo sem diagnóstico, o catálogo precisa confirmar o acesso ao conteúdo.
  const modulo = await api<Micromodulo>(`/micromodulos/${id}`)
  const [progresso, atividade] = await Promise.all([
    api<ProgressoDetalhe>(`/me/micromodulos/${id}/progresso`),
    carregarAtividade(id),
  ])
  return { etapa: 'estudo', modulo, progresso, atividade } as const
}
