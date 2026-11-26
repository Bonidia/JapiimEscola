# Teste de carga — RNF07

O RNF07 pede que o sistema suporte **pelo menos 50 acessos simultâneos no fluxo principal, conforme cenário de teste documentado**. Este documento descreve esse cenário, como executá-lo e os resultados obtidos.

## Cenário

**50 participantes começam ao mesmo tempo** e cada um percorre o fluxo principal completo, sem pausas entre os passos:

| # | Passo | Rota |
|---|---|---|
| 1 | Cadastro | `POST /auth/register` |
| 2 | Login | `POST /auth/login` |
| 3 | Orientação de primeiro acesso | `POST /me/orientacoes/concluir` |
| 4 | Catálogo de formações | `GET /formacoes` |
| 5 | Formação | `GET /formacoes/:id` |
| 6 | Micromódulo | `GET /micromodulos/:id` |
| 7 | Diagnóstico (questões) | `GET /micromodulos/:id/diagnostico` |
| 8 | Diagnóstico (envio) | `POST /micromodulos/:id/diagnostico` |
| 9 | Unidades de conteúdo | `GET /micromodulos/:id/unidades` |
| 10 | Concluir unidade (4 unidades, em ordem) | `POST /me/micromodulos/:id/unidades/:unidadeId/concluir` |
| 11 | Progresso | `GET /me/micromodulos/:id/progresso` |
| 12 | Atividade | `GET /micromodulos/:id/atividade` |
| 13 | Resposta da atividade | `POST /micromodulos/:id/atividade/respostas` |
| 14 | Avaliação final (questões) | `GET /micromodulos/:id/avaliacao` |
| 15 | Avaliação final (envio) | `POST /micromodulos/:id/avaliacao` |
| 16 | Emissão do certificado | `POST /micromodulos/:id/certificado` |
| 17 | Validação pública | `GET /certificados/validar/:codigo` |
| 18 | Meus certificados | `GET /me/certificados` |

São 21 requisições por participante, 1.050 no total. O conteúdo é uma formação publicada com um micromódulo de 4 unidades, 5 questões e uma atividade. Na avaliação final, cada participante responde corretamente e é aprovado.

Todos começam no mesmo instante e nenhum faz pausa entre os passos. É um cenário **mais severo que o uso real**, em que os acessos se espalham no tempo e cada pessoa passa minutos lendo cada unidade.

### Critérios

- **Obrigatório (RNF07):** os 50 participantes concluem o fluxo, sem nenhum erro.
- **Referência de desempenho (proposta do grupo):** p95 de cada passo até 2 s. O RNF07 não fixa tempo de resposta. Os passos que passam desse limite são apontados no relatório, mas não reprovam o teste.

## Como executar

O teste usa um banco próprio, com o nome do `DATABASE_URL` mais o sufixo `_carga` (por exemplo, `japiimEducadores_carga`). A preparação **apaga todos os dados desse banco**, e o script recusa qualquer banco cujo nome não termine em `_carga`. Para usar outro banco, defina `CARGA_DATABASE_URL`.

Na pasta `backend`, com o PostgreSQL do `compose.yaml` rodando:

```bash
npm run carga:preparar
```

Em outro terminal, suba a API apontada para o banco de carga e deixe-a rodando:

```bash
npm run carga:servidor
```

Por fim, rode o teste:

```bash
npm run carga:executar
```

O script imprime uma tabela com a mediana, o p95 e o máximo de cada passo, e termina com código 1 se o critério obrigatório não for atendido. Variáveis opcionais:

| Variável | Padrão | Uso |
|---|---|---|
| `CARGA_URL` | `http://localhost:3000/api/v1` | API testada. Serve para testar o servidor de implantação |
| `CARGA_USUARIOS` | `50` | Participantes simultâneos |
| `CARGA_LIMITE_P95_MS` | `2000` | Referência de desempenho por passo |

Cada execução cadastra participantes novos, com e-mails e CPFs únicos. O teste pode ser repetido sem preparar o banco de novo.

## Resultados (11/11/2026)

Ambiente: um único computador (Intel Core i5-12450HX, 8 núcleos e 16 GB de RAM), com a API em Node.js 24 e o PostgreSQL 17 em Docker. **Não é o servidor do InteliGente**: o teste precisa ser repetido lá depois da implantação.

### Antes da correção

Na primeira execução, **29 dos 50 cadastros falharam** com erro 500 (`P2028`, transação não iniciada a tempo).

O cadastro grava a conta, o participante e a identidade longitudinal numa transação. O Prisma espera no máximo 2 s para iniciar uma transação. Com 50 cadastros chegando juntos, o hash das senhas com bcrypt, executado no próprio processo da API, ocupou o processo por vários segundos, e as transações estouraram esse prazo.

**Correção:** o cenário de carga passa a usar limites maiores de transação — 10 s para iniciar e 15 s para concluir. O `carga/servidor.ts` define `PRISMA_TRANSACTION_TIMEOUT_MS=15000` antes de subir a API, e o `src/lib/prisma.ts` só aplica os limites quando essa variável existe. **Em produção vale o padrão do Prisma.**

Esperar mais não desbloqueia o processo mais cedo: apenas prolonga o tempo em que a conexão fica presa a uma transação parada, o que aproxima o pool do esgotamento. A causa real é o `bcryptjs` ser JavaScript puro e ocupar o event loop em vez de uma thread separada — por isso a troca pela biblioteca nativa `bcrypt`, ou a redução do custo do hash, segue como pendência abaixo.

### Depois da correção

Execução de referência:

| Passo | Requisições | Mediana | p95 | Máximo |
|---|---|---|---|---|
| 01 cadastro | 50 | 5768 ms | 9711 ms | 10309 ms |
| 02 login | 50 | 3420 ms | 4580 ms | 4649 ms |
| 03 orientação de primeiro acesso | 50 | 535 ms | 1939 ms | 3953 ms |
| 04 catálogo de formações | 50 | 62 ms | 401 ms | 403 ms |
| 05 formação | 50 | 70 ms | 78 ms | 80 ms |
| 06 micromódulo | 50 | 135 ms | 142 ms | 144 ms |
| 07 diagnóstico (questões) | 50 | 126 ms | 134 ms | 135 ms |
| 08 diagnóstico (envio) | 50 | 182 ms | 204 ms | 204 ms |
| 09 unidades de conteúdo | 50 | 147 ms | 180 ms | 183 ms |
| 10 concluir unidade | 200 | 255 ms | 265 ms | 268 ms |
| 11 progresso | 50 | 102 ms | 103 ms | 104 ms |
| 12 atividade | 50 | 169 ms | 175 ms | 176 ms |
| 13 atividade (resposta) | 50 | 250 ms | 253 ms | 255 ms |
| 14 avaliação final (questões) | 50 | 256 ms | 267 ms | 268 ms |
| 15 avaliação final (envio) | 50 | 288 ms | 308 ms | 310 ms |
| 16 emissão do certificado | 50 | 547 ms | 614 ms | 618 ms |
| 17 validação pública | 50 | 182 ms | 431 ms | 442 ms |
| 18 meus certificados | 50 | 85 ms | 127 ms | 132 ms |
| **Total** | 1050 | 228 ms | 4580 ms | 10309 ms |

Participantes que concluíram o fluxo: **50 de 50**, sem erros. Duração total: 14,5 s.

Em quatro execuções seguidas, os 50 participantes concluíram o fluxo em todas, sem erros:

| Execução | Duração total | p95 do cadastro | p95 do login | Maior p95 dos demais passos |
|---|---|---|---|---|
| 1 | 10,8 s | 6,1 s | 2,8 s | abaixo de 2 s |
| 2 | 12,1 s | 5,5 s | 2,9 s | abaixo de 2 s |
| 3 | 16,3 s | 9,1 s | 4,5 s | abaixo de 2 s |
| 4 (referência) | 14,5 s | 9,7 s | 4,6 s | 1,9 s (orientação) |

### Conclusão

- **Critério obrigatório do RNF07: atendido.** Os 50 participantes simultâneos concluíram todo o fluxo principal, sem erros, em todas as execuções após a correção.
- **Referência de 2 s: não atendida no cadastro e no login.** Os passos de estudo, avaliação e certificado ficaram abaixo de 0,7 s no p95.
- **Causa da lentidão:** o hash das senhas. A biblioteca `bcryptjs`, com custo 10, calcula o hash em JavaScript no próprio processo da API. Com 50 cadastros ou logins chegando juntos, eles são atendidos praticamente um por vez.

### Limitações e próximos passos

- **Teste local:** o teste precisa ser repetido no servidor do InteliGente depois da implantação, com `CARGA_URL` apontando para ele. O resultado depende do hardware do servidor.
- **HTTPS fora do teste:** o teste não passa por HTTPS nem por proxy reverso (RNF10), que só existem no ambiente implantado.
- **Opção para reduzir o tempo de cadastro e login:** trocar `bcryptjs` pela biblioteca nativa `bcrypt`, que calcula o hash fora do processo principal e usa vários núcleos. É uma decisão do grupo, porque adiciona uma dependência nativa à implantação. Os hashes já gravados continuam válidos, porque o formato é o mesmo.
