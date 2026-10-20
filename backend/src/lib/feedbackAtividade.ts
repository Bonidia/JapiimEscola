// A atividade é reflexiva (resposta aberta, sem certo/errado). 
// O feedback imediato reconhece o envio e incentiva o participante; respostas muito  curtas recebem um convite a desenvolver melhor a reflexão.
const LIMITE_RESPOSTA_CURTA = 40

export function gerarFeedbackAtividade(respostaTexto: string): string {
  const ehCurta = respostaTexto.trim().length < LIMITE_RESPOSTA_CURTA

  if (ehCurta) {
    return (
      'Recebemos sua resposta! Que tal desenvolver um pouco mais a reflexão, ' +
      'trazendo um exemplo concreto da sua prática? Você pode revisar e reenviar quando quiser.'
    )
  }

  return (
    'Ótima reflexão! Registramos sua resposta. Continue conectando essas ideias ' +
    'ao seu dia a dia docente, a prática é o melhor caminho para consolidar o aprendizado.'
  )
}
