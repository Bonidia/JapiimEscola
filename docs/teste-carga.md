# Teste de carga — RNF07

O RNF07 pede que o sistema suporte **pelo menos 50 acessos simultâneos no fluxo principal, conforme cenário de teste documentado**. Este documento descreve esse cenário, como executá-lo e os resultados obtidos.

## Cenário

Cada participante percorre o fluxo principal completo, do cadastro à validação do certificado:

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

### Cenário oficial do RNF07

Representa uma turma usando a plataforma ao mesmo tempo, por exemplo no início de uma oficina:

- **50 participantes chegam ao longo de 30 s**, em intervalos iguais.
- **Antes de cada passo, cada participante faz uma pausa aleatória de 1 a 3 s**, que representa o tempo de leitura e de resposta de uma pessoa. É uma pausa curta: no uso real, a leitura de cada unidade leva minutos.
- Como cada sessão dura mais que a janela de chegada, **os 50 participantes ficam no fluxo ao mesmo tempo**. O script mede e informa esse número.
- **A API usa a configuração de produção**, com uma exceção: o limite por IP das rotas de autenticação (ver [Configuração do servidor de carga](#configuração-do-servidor-de-carga)).

### Teste de pico

Para conhecer o limite da aplicação, o mesmo fluxo também é medido no pior caso: **os 50 participantes começam no mesmo instante, sem pausas**, de modo que os 50 cadastros chegam juntos. É um cenário mais severo que o uso esperado, e o resultado fica registrado como limitação conhecida.

### Critérios

- **Obrigatório (RNF07):** os 50 participantes estão no fluxo ao mesmo tempo e todos o concluem, sem nenhum erro.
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

Por fim, rode o cenário oficial:

```bash
npm run carga:executar
```

Para o teste de pico, zere a janela de chegada e as pausas:

```bash
CARGA_CHEGADA_S=0 CARGA_PAUSA_MIN_MS=0 CARGA_PAUSA_MAX_MS=0 npm run carga:executar
```

No PowerShell, defina as variáveis antes com `$env:CARGA_CHEGADA_S=0`, e assim por diante.

O script imprime uma tabela com a mediana, o p95 e o máximo de cada passo, quantos participantes ficaram no fluxo ao mesmo tempo, e termina com código 1 se o critério obrigatório não for atendido. Variáveis opcionais:

| Variável | Padrão | Uso |
|---|---|---|
| `CARGA_URL` | `http://localhost:3000/api/v1` | API testada. Serve para testar o servidor de implantação |
| `CARGA_USUARIOS` | `50` | Participantes |
| `CARGA_CHEGADA_S` | `30` | Janela em que os participantes chegam. `0` faz todos começarem juntos |
| `CARGA_PAUSA_MIN_MS` e `CARGA_PAUSA_MAX_MS` | `1000` e `3000` | Pausa aleatória antes de cada passo, exceto o cadastro |
| `CARGA_LIMITE_P95_MS` | `2000` | Referência de desempenho por passo |

Cada execução cadastra participantes novos, com e-mails e CPFs únicos. O teste pode ser repetido sem preparar o banco de novo.

## Configuração do servidor de carga

O `npm run carga:servidor` sobe a API com a configuração de produção, com uma única diferença, definida em `carga/servidor.ts` só quando a variável ainda não existe:

| Variável | Valor no teste | Em produção | Motivo |
|---|---|---|---|
| `RATE_LIMIT_AUTH_MAX` | `1000` | `10` por IP a cada 15 min | Os 50 participantes virtuais saem do mesmo IP. Em produção, cada pessoa tem o próprio IP |

Os limites de transação do Prisma são os de produção (2 s para iniciar e 5 s para concluir). Para medir o pico com limites maiores, suba o servidor com `PRISMA_TRANSACTION_TIMEOUT_MS=15000`.

## Resultados

Ambiente: um único computador (Intel Core i5-12450HX, 8 núcleos e 16 GB de RAM), com a API em Node.js 24 e o PostgreSQL 17 em Docker. **Não é o servidor do InteliGente**: o teste precisa ser repetido lá depois da implantação.

### Cenário oficial (25/11/2026)

Com a configuração de produção, **o critério do RNF07 foi atendido nas quatro execuções**: os 50 participantes ficaram no fluxo ao mesmo tempo e todos o concluíram, sem erros.

| Execução | Duração total | Participantes no fluxo ao mesmo tempo | p95 do cadastro | p95 do login | p95 geral | Maior tempo |
|---|---|---|---|---|---|---|
| 1 (referência) | 74,1 s | 50 | 133 ms | 108 ms | 71 ms | 521 ms |
| 2 | 77,2 s | 50 | 135 ms | 119 ms | 71 ms | 227 ms |
| 3 | 74,8 s | 50 | 130 ms | 108 ms | 70 ms | 164 ms |
| 4 | 77,9 s | 50 | 132 ms | 107 ms | 72 ms | 279 ms |

Execução de referência:

| Passo | Requisições | Mediana | p95 | Máximo |
|---|---|---|---|---|
| 01 cadastro | 50 | 72 ms | 133 ms | 521 ms |
| 02 login | 50 | 62 ms | 108 ms | 136 ms |
| 03 orientação de primeiro acesso | 50 | 6 ms | 51 ms | 64 ms |
| 04 catálogo de formações | 50 | 4 ms | 63 ms | 64 ms |
| 05 formação | 50 | 5 ms | 54 ms | 69 ms |
| 06 micromódulo | 50 | 9 ms | 68 ms | 70 ms |
| 07 diagnóstico (questões) | 50 | 11 ms | 66 ms | 73 ms |
| 08 diagnóstico (envio) | 50 | 17 ms | 67 ms | 139 ms |
| 09 unidades de conteúdo | 50 | 8 ms | 38 ms | 74 ms |
| 10 concluir unidade | 200 | 20 ms | 77 ms | 91 ms |
| 11 progresso | 50 | 8 ms | 14 ms | 75 ms |
| 12 atividade | 50 | 13 ms | 20 ms | 29 ms |
| 13 atividade (resposta) | 100 | 23 ms | 29 ms | 34 ms |
| 14 avaliação final (questões) | 50 | 15 ms | 20 ms | 33 ms |
| 15 avaliação final (envio) | 50 | 23 ms | 30 ms | 38 ms |
| 16 emissão do certificado | 50 | 20 ms | 29 ms | 36 ms |
| 17 validação pública | 50 | 4 ms | 5 ms | 6 ms |
| 18 meus certificados | 50 | 4 ms | 6 ms | 7 ms |
| **Total** | 1100 | 17 ms | 71 ms | 521 ms |

Todos os passos ficaram bem abaixo da referência de 2 s.

### Teste de pico

**Com a configuração de produção, o pico não é suportado.** Com os 50 cadastros chegando no mesmo instante, parte deles falha com erro 500 (`P2028`, transação não iniciada a tempo):

| Data | Concluíram o fluxo | Falhas |
|---|---|---|
| 11/11/2026 | 21 de 50 | 29 cadastros |
| 25/11/2026 | 30 de 50 | 20 cadastros |
| 25/11/2026 | 38 de 50 | 12 cadastros |
| 25/11/2026 | 34 de 50 | 16 cadastros |

**Causa:** o hash das senhas. O `bcryptjs`, com custo 10, calcula o hash em JavaScript no próprio processo da API. Com 50 cadastros no mesmo instante, eles são atendidos praticamente um por vez, e as transações de outras requisições esperam mais que o limite de 2 s do Prisma.

Com limites de transação maiores (`PRISMA_TRANSACTION_TIMEOUT_MS=15000`), os 50 participantes concluíram o pico em três execuções, mas com p95 de 5,6 a 6 s no cadastro e de 2,7 a 3,2 s no login. Esses limites não são usados em produção (#46): esperar mais não libera o processo mais cedo, só segura a conexão por mais tempo.

## Conclusão

- **RNF07 atendido no cenário oficial**, com a configuração de produção: 50 participantes simultâneos concluíram todo o fluxo principal, sem erros, com p95 geral de cerca de 70 ms.
- **Limitação conhecida:** 50 cadastros no mesmo instante, sem nenhum intervalo entre eles, fazem parte deles falhar. No uso esperado, isso é improvável, e o limite por IP das rotas de autenticação já barra rajadas vindas de uma mesma rede.

## Limitações e próximos passos

- **Para suportar também o pico:** o hash precisa sair do processo principal. Uma forma é trocar `bcryptjs` pela biblioteca nativa `bcrypt`, que calcula o hash em outra thread e mantém o mesmo formato, de modo que as senhas já gravadas continuam válidas. Ela adiciona uma dependência nativa à implantação.
- **Teste local:** o teste precisa ser repetido no servidor do InteliGente depois da implantação, com `CARGA_URL` apontando para ele. O resultado depende do hardware do servidor.
- **Limite por IP:** com o limite padrão de 10 tentativas, um grupo de participantes atrás do mesmo IP (por exemplo, a rede de uma escola) teria cadastros e logins recusados com 429 depois da 10ª tentativa. Vale o grupo avaliar o valor antes da formação piloto.
- **HTTPS fora do teste:** o teste não passa por HTTPS nem por proxy reverso (RNF10), que só existem no ambiente implantado.
