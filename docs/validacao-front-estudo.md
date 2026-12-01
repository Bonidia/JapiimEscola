# Etapa 2 — progresso, retomada e mídias

> **Registro histórico de desenvolvimento:** este documento registra uma etapa intermediária da implementação e validação do sistema, realizada em novembro de 2026. Os resultados e as pendências descritos correspondem ao estado do projeto naquele período. Para consultar a situação consolidada do MVP entregue, consulte o README principal e o relatório de validação final.

Registro: 05/11/2026. Branch `feat/front-estudo-validacao`, base `ec13c11`
(merge do PR #33). A integração da Mariana permanece: diagnóstico antes do
catálogo/progresso/atividade, distinção de 404 específico, diagnóstico vazio,
respostas preservadas em falha e confirmação após 409 no envio. A passagem de
04/11 permanece como histórico em `passagem-front-diagnostico-estudo.md`.

Fechamento para revisão do PR em 05/11: documentação consolidada a partir das
confirmações manuais da Mariana e das verificações automatizadas finais. As
aprovações abaixo são limitadas aos cenários executados, sem declarar validação
completa de formatos ou fluxos indisponíveis no ambiente.

## Progresso: contrato e implementação

Fontes conferidas: `backend/src/routes/me.routes.ts`,
`controllers/progresso.controller.ts`, `schemas/progresso.schemas.ts`,
`services/progresso.service.ts`, `services/atividade.service.ts` e
`prisma/schema.prisma`. Não houve alteração de backend.

| Operação | Comportamento do código atual |
|---|---|
| `GET /api/v1/me/micromodulos/:id/progresso` | Calcula a visão sem gravar avanço. Retorna `totalUnidades`, `unidadesConcluidas`, `percentualProgresso`, `unidadeRetomada: { id, ordem } ou null`, estado de atividade e `concluido` |
| `POST /api/v1/me/micromodulos/:id/unidades/:unidadeId/concluir` | Sem corpo. Salva a conclusão da unidade, recalcula/upsert do resumo e retorna a visão de progresso. Repetir uma conclusão é idempotente; pular uma unidade ou ter diagnóstico pendente retorna 409 |
| Responder atividade | O backend atualiza o resumo de progresso. O frontend passa a consultar a visão de progresso após a resposta para sincronizar o estado |

O ponto de retomada é a **primeira unidade não concluída**, calculada pelo backend
na ordem atual. Não é a última unidade aberta nem o instante do vídeo. Abrir uma
unidade ou usar Anterior/lista lateral não grava conclusão. O salvamento ocorre
ao clicar Próximo/Ir para avaliação e receber confirmação do POST. Revisitar uma
unidade também pode enviar POST idempotente; não é usado percentual para decidir
se um ID já foi concluído.

`frontend/src/lib/retomada.ts` localiza o ID de `unidadeRetomada` no catálogo.
Isso vale para a abertura, o limite da lista lateral e o avanço após salvar.
Se todas as unidades foram concluídas e a retomada é null, abre a atividade quando
há atividade, ou a última unidade para revisão. Retomada ausente com unidades
pendentes, ou ID não encontrado, gera mensagem explícita de inconsistência e
opção de sincronizar. Não há fallback por percentual, contagem como índice ou
localStorage. O percentual continua sendo usado apenas na barra de apresentação.

As operações têm trava imediata e controles bloqueados durante a requisição.
Falha no POST mantém a unidade atual; não há avanço otimista. Uma sincronização
completa é uma ação explícita, evitando desmontar automaticamente o formulário
de atividade ao receber erro. Após salvar, reentrar na rota consulta novamente o
backend por meio do carregamento preservado do PR #33.

### Resultado observado na API e confirmação manual

**Atualização confirmada pela Mariana em 05/11/2026:** no módulo fictício
`3c144f12-6067-4aec-9040-98b396f2e657`, a consulta autenticada retornou
`retomada ID=f26236f8-664c-4aaa-af81-e4ffa3019732; ordem=2`, com **uma unidade
concluída**. A Mariana informou que os prints mostram a **Unidade 2 (imagem)**
e **50% no painel**. Registrar **retomada funcionando nesse cenário**, pela
correspondência entre ID/ordem consultados e unidade exibida. Evidência: relato
da Mariana e valores da consulta fornecidos na conversa; o agente não inspecionou
nem salvou esses prints. Mariana confirmou também a sequência manual em 05/11:

1. Após **Ctrl+R**, o módulo abriu na **Unidade 2 (imagem)**.
2. Clicou em **Sair** e fez login novamente com a **mesma conta**.
3. O painel mostrou **50%**; ao clicar em **Continuar**, abriu novamente na
   **Unidade 2 (imagem)**, correspondente à ordem 2 e ao ID retornados pela API.

**Recarregamento e saída/reentrada aprovados nesse cenário**, por confirmação
manual da Mariana. Isso não amplia o resultado para outras contas, módulos ou
formatos de mídia.

Os 50% sozinhos não distinguem seleção por ID de uma inferência por percentual.
A revisão do código confirmou `ModulePage` inicializando o player com
`indiceRetomada(unidades, dados.progresso, temAtividade)`; a função usa
`findIndex` comparando `unidade.id` a `progresso.unidadeRetomada.id`. No player,
`percentualProgresso` aparece somente na barra de progresso.

O teste de renderização do player foi reforçado: mantém ID da segunda unidade,
contagem de duas conclusões (que sugeriria índice da terceira) e varia o percentual
entre **0, 50, 67 e 100**. Em todos os casos renderiza somente o conteúdo da unidade
do ID registrado. As divergências são fixtures intencionais para isolar essa
responsabilidade, não respostas atribuídas à API real. Também há cobertura de
reordenação e de ID inexistente sem fallback silencioso. Foram reexecutados os
dois arquivos de testes de retomada/player: **7/7 passaram**, sem API ou banco.

Histórico das verificações anteriores pelo agente:

- `GET http://localhost:3000/health`: `status: ok`.
- `GET /api/v1/me/micromodulos/3c144f12-6067-4aec-9040-98b396f2e657/progresso`
  **sem sessão**: HTTP **401**.
- Não houve leitura autenticada pelo agente nem POST real de conclusão nesta
  rodada. O 401 não prova ausência de persistência ou falta do campo de retomada.
  A confirmação autenticada posterior veio da consulta e do relato da Mariana,
  descritos acima.
- A automação do Chrome foi interrompida pela ferramenta porque não conseguiu
  determinar a URL atual com segurança. Nenhum teste visual foi concluído por
  essa ferramenta, e ela não foi usada novamente após o bloqueio.

Para reproduzir a verificação real sem escrever diretamente no banco:

1. Manter backend em `:3000` e Vite em `:5173` e entrar no navegador como participante de teste.
2. Executar na raiz `./docs/scripts/preparar-cenario-diagnostico.ps1 -SomenteConsultar`.
   O script solicita credenciais localmente e agora imprime o ID/ordem retornados
   pelo GET de progresso, além de tipos e IDs das unidades. Não imprime tokens.
3. Abrir o módulo, comparar a unidade visível ao ID retornado. Se necessário,
   identificar o ID no Network ou na consulta de unidades; não comparar só percentual.
4. Clicar Próximo uma vez, conferir 200 no POST de conclusão e o novo ID de
   `unidadeRetomada`. Fechar/voltar ao painel e reentrar: deve abrir esse ID.
5. Repetir o GET pelo script e comparar. Se não persistir, registrar método/rota,
   status, ID antes/depois e unidade visível, sem credenciais. Não usar seed,
   fixture histórica ou reset para repetir o percurso.

O estado registrado da API e a abertura na Unidade 2 estão **confirmados pela
Mariana no cenário de 50%, incluindo Ctrl+R e saída/login/Continuar**. Um novo
salvamento seguido de GET não foi relatado nessa sequência e não é declarado
executado por essa confirmação. O teste automatizado de POST → novo GET → índice
correto é simulado e não substitui a verificação desse salvamento real.

## Mídias e acessibilidade

Referência indicada pela Mariana: formação “Primeiros passos com prompts na
prática docente: clareza, contexto e revisão crítica”, micromódulo “Primeiros
passos com prompts na prática docente”. Prevê texto, imagem e slides/cards;
vídeo pode ser validado separadamente. Mariana informou que o piloto não aparece
em Minha formação. O repositório contém URLs
`exemplo.japiim` no seed e o logotipo da fixture, não as mídias reais do piloto.
Nenhum desses exemplos é apresentado como mídia real validada.

Alternativa autorizada para a validação local, sem preparar novos dados:
`http://localhost:5173/modulo/3c144f12-6067-4aec-9040-98b396f2e657`.
Esse módulo de teste tem texto e imagem conforme a consulta da Mariana de 04/11.
Em 05/11, Mariana confirmou a consulta autenticada de retomada e a abertura na
Unidade 2 (imagem). Isso não comprova todas as interações do renderizador.
**Slides e vídeo permanecem pendentes por falta de conteúdo publicado para teste**;
não foi feito seed/reset para disponibilizá-los.

O renderizador existente foi extraído para `components/ConteudoUnidade.tsx`, sem
adicionar biblioteca ou mudar os formatos do contrato:

- Texto permanece texto escapado pelo React, com quebras de linha preservadas.
  Conteúdo ausente tem mensagem própria.
- Imagem mantém `img`, descrição e legenda; oferece carregamento, erro e nova
  tentativa. O avanço não é liberado enquanto a imagem não carrega.
- Vídeo direto mp4/webm/ogg mantém controles nativos e oferece estado de erro e
  nova tentativa. Metadados carregados liberam a interação; isso **não comprova
  vídeo assistido**. A conclusão continua sendo decisão explícita no botão.
- Slides e vídeo de plataforma mantêm link externo, identificado como nova aba.
  Não há iframe novo nem promessa de detectar erro de outro site. Disponibilidade,
  permissões, reprodução e legendas precisam ser verificadas no destino real.
- URL ausente, malformada, com esquema diferente de http(s) ou credenciais
  embutidas não gera mídia/link ativo. A unidade informa o problema e bloqueia
  Próximo; Anterior, lista liberada e saída continuam disponíveis.

Diagnóstico: grupo de alternativas identificado pelo enunciado, foco no enunciado
ao mudar questão, foco no erro e anúncio de envio. Os radios nativos preservam
Tab/setas/Espaço. `QuestionFlow` continua compartilhado com a avaliação final;
payload, callback e trava de duplicidade do PR #33 foram preservados. As mudanças
de foco e agrupamento também afetam a avaliação final e exigem regressão manual.

Estudo: foco no conteúdo ao navegar, foco em erro, lista/Anterior bloqueados
durante salvamento. CSS preserva as cores/classes atuais e reforça foco visível,
quebra de texto, limites de mídia, largura mínima e controles no layout estreito.
Em 05/11, Mariana confirmou avanço e volta pelo teclado no estudo, com foco
visível e 50% preservados ao voltar; também confirmou texto, imagem e botões
acessíveis em 360 px. No fechamento, confirmou também a **primeira questão do
diagnóstico**: Tab, Espaço e setas funcionaram, com foco visível; em 360 px foi
possível ler o enunciado, ver as alternativas e alcançar os botões sem corte.
Essa aprovação não é extrapolada para todas as questões, leitor de tela ou para
seleção/envio da avaliação final.

## Arquivos desta etapa

| Arquivo | Finalidade |
|---|---|
| `frontend/src/pages/ModulePage.tsx` | Retomada por ID, salvamento confirmado, trava, sincronização e foco |
| `frontend/src/pages/DashboardPage.tsx` | Saudação com identificador longo quebrável e separação de “Vamos continuar?” |
| `frontend/src/lib/retomada.ts` | Resolução do ponto de retomada e limite de navegação |
| `frontend/src/components/ConteudoUnidade.tsx` | Renderização com estados e repetição de carregamento |
| `frontend/src/lib/midia.ts` | Validação de URL e seleção do renderizador existente |
| `frontend/src/components/QuestionFlow.tsx` | Foco, agrupamento das alternativas e estado anunciado de envio |
| `frontend/src/styles/app.css` | Foco e ajustes de conteúdo/layout estreito |
| `frontend/tests/entradaEstudo.test.ts` | Caso adicional de salvamento/reentrada com HTTP simulado |
| `frontend/tests/retomada.test.ts` | ID, reordenação, null e inconsistências |
| `frontend/tests/player.test.ts` | Renderiza o player na unidade do ID registrado e bloqueia retomada inconsistente |
| `frontend/tests/midia.test.ts` | Texto/URL ausentes, formatos e URLs inválidas |
| `frontend/tests/conteudoUnidade.test.ts` | HTML estático dos renderizadores e estados iniciais |
| `frontend/tests/questionFlow.test.ts` | Estrutura acessível e seleção inicial nos dois consumidores |
| `docs/scripts/preparar-cenario-diagnostico.ps1` | Expõe o retorno de retomada no modo de consulta já existente |
| `docs/scripts/tests/preparar-cenario-diagnostico.test.ps1` | Confere essa informação usando mock, sem API/banco reais |
| `docs/passagem-front-diagnostico-estudo.md` e este arquivo | Ligação com o histórico e resultados/pendências atuais |

`backend/scripts/` já estava não rastreado ao iniciar. Não foi alterado nem
executado; continua fora da recomendação de commit. Não houve mudança de regras
do backend, endpoint, dependências ou armazenamento local de progresso.

## Testes e resultados

### Envio duplicado do diagnóstico — aprovado em 05/11/2026

Mariana realizou **dois cliques rápidos em “Concluir diagnóstico”**, com a
simulação de **4G lenta** ativada. Na aba Rede filtrada por `diagnostico`, a
captura anexada à conversa mostra **um único POST com status 201**, seguido de
**dois GET com status 200**. O estudo abriu na **Unidade 1 (texto)**, com progresso
de conteúdo em 0%, no módulo `3c144f12-6067-4aec-9040-98b396f2e657`.

**Bloqueio de envio duplicado aprovado nesse cenário**, com base no procedimento
relatado pela Mariana e na captura inspecionada na conversa. Os dois GET são
consultas, não envios duplicados. Não foi determinada nesta verificação a causa
da repetição dos GET. A evidência não é extrapolada para múltiplas abas ou outros
cenários de concorrência. A captura está anexada à conversa; não foi salva pelo
agente nem verificada como arquivo no repositório. Não são registrados dados da
conta, senhas ou tokens.

### Teclado, 360 px e separação da barra lateral — 05/11/2026

**Aprovado por confirmação manual da Mariana:** avanço e volta pelo teclado no
estudo, foco visível e 50% preservados ao voltar. Em 360 px, texto, imagem e botões
ficaram acessíveis. A Mariana apontou, contudo, “Voltar à formação” colado ao rótulo
“MICROMÓDULO”; esse detalhe motivou o ajuste abaixo, posterior à validação manual.

Inspeção do código: o link é inline e `.eyebrow` era `inline-block`; a margem
superior não garantia quebra de linha entre eles. Em `styles/app.css`, o rótulo
da barra lateral agora é `display: block`, com `margin-top: 1.5rem`. A margem saiu
do atributo inline de `ModulePage.tsx` para essa regra local.

A barra horizontal tem origem no `overflow-x: auto` de `.slide-list`, definido
no breakpoint de 820 px. A regra anterior reservava **quatro** colunas de no mínimo
130 px, mesmo com duas unidades. O override agora cria uma coluna por item
(`grid-auto-flow: column`, `grid-auto-columns: minmax(130px, 1fr)`), sem colunas
vazias, e limita a largura da lista ao contêiner. A rolagem horizontal permanece
**no elemento da lista**, quando os itens não cabem. Não foi aplicado overflow
horizontal à barra lateral, ao conteúdo ou à página, nem ocultado overflow do body
para mascarar o problema. Com duas unidades, as colunas mínimas e o gap cabem na
largura disponível em 360 px; isso foi conferido pela regra CSS, não por medição
de layout no navegador.

Após esse ajuste: os dois testes existentes de renderização do player passaram;
lint/build e diff foram conferidos. No fechamento de 05/11, **Mariana confirmou o
reteste visual aprovado do estudo em 360 px**, encerrando a pendência de nova
conferência visual desse ajuste no cenário de teste. A contenção da rolagem na
lista também foi conferida no CSS; não foi realizada medição geométrica pelo
agente. Nenhuma captura desse reteste foi localizada no repositório. Slides e
vídeo continuam pendentes por falta de conteúdo publicado.

### Primeira questão do diagnóstico — teclado e 360 px aprovados em 05/11/2026

Confirmação manual da Mariana: **Tab, Espaço e setas** funcionaram na primeira
questão, o foco permaneceu visível e, em **360 px**, enunciado, alternativas e
botões estavam acessíveis, sem corte. Esse resultado exercita a primeira questão
do diagnóstico que usa `QuestionFlow`; não comprova por si só o formulário de
avaliação final, que compartilha o componente. Não é uma auditoria completa com
leitor de tela. Evidência: relato fornecido na conversa, sem atribuir ao agente a
execução manual nem afirmar que os prints estão versionados.

### Navegação até ausência de avaliação final — verificada em 05/11/2026

Em **360 px**, Mariana clicou em **“Ir para avaliação”** no módulo fictício
`3c144f12-6067-4aec-9040-98b396f2e657`. A navegação abriu a rota
`/modulo/3c144f12-6067-4aec-9040-98b396f2e657/avaliacao`, exibindo
**“Este micromódulo não tem avaliação final.”** e o botão **“Voltar ao painel”**.

**Navegação até a tela de ausência verificada**, com base no relato da Mariana
e na captura anexada à conversa, inspecionada pelo agente. A captura mostra a
largura de 360 px, a rota, a mensagem e o botão disponível. Não foi informado
clique nesse botão; seu retorno ao painel não é marcado como testado.

**A regressão de seleção e envio da avaliação final permanece pendente**, por
falta de avaliação/questões configuradas para esse fluxo no módulo de teste.
Esse resultado não comprova a execução de `QuestionFlow` na avaliação final.
A aba Rede na captura está filtrada por `diagnostico`; não foi inferido status
da requisição de avaliação a partir dela. A captura permanece como anexo da
conversa, sem cópia salva ou caminho de evidência afirmado no repositório.

### Saudação do painel — ajuste em 05/11/2026

Mariana relatou identificador longo cortado à direita no card de saudação em
360 px. O título agora separa saudação e “Vamos continuar?” em dois spans de bloco,
com margem superior de 0,75rem antes da pergunta. `overflow-wrap: anywhere` no
título permite quebrar identificadores sem espaços; `min-width: 0` no card evita
que o conteúdo imponha largura mínima ao grid. Foram preservados cores, fontes,
padding, decoração e os breakpoints existentes do painel, inclusive o grid de
desktop. O `overflow: hidden` decorativo do card não foi removido para mascarar
o problema.

Arquivos: `DashboardPage.tsx` e `styles/app.css`. Lint, build e diff passaram após
o ajuste. Não foi adicionado teste automatizado que apenas reproduz essas regras
de CSS. A inspeção estática confirma que a quebra e a margem se aplicam tanto em
360 px quanto no desktop; a confirmação visual nos dois tamanhos ainda está
pendente devido à limitação de acesso ao Chrome nesta sessão. Não há nova captura
salva do painel corrigido.

### Comandos e quadro consolidado (resultados)

Da raiz:

```powershell
node backend/node_modules/tsx/dist/cli.mjs --tsconfig frontend/tsconfig.app.json --test frontend/tests/*.test.ts
pwsh -NoProfile -File docs/scripts/tests/preparar-cenario-diagnostico.test.ps1
git diff --check
```

Em `frontend`: `npm run lint` e `npm run build`.
O carregador `tsx` existente usa explicitamente a configuração JSX do frontend
para renderização estática nos testes. Não importa setup de testes do backend.
Renderização estática não executa efeitos, eventos de rede, cliques ou foco real.

| Verificação | Resultado/limite |
|---|---|
| Testes frontend | **36/36** passaram na rodada final de fechamento, com todo o código atual; inclui os 14 casos do PR #33, resolução por ID, reentrada simulada e renderização estática do player/unidades/QuestionFlow |
| Confirmação específica de retomada em 05/11 | **7/7** testes de `player.test.ts` e `retomada.test.ts` reexecutados após reforçar o caso de percentuais divergentes |
| Testes do utilitário PowerShell | **6 verificações passaram na rodada final**, totalmente simuladas; consulta imprime ID/ordem |
| Lint/build frontend | **Ambos passaram novamente no fechamento**, incluindo os últimos ajustes de layout e saudação; Vite compilou 130 módulos. O erro inicial de `unknown` em JSX já foi corrigido |
| `git diff --check` | Passou sem erros de whitespace |
| Saúde API | `ok`; não implica autenticação |
| GET progresso real sem sessão | 401 observado pelo agente; posteriormente Mariana confirmou consulta autenticada com ID da Unidade 2 e uma conclusão |
| Abrir na unidade registrada | **Aprovado pela Mariana em 05/11:** ID `f26236f8-664c-4aaa-af81-e4ffa3019732`, ordem 2, Unidade 2 imagem exibida, painel 50% |
| Recarregamento (Ctrl+R) | **Aprovado pela Mariana em 05/11:** abriu novamente na Unidade 2 (imagem), correspondente à retomada registrada |
| Saída/reentrada | **Aprovado pela Mariana em 05/11:** Sair → login com a mesma conta → painel 50% → Continuar → Unidade 2 (imagem), conforme ID/ordem da API |
| Bloqueio de envio duplicado do diagnóstico | **Aprovado em 05/11:** dois cliques rápidos sob 4G lenta; Rede com um POST 201 e dois GET 200; estudo abriu na Unidade 1. Relato da Mariana e captura anexada à conversa, sem arquivo de evidência salvo no repositório |
| Texto/imagem do módulo alternativo | Mariana confirmou apresentação/navegação básica e retomada, além do reteste visual do estudo em 360 px no fechamento; não extrapolar para falhas de mídia não exercitadas |
| Slides/cards reais e vídeo real | **Pendentes por falta de conteúdo publicado para teste** |
| Teclado e foco no estudo | **Aprovados pela Mariana em 05/11:** avanço e volta por teclado, foco visível, 50% preservados ao voltar |
| Texto/imagem/botões em 360 px | **Aprovados pela Mariana em 05/11, inclusive reteste visual após o ajuste do estudo** |
| Separação da barra lateral e rolagem da lista | CSS corrigido: rótulo em bloco e lista sem quatro colunas obrigatórias; overflow-x restrito à lista no código. **Reteste visual do estudo em 360 px aprovado pela Mariana no fechamento** |
| Ir para avaliação → tela de ausência em 360 px | **Verificado pela Mariana em 05/11:** rota `/avaliacao`, mensagem “Este micromódulo não tem avaliação final.” e botão “Voltar ao painel” visíveis; clique no botão de retorno não relatado |
| Seleção e envio da avaliação final | **Pendentes por falta de avaliação/questões configuradas nesse módulo**; abrir a tela de ausência não exercita o formulário compartilhado |
| Primeira questão do diagnóstico: teclado/foco/360 px | **Aprovada pela Mariana em 05/11:** Tab, Espaço e setas, foco visível, enunciado/alternativas/botões acessíveis sem corte |
| Leitor de tela e regressão completa da avaliação final | Não comprovados pela primeira questão do diagnóstico. Seleção/envio da avaliação final pendentes por falta de dados configurados |
| Seed/reset/fixture histórica/testes de backend | **Não executados**; nenhum teste de limpeza do banco foi disparado |

O agente não salvou capturas de navegador nesta etapa; as evidências de envio
duplicado e ausência de avaliação foram inspecionadas nos anexos da conversa.
Uma nova busca de PNG/JPG/JPEG/WEBP/GIF/PDF no repositório, excluindo dependências,
`.git` e builds, localizou somente quatro logotipos em `frontend/src/assets`.
Não há caminho de print de teste localizado para incluir no staging.

**Pendências por falta de dados configurados:** slides/cards reais, vídeo real e
seleção/envio da avaliação final. A navegação até a tela de ausência dessa
avaliação em 360 px já foi verificada e não está sendo confundida com teste do
formulário. A aprovação de teclado do diagnóstico se limita à primeira questão;
leitor de tela e a confirmação visual da saudação do painel nos dois tamanhos
não foram informados como executados. Não houve criação de dados para contornar
essas limitações. Commit e push permanecem com a Mariana.
