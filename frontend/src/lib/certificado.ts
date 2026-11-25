// RF19 — formatação dos dados impressos no certificado.

export function formatarCpf(cpf: string) {
  return /^\d{11}$/.test(cpf) ? cpf.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4') : cpf
}

// A carga horária vem da duração estimada do micromódulo, em minutos (pode faltar).
export function formatarCargaHoraria(minutos: number | null) {
  if (minutos === null) return null
  const horas = Math.floor(minutos / 60)
  const resto = minutos % 60
  if (horas === 0) return `${resto} min`
  return resto === 0 ? `${horas} h` : `${horas} h ${resto} min`
}
