// Embaralha uma cópia do array (Fisher-Yates). Usado para apresentar as questões
// do diagnóstico e da avaliação em ordem aleatória.
export function embaralhar<T>(itens: readonly T[]): T[] {
  const copia = [...itens]
  for (let i = copia.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[copia[i], copia[j]] = [copia[j], copia[i]]
  }
  return copia
}
