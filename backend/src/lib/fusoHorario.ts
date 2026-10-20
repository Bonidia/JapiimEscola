// O banco grava as datas em UTC. Para quem usa os dados (pesquisadores e
// administradores no Brasil), datas e filtros por dia são expressos no
// horário de Brasília.
export const FUSO_BRASILIA = 'America/Sao_Paulo'

const formatoDataHora = new Intl.DateTimeFormat('sv-SE', {
  timeZone: FUSO_BRASILIA,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
})

const formatoDeslocamento = new Intl.DateTimeFormat('en-US', {
  timeZone: FUSO_BRASILIA,
  timeZoneName: 'longOffset',
})

// Deslocamento do horário de Brasília naquele instante, no formato "-03:00".
// Calculado pelo fuso, e não fixo, para continuar certo se o horário de verão voltar.
function deslocamento(instante: Date): string {
  const nome = formatoDeslocamento.formatToParts(instante).find((parte) => parte.type === 'timeZoneName')
  const valor = (nome?.value ?? 'GMT-03:00').replace('GMT', '')
  return valor === '' ? '+00:00' : valor
}

// Data e hora em ISO 8601 no horário de Brasília (ex.: 2026-10-15T22:30:00-03:00).
export function isoBrasilia(instante: Date): string {
  return `${formatoDataHora.format(instante).replace(' ', 'T')}${deslocamento(instante)}`
}

// Dia no horário de Brasília (AAAA-MM-DD).
export function diaBrasilia(instante: Date): string {
  return isoBrasilia(instante).slice(0, 10)
}

// Instante em que o dia informado (AAAA-MM-DD) começa no horário de Brasília.
export function inicioDoDiaBrasilia(dia: string): Date {
  const meioDoDia = new Date(`${dia}T12:00:00.000Z`)
  return new Date(`${dia}T00:00:00.000${deslocamento(meioDoDia)}`)
}

// Dia seguinte ao informado (AAAA-MM-DD).
export function diaSeguinte(dia: string): string {
  const data = new Date(`${dia}T00:00:00.000Z`)
  data.setUTCDate(data.getUTCDate() + 1)
  return data.toISOString().slice(0, 10)
}
