import { prisma } from '../src/lib/prisma.js'

// Seed demonstrativo 

// Cria uma formação com micromódulos reutilizáveis, cada um com unidades de conteúdo, diagnóstico, avaliação final, questões/alternativas e atividade.
// O catálogo demonstrativo já nasce publicado (RF22) para aparecer aos participantes.

async function limparCatalogo() {
  // Ordem filho -> pai (apesar do cascade, explícito evita surpresas).
  await prisma.formacaoMicromodulo.deleteMany()
  await prisma.alternativa.deleteMany()
  await prisma.questao.deleteMany()
  await prisma.avaliacao.deleteMany()
  await prisma.atividade.deleteMany()
  await prisma.unidadeConteudo.deleteMany()
  await prisma.micromodulo.deleteMany()
  await prisma.formacao.deleteMany()
}

async function main() {
  await limparCatalogo()

  // --- Micromódulo 1 -------------------------------------------------------
  const micro1 = await prisma.micromodulo.create({
    data: {
      titulo: 'Primeiros passos com IA generativa',
      status: 'PUBLICADO',
      duracaoEstimadaMinutos: 12,
      unidadesConteudo: {
        create: [
          {
            tipoConteudo: 'TEXTO',
            ordem: 1,
            conteudoTexto: 'O que é IA generativa e como ela pode apoiar o trabalho docente.',
          },
          {
            tipoConteudo: 'SLIDE',
            ordem: 2,
            urlMidia: 'https://exemplo.japiim/slides/ia-generativa.pdf',
          },
          {
            tipoConteudo: 'VIDEO',
            ordem: 3,
            urlMidia: 'https://exemplo.japiim/videos/ia-na-pratica.mp4',
          },
        ],
      },
      avaliacoes: {
        create: [{ tipo: 'DIAGNOSTICO' }, { tipo: 'AVALIACAO_FINAL' }],
      },
      questoes: {
        create: [
          {
            enunciado: 'O que caracteriza a IA generativa?',
            alternativas: {
              create: [
                { texto: 'Geração de novos conteúdos (texto, imagem, etc.).', isCorreta: true },
                { texto: 'Apenas armazenamento de dados.', isCorreta: false },
                { texto: 'Somente cálculos matemáticos fixos.', isCorreta: false },
              ],
            },
          },
          {
            enunciado: 'Qual cuidado é essencial ao usar respostas de IA em aula?',
            alternativas: {
              create: [
                { texto: 'Validar criticamente as informações.', isCorreta: true },
                { texto: 'Aceitar tudo como verdade absoluta.', isCorreta: false },
                { texto: 'Nunca revisar o conteúdo.', isCorreta: false },
              ],
            },
          },
        ],
      },
      atividade: {
        create: {
          obrigatoria: false,
          enunciado: 'Descreva uma tarefa docente que a IA poderia apoiar no seu dia a dia.',
        },
      },
    },
  })

  // --- Micromódulo 2 -------------------------------------------------------
  const micro2 = await prisma.micromodulo.create({
    data: {
      titulo: 'Escrevendo bons prompts',
      status: 'PUBLICADO',
      duracaoEstimadaMinutos: 10,
      unidadesConteudo: {
        create: [
          {
            tipoConteudo: 'TEXTO',
            ordem: 1,
            conteudoTexto: 'Estrutura de um bom prompt: contexto, tarefa e formato esperado.',
          },
          {
            tipoConteudo: 'IMAGEM',
            ordem: 2,
            urlMidia: 'https://exemplo.japiim/imagens/anatomia-do-prompt.png',
          },
        ],
      },
      avaliacoes: {
        create: [{ tipo: 'DIAGNOSTICO' }, { tipo: 'AVALIACAO_FINAL' }],
      },
      questoes: {
        create: [
          {
            enunciado: 'Um bom prompt costuma incluir:',
            alternativas: {
              create: [
                { texto: 'Contexto, tarefa e formato desejado.', isCorreta: true },
                { texto: 'Apenas uma palavra solta.', isCorreta: false },
                { texto: 'Nenhuma instrução.', isCorreta: false },
              ],
            },
          },
        ],
      },
    },
  })

  // --- Formação (associa os micromódulos com ordem recomendada) ------------
  const formacao = await prisma.formacao.create({
    data: {
      titulo: 'Introdução à IA para Educadores',
      status: 'PUBLICADO',
      descricao:
        'Formação demonstrativa com micromódulos curtos sobre uso crítico e prático de IA na educação.',
    },
  })

  await prisma.formacaoMicromodulo.createMany({
    data: [
      { formacaoId: formacao.id, micromoduloId: micro1.id, ordem: 1 },
      { formacaoId: formacao.id, micromoduloId: micro2.id, ordem: 2 },
    ],
  })

  console.log('Seed concluído:')
  console.log(`  Formação: ${formacao.titulo}`)
  console.log(`  Micromódulos: ${micro1.titulo}, ${micro2.titulo}`)
}

main()
  .catch((error) => {
    console.error('Erro no seed:', error)
    process.exitCode = 1
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
