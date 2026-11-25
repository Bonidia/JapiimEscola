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
| 13 | Resposta da atividade (uma por pergunta) | `POST /micromodulos/:id/atividade/respostas` |
| 14 | Avaliação final (questões) | `GET /micromodulos/:id/avaliacao` |
| 15 | Avaliação final (envio) | `POST /micromodulos/:id/avaliacao` |
| 16 | Emissão do certificado | `POST /micromodulos/:id/certificado` |
| 17 | Validação pública | `GET /certificados/validar/:codigo` |
| 18 | Meus certificados | `GET /me/certificados` |

São 22 requisições por participante, 1.100 no total. O conteúdo é uma formação publicada com um micromódulo de 4 unidades, 5 questões e uma atividade com duas perguntas de escolha única, no mesmo formato da formação piloto. Na avaliação final, cada participante responde corretamente e é aprovado.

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

## Configuração do servidor de carga

O `npm run carga:servidor` sobe a API com duas diferenças em relação à produção, ambas definidas em `carga/servidor.ts` só quando a variável ainda não existe:

| Variável | Valor no teste | Em produção | Motivo |
|---|---|---|---|
| `RATE_LIMIT_AUTH_MAX` | `1000` | `10` por IP a cada 15 min | Os 50 participantes virtuais saem do mesmo IP. Em produção, cada pessoa tem o próprio IP |
| `PRISMA_TRANSACTION_TIMEOUT_MS` | `15000` | Padrão do Prisma (2 s para iniciar e 5 s para concluir) | Ver os resultados abaixo |

Para rodar com os limites de transação de produção, suba o servidor com `PRISMA_TRANSACTION_TIMEOUT_MS=0`.

## Resultados

Ambiente: um único computador (Intel Core i5-12450HX, 8 núcleos e 16 GB de RAM), com a API em Node.js 24 e o PostgreSQL 17 em Docker. **Não é o servidor do InteliGente**: o teste precisa ser repetido lá depois da implantação.

### Primeira execução (11/11/2026)

Na primeira execução, **29 dos 50 cadastros falharam** com erro 500 (`P2028`, transação não iniciada a tempo).

O cadastro grava a conta, o participante e a identidade longitudinal numa transação. O Prisma espera no máximo 2 s para iniciar uma transação. Com 50 cadastros chegando juntos, o hash das senhas com `bcryptjs`, que é JavaScript puro e roda no próprio processo da API, ocupou o processo por vários segundos, e as transações estouraram esse prazo.

Os limites maiores de transação passaram a valer só no servidor de carga (#46). Esperar mais não desbloqueia o processo mais cedo: só prolonga o tempo em que a conexão fica presa a uma transação parada, o que aproxima o pool do esgotamento. Em produção, vale o padrão do Prisma.

### Execuções de 25/11/2026

Os testes de 25/11 já usam a atividade de escolha única (#41) e o limite por IP nas rotas de autenticação (#40).

**Com a configuração do servidor de carga**, os 50 participantes concluíram o fluxo, sem erros, nas três execuções:

| Execução | Duração total | p95 do cadastro | p95 do login | Demais passos (maior p95) |
|---|---|---|---|---|
| 1 (referência) | 12,4 s | 5,6 s | 2,7 s | 2,3 s (orientação) |
| 2 | 12,9 s | 5,7 s | 3,2 s | 1,8 s (orientação) |
| 3 | 13,3 s | 6,0 s | 2,8 s | 1,2 s (orientação) |

Execução de referência:

| Passo | Requisições | Mediana | p95 | Máximo |
|---|---|---|---|---|
| 01 cadastro | 50 | 3265 ms | 5643 ms | 5645 ms |
| 02 login | 50 | 1915 ms | 2681 ms | 2728 ms |
| 03 orientação de primeiro acesso | 50 | 1119 ms | 2342 ms | 2519 ms |
| 04 catálogo de formações | 50 | 70 ms | 256 ms | 313 ms |
| 05 formação | 50 | 91 ms | 96 ms | 98 ms |
| 06 micromódulo | 50 | 147 ms | 153 ms | 155 ms |
| 07 diagnóstico (questões) | 50 | 161 ms | 167 ms | 167 ms |
| 08 diagnóstico (envio) | 50 | 250 ms | 300 ms | 305 ms |
| 09 unidades de conteúdo | 50 | 149 ms | 198 ms | 200 ms |
| 10 concluir unidade | 200 | 259 ms | 413 ms | 446 ms |
| 11 progresso | 50 | 282 ms | 292 ms | 293 ms |
| 12 atividade | 50 | 396 ms | 407 ms | 409 ms |
| 13 atividade (resposta) | 100 | 610 ms | 749 ms | 754 ms |
| 14 avaliação final (questões) | 50 | 487 ms | 542 ms | 544 ms |
| 15 avaliação final (envio) | 50 | 658 ms | 676 ms | 688 ms |
| 16 emissão do certificado | 50 | 645 ms | 666 ms | 696 ms |
| 17 validação pública | 50 | 185 ms | 248 ms | 255 ms |
| 18 meus certificados | 50 | 85 ms | 128 ms | 128 ms |
| **Total** | 1100 | 275 ms | 2677 ms | 5645 ms |

**Com os limites de transação de produção** (`PRISMA_TRANSACTION_TIMEOUT_MS=0`), o critério **não foi atendido**:

| Execução | Concluíram o fluxo | Falhas |
|---|---|---|
| 1 | 30 de 50 | 20 cadastros com erro 500 (`P2028`) |
| 2 | 38 de 50 | 12 cadastros com erro 500 (`P2028`) |

### Conclusão

- **Com a configuração de produção, o RNF07 não é atendido.** Com 50 cadastros simultâneos, entre 12 e 20 falharam com erro 500. Os limites maiores de transação só escondem o problema no servidor de carga.
- **Com a configuração do servidor de carga**, os 50 participantes concluem o fluxo, mas cadastro e login passam da referência de 2 s.
- **Causa:** o hash das senhas. O `bcryptjs`, com custo 10, calcula o hash em JavaScript no próprio processo da API. Com dezenas de cadastros ou logins chegando juntos, eles são atendidos praticamente um por vez, e as transações de outras requisições esperam além do limite.
- **Passos de estudo, avaliação e certificado:** ficaram abaixo de 0,8 s no p95 em todas as execuções. O gargalo é só a autenticação.

### Limitações e próximos passos

- **Para atender ao RNF07 em produção**, o hash precisa sair do processo principal: trocar `bcryptjs` pela biblioteca nativa `bcrypt`, que calcula o hash em outra thread e usa vários núcleos, ou reduzir o custo do hash. Os hashes já gravados continuam válidos com a biblioteca nativa, porque o formato é o mesmo. É uma decisão do grupo, porque adiciona uma dependência nativa à implantação.
- **Teste local:** o teste precisa ser repetido no servidor do InteliGente depois da implantação, com `CARGA_URL` apontando para ele. O resultado depende do hardware do servidor.
- **Limite por IP:** com o limite padrão de 10 tentativas, um grupo de participantes atrás do mesmo IP (por exemplo, a rede de uma escola) teria cadastros e logins recusados com 429 depois da 10ª tentativa. Vale o grupo avaliar o valor antes da formação piloto.
- **HTTPS fora do teste:** o teste não passa por HTTPS nem por proxy reverso (RNF10), que só existem no ambiente implantado.
