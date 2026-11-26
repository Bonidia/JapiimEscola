import { prisma } from '../src/lib/prisma.js'
import { env } from '../src/config/env.js'

// Conteúdo demonstrativo da formação piloto do MVP, conforme o documento
// "Japiim Educadores - Conteúdo demonstrativo da Formação Piloto": uma formação,
// um micromódulo, quatro unidades de conteúdo, cinco questões reutilizadas no
// diagnóstico e na avaliação final, e uma atividade prática obrigatória.
// O catálogo nasce publicado (RF22) para aparecer aos participantes.

// Os três recursos visuais da seção 13 do documento são servidos pelo front, de
// frontend/public/midia/piloto. Em produção, basta APP_URL apontar para o
// domínio do front; em desenvolvimento, o padrão já é o servidor do Vite.
const MIDIA = `${env.appUrl}/midia/piloto`

// O seed recria o catálogo do zero. Um banco com registros de participantes não
// pode ser limpo: a FK de respostas para alternativas é ON DELETE RESTRICT,
// justamente para o dado de pesquisa não sumir sem querer.
async function garantirBancoSemParticipantes() {
  const [tentativas, respostasAtividade, certificados] = await Promise.all([
    prisma.tentativa.count(),
    prisma.respostaAtividade.count(),
    prisma.certificado.count(),
  ])

  if (tentativas + respostasAtividade + certificados > 0) {
    throw new Error(
      'O banco já tem registros de participantes ' +
        `(${tentativas} tentativas, ${respostasAtividade} respostas de atividade, ${certificados} certificados). ` +
        'O seed recria o catálogo e apagaria esses dados, então foi interrompido. ' +
        'Use um banco limpo ou recrie o banco antes de rodá-lo.',
    )
  }
}

async function limparCatalogo() {
  // Ordem filho -> pai (apesar do cascade, explícito evita surpresas).
  await prisma.formacaoMicromodulo.deleteMany()
  await prisma.alternativa.deleteMany()
  await prisma.questao.deleteMany()
  await prisma.avaliacao.deleteMany()
  await prisma.alternativaAtividade.deleteMany()
  await prisma.perguntaAtividade.deleteMany()
  await prisma.atividade.deleteMany()
  await prisma.unidadeConteudo.deleteMany()
  await prisma.micromodulo.deleteMany()
  await prisma.formacao.deleteMany()
}

// --- Unidades de conteúdo -------------------------------------------------
// Cada unidade reúne os cards de um "Conteúdo" do documento. São quatro, de peso
// igual: os marcos de progresso do piloto são 0%, 25%, 50%, 75% e 100%.

const CONTEUDO_1 = `Tudo começa com uma necessidade

Na prática docente, normalmente não começamos pensando em um prompt. Começamos com uma necessidade. Por exemplo: "Preciso preparar uma atividade de revisão sobre o ciclo da água para minha turma." A partir dessa necessidade, podemos decidir se uma ferramenta de IA pode ajudar e o que queremos solicitar a ela.

Antes de pensar em como escrever o prompt, pergunte: o que eu realmente preciso fazer?

Um primeiro pedido

Primeiro prompt: "Faça uma atividade sobre o ciclo da água."

A ferramenta provavelmente conseguirá produzir alguma resposta, mas ainda não sabe para qual turma é a atividade, qual é o objetivo, quantas questões devem ser criadas, qual nível de dificuldade é adequado ou como a atividade deve ser apresentada.

O primeiro prompt não está necessariamente errado; ele apenas deixa muitas decisões abertas para a ferramenta.

Para refletir: se você recebesse apenas esse pedido, o que precisaria saber antes de preparar uma boa atividade?`

const CONTEUDO_2 = `Dar contexto ajuda

Algumas informações podem ajudar a ferramenta a compreender melhor a situação: contexto (em que situação o pedido será usado), tarefa (o que a ferramenta deve fazer), público (para quem o material será produzido), restrições (limites ou condições) e formato esperado (como a resposta deve ser apresentada).

Esses elementos são referências para tornar pedidos mais claros. Eles não formam uma fórmula obrigatória e nem todo prompt precisa conter todos eles.

Aplicando ao exemplo

Prompt mais contextualizado: "Crie uma atividade de revisão sobre o ciclo da água para uma turma do 6º ano. Elabore cinco questões de dificuldade gradual, usando linguagem adequada à faixa etária, e apresente-as em uma lista numerada."

Nesse exemplo, foram informados tarefa, público, contexto, restrição e formato porque essas informações são relevantes para a necessidade apresentada.

O que realmente importa?

Adicionar informações pode ajudar, mas um prompt maior não é automaticamente melhor. O objetivo não é escrever o maior prompt possível, e sim fornecer informações relevantes para aquilo que se precisa.`

const CONTEUDO_3 = `Compare os pedidos

Versão 1: "Faça uma atividade sobre o ciclo da água."

Versão 2: "Faça cinco questões sobre o ciclo da água para alunos."

Versão 3: "Crie uma atividade de revisão sobre o ciclo da água para uma turma do 6º ano. Elabore cinco questões de dificuldade gradual, usando linguagem adequada à faixa etária, e apresente-as em uma lista numerada."

As três versões expressam a mesma ideia geral, mas fornecem níveis diferentes de informação.

O que mudou?

Na primeira versão, a ferramenta precisa decidir quase tudo. Na segunda, algumas decisões já foram informadas. Na terceira, o pedido está mais alinhado ao contexto apresentado, reduzindo ambiguidades relevantes.

Melhorar um prompt significa reduzir ambiguidades relevantes, não simplesmente acrescentar palavras.

Um prompt não precisa ser perfeito

É possível revisar o pedido depois de receber a primeira resposta. Por exemplo: "Simplifique a linguagem das questões e utilize exemplos mais próximos do cotidiano de estudantes do 6º ano."

A interação pode acontecer em etapas: pedir, analisar, ajustar e pedir novamente.`

const CONTEUDO_4 = `Um bom prompt não garante uma boa resposta

Mesmo quando o pedido é claro e detalhado, uma ferramenta de IA pode produzir uma resposta com informações incorretas, incompletas, inadequadas à faixa etária, pouco alinhadas ao objetivo da aula ou diferentes daquilo que o professor pretendia.

Um prompt mais claro pode melhorar a resposta. Ele não elimina a necessidade de revisão.

Antes de usar, revise

Antes de utilizar o material, verifique se as informações estão corretas, se o nível é adequado aos estudantes, se o material atende ao objetivo da aula e se precisa ser adaptado.

Cuidado com dados pessoais

Evite inserir dados pessoais ou sensíveis de estudantes quando eles não forem necessários. Prefira descrever a necessidade pedagógica sem identificar o estudante sempre que isso for suficiente.

Para fechar

Comece pela necessidade; forneça informações relevantes; clareza é mais importante do que tamanho; revise sempre a resposta. A IA pode apoiar o trabalho docente, mas a análise e a decisão final continuam sendo do professor.`

// --- Questões -------------------------------------------------------------
// As mesmas cinco do diagnóstico e da avaliação final. Com cinco questões, o
// corte de 60% corresponde a três acertos.

const QUESTOES = [
  {
    enunciado:
      'Uma professora quer descobrir o que uma turma do 7º ano já sabe sobre fotossíntese antes de iniciar um novo conteúdo. Ela deseja uma atividade curta, para aproximadamente dez minutos. Qual pedido comunica melhor essa necessidade?',
    alternativas: [
      { texto: 'Explique tudo sobre fotossíntese.', isCorreta: false },
      {
        texto:
          'Crie três perguntas curtas para identificar conhecimentos prévios de estudantes do 7º ano sobre fotossíntese. As perguntas devem poder ser respondidas em aproximadamente dez minutos.',
        isCorreta: true,
      },
      { texto: 'Faça uma atividade muito interessante, completa e criativa sobre fotossíntese.', isCorreta: false },
      { texto: 'Fotossíntese para o 7º ano.', isCorreta: false },
    ],
  },
  {
    enunciado:
      'Um professor escreveu: "Crie cinco questões de revisão sobre pontuação." Ele utilizará a atividade com uma turma do 6º ano. Qual informação adicional mais contribui para adequar o pedido?',
    alternativas: [
      { texto: 'O nome completo do professor e da escola.', isCorreta: false },
      { texto: 'Que as questões usem linguagem e nível de dificuldade adequados ao 6º ano.', isCorreta: true },
      { texto: 'As cores preferidas pelo professor.', isCorreta: false },
      { texto: 'Uma instrução dizendo que a ferramenta não pode cometer nenhum erro.', isCorreta: false },
    ],
  },
  {
    enunciado:
      'Qual interpretação está mais adequada sobre contexto, tarefa, público, restrições e formato esperado?',
    alternativas: [
      { texto: 'Todo prompt deve apresentar os cinco elementos, sempre na mesma ordem.', isCorreta: false },
      {
        texto: 'São referências que podem ajudar a reduzir ambiguidades, e sua utilidade depende da situação.',
        isCorreta: true,
      },
      { texto: 'O formato da resposta é sempre mais importante do que o contexto.', isCorreta: false },
      { texto: 'Quanto mais detalhes, melhor será necessariamente a resposta.', isCorreta: false },
    ],
  },
  {
    enunciado:
      'Um professor quer uma atividade de 20 minutos para o 9º ano comparar fontes de energia renováveis em pequenos grupos, sem internet. Qual prompt está mais alinhado?',
    alternativas: [
      { texto: 'Fale sobre energia renovável para estudantes.', isCorreta: false },
      { texto: 'Crie uma atividade completa sobre todas as formas de energia existentes.', isCorreta: false },
      {
        texto:
          'Crie uma atividade de 20 minutos para estudantes do 9º ano compararem fontes de energia renováveis em pequenos grupos. A atividade deve poder ser realizada em sala sem acesso à internet e incluir orientações curtas para os grupos.',
        isCorreta: true,
      },
      {
        texto:
          'Faça um texto longo sobre energia solar e eólica e depois decida qual atividade os alunos poderiam realizar.',
        isCorreta: false,
      },
    ],
  },
  {
    enunciado:
      'Uma resposta de IA está bem organizada e usa linguagem adequada, mas contém um dado numérico que a professora não reconhece e um conceito ainda não estudado pela turma. Qual deve ser a próxima ação?',
    alternativas: [
      { texto: 'Utilizar o material diretamente porque está bem organizado.', isCorreta: false },
      {
        texto: 'Verificar o dado, analisar a adequação pedagógica e adaptar o material antes de utilizá-lo.',
        isCorreta: true,
      },
      { texto: 'Considerar apenas a linguagem da resposta.', isCorreta: false },
      {
        texto: 'Pedir à própria IA que confirme se sua resposta está correta e utilizá-la se ela disser que sim.',
        isCorreta: false,
      },
    ],
  },
]

async function main() {
  await garantirBancoSemParticipantes()
  await limparCatalogo()

  const micromodulo = await prisma.micromodulo.create({
    data: {
      titulo: 'Primeiros passos com prompts na prática docente',
      duracaoEstimadaMinutos: 15,
      status: 'PUBLICADO',
      unidadesConteudo: {
        create: [
          {
            ordem: 1,
            tipoConteudo: 'TEXTO',
            conteudoTexto: CONTEUDO_1,
          },
          {
            ordem: 2,
            tipoConteudo: 'IMAGEM',
            conteudoTexto: CONTEUDO_2,
            // Recurso 1 do documento: destaca contexto, tarefa, público, restrições e formato.
            urlMidia: `${MIDIA}/anatomia-de-um-prompt.png`,
          },
          {
            ordem: 3,
            tipoConteudo: 'IMAGEM',
            conteudoTexto: CONTEUDO_3,
            // Recurso 2: compara o pedido vago com a versão contextualizada.
            urlMidia: `${MIDIA}/antes-e-depois-do-prompt.png`,
          },
          {
            ordem: 4,
            tipoConteudo: 'IMAGEM',
            conteudoTexto: CONTEUDO_4,
            // Recurso 3: checklist de revisão docente.
            urlMidia: `${MIDIA}/checklist-de-revisao-docente.png`,
          },
        ],
      },
      avaliacoes: { create: [{ tipo: 'DIAGNOSTICO' }, { tipo: 'AVALIACAO_FINAL' }] },
      atividade: {
        create: {
          obrigatoria: true,
          enunciado:
            'Uma professora do 5º ano quer preparar uma atividade curta de Matemática para revisar frações. Ela pretende utilizar quatro questões de múltipla escolha, exemplos relacionados ao cotidiano, atividades que não exijam calculadora e gabarito separado ao final. O primeiro pedido foi: "Crie uma atividade sobre frações."',
          mensagemConclusao:
            'Atividade prática realizada. Você aplicou dois princípios importantes: fornecer informações relevantes para tornar o pedido mais claro e revisar criticamente a resposta antes de utilizá-la.',
          perguntas: {
            create: [
              {
                ordem: 1,
                enunciado: 'Qual pedido comunica melhor a necessidade?',
                alternativas: {
                  create: [
                    {
                      texto: 'Crie uma atividade bem feita e interessante sobre frações.',
                      isCorreta: false,
                      feedback: 'Expressões amplas ainda deixam decisões importantes abertas.',
                    },
                    {
                      texto:
                        'Crie quatro questões de múltipla escolha sobre frações para uma turma do 5º ano, usando situações do cotidiano e sem exigir calculadora. Apresente o gabarito separadamente ao final.',
                      isCorreta: true,
                      feedback: 'O pedido informa tarefa, público, restrições e formato relevantes.',
                    },
                    {
                      texto:
                        'Crie uma atividade completa, perfeita e muito criativa de Matemática sobre frações, incluindo tudo aquilo que considerar importante.',
                      isCorreta: false,
                      feedback: 'Mais palavras não significam mais clareza.',
                    },
                    {
                      texto: 'Explique frações para crianças e depois crie alguma atividade para elas.',
                      isCorreta: false,
                      feedback:
                        'A tarefa foi alterada ao acrescentar uma explicação que não fazia parte da necessidade.',
                    },
                  ],
                },
              },
              {
                ordem: 2,
                enunciado:
                  'A ferramenta produziu as quatro questões. Uma utiliza um conceito ainda não estudado e uma resposta indicada no gabarito parece incorreta. Qual é a atitude mais adequada?',
                alternativas: {
                  create: [
                    {
                      texto:
                        'Usar a atividade como foi gerada, pois o prompt continha informações suficientes.',
                      isCorreta: false,
                      feedback: 'Um bom prompt não garante correção.',
                    },
                    {
                      texto:
                        'Excluir somente a questão com conteúdo ainda não estudado e usar o restante sem outras verificações.',
                      isCorreta: false,
                      feedback: 'A revisão precisa considerar também o possível erro no gabarito.',
                    },
                    {
                      texto:
                        'Verificar o conteúdo e o gabarito, avaliar se as questões são adequadas à turma e adaptar o material antes de utilizá-lo.',
                      isCorreta: true,
                      feedback:
                        'Um pedido claro não garante que a resposta esteja correta ou pedagogicamente adequada.',
                    },
                    {
                      texto: 'Enviar exatamente o mesmo prompt novamente até obter outra resposta.',
                      isCorreta: false,
                      feedback: 'Gerar outra resposta não substitui a revisão.',
                    },
                  ],
                },
              },
            ],
          },
        },
      },
    },
  })

  for (const questao of QUESTOES) {
    await prisma.questao.create({
      data: {
        micromoduloId: micromodulo.id,
        enunciado: questao.enunciado,
        alternativas: { create: questao.alternativas },
      },
    })
  }

  const formacao = await prisma.formacao.create({
    data: {
      titulo: 'Primeiros passos com prompts na prática docente: clareza, contexto e revisão crítica',
      status: 'PUBLICADO',
      descricao:
        'Aprenda a transformar uma necessidade da prática docente em um pedido mais claro para uma ferramenta de IA, considerando informações como contexto, tarefa, público, restrições e formato esperado. Ao final, você também será convidado a analisar criticamente o uso das respostas produzidas por IA no contexto educacional. Duração estimada: aproximadamente 10 a 15 minutos.',
      micromodulos: { create: { micromoduloId: micromodulo.id, ordem: 1 } },
    },
  })

  console.log('Seed concluído:')
  console.log(`  Formação: ${formacao.titulo}`)
  console.log(`  Micromódulo: ${micromodulo.titulo}`)
  console.log(`  4 unidades de conteúdo, ${QUESTOES.length} questões e 1 atividade obrigatória`)
}

main()
  .catch((error) => {
    console.error('Erro no seed:', error)
    process.exitCode = 1
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
