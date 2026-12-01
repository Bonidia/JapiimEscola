# Passagem: diagnóstico e entrada no estudo — Mariana → Sabrina

> **Registro histórico de desenvolvimento:** este documento registra uma etapa intermediária da implementação e validação do sistema, realizada em novembro de 2026. Os resultados e as pendências descritos correspondem ao estado do projeto naquele período. Para consultar a situação consolidada do MVP entregue, consulte o README principal e o relatório de validação final.

> Atualização de 05/11/2026: a segunda etapa foi assumida pela Mariana na branch
> `feat/front-estudo-validacao`, a partir do merge do PR #33 (`ec13c11`). O contrato
> de progresso foi integrado por ID de retomada. Alterações, testes atuais e
> limitações da validação autenticada/visual estão em [validacao-front-estudo.md](validacao-front-estudo.md).
> O registro de 04/11 abaixo permanece como histórico da primeira etapa.
>
> Confirmação manual da etapa 2 em 05/11: Mariana consultou uma unidade concluída
> e retomada `f26236f8-664c-4aaa-af81-e4ffa3019732` (ordem 2) e confirmou a Unidade 2
> imagem na tela e 50% no painel. Retomada funcionou nesse cenário. A seleção por
> ID foi conferida no código e em teste do player com percentuais divergentes;
> 7 testes de player/retomada passaram. Slides e vídeo seguem pendentes por falta
> de conteúdo publicado. Mariana confirmou também em 05/11: Ctrl+R abriu a Unidade 2;
> Sair → login com a mesma conta → painel 50% → Continuar abriu a Unidade 2 novamente.
> Recarregamento e saída/reentrada aprovados nesse cenário; detalhes em
> `validacao-front-estudo.md`.

Registro de 04/11/2026. Branch confirmada: `feat/front-diagnostico-estudo-mariana`.
Base local observada: `2cc00fa`. Sem commit, push ou PR nesta execução, conforme solicitação.
Cards: [diagnóstico](https://trello.com/c/yyy3ZFAT) e [estudo](https://trello.com/c/HUNaHavr).
Somente a etapa da Mariana foi implementada; os cards não foram marcados como concluídos.

Fechamento da etapa: implementação pronta para revisão/passagem à Sabrina. A
Mariana confirmou em 04/11 os testes manuais relacionados abaixo. Nesta revisão
final foram executadas apenas verificações sem banco: testes de frontend, testes
simulados do utilitário PowerShell, lint, build e conferência de diff. Nenhuma
alteração adicional de código de produção foi necessária. Nenhum arquivo foi
apagado ou adicionado ao staging; a lista de inclusão no PR é uma recomendação.

## Instruções, caminhos e decisões

Lidos: instruções fornecidas pela Mariana, `README.md`, `CONTRIBUTING.md`, os dois
`package.json`, `docs/api.md`, tipos, cliente HTTP, hook de carregamento e as rotas,
controllers, services e schemas correspondentes. Não foi encontrado `AGENTS.md`
adicional no projeto na busca que exclui `node_modules` e `.git`.
`docs/api.md` cobre catálogo/autoria, mas declara expressamente não documentar a
jornada do participante. Para essa jornada, as fontes abaixo são o código atual.
Não houve atualização de branch, merge, commit ou push.

Inventário completo do diff e dos arquivos não rastreados revisados. **Sim** indica
recomendação para este PR; não significa que o arquivo foi adicionado ao staging.

| Arquivo | Responsabilidade/alteração | PR |
|---|---|---|
| `frontend/src/pages/DiagnosticPage.tsx` | Carregamento, erro com nova consulta, conclusão explícita, questões vazias, envio e transição ao estudo; confirma estado persistido depois de conflito 409 | Sim |
| `frontend/src/components/QuestionFlow.tsx` | Seleção obrigatória também no handler; verifica todas as respostas; trava imediata com `useRef`, controles desabilitados, respostas mantidas após erro e guarda para lista vazia | Sim |
| `frontend/src/lib/diagnostico.ts` | Consulta compartilhada; somente o 404 específico significa ausência | Sim |
| `frontend/src/lib/carregarModulo.ts` | Sequência diagnóstico → catálogo → progresso/atividade e retorno discriminado por etapa | Sim |
| `frontend/src/pages/ModulePage.tsx` | Usa a sequência, permite nova consulta e reinicia ao mudar ID; preserva quebras do texto e limita imagem à área disponível | Sim |
| `frontend/src/lib/types.ts` | União discriminada do diagnóstico e tipo da nota persistida | Sim |
| `frontend/tests/entradaEstudo.test.ts` | 14 testes de consultas, erros e entrada na primeira unidade com HTTP simulado; não usa o setup Vitest do backend | Sim |
| `backend/tests/diagnosticoEstudo.test.ts` | 3 testes de contrato/persistência/concorrência, com infraestrutura existente; não altera endpoints ou regras. Não executado nesta revisão final | Sim, como cobertura de integração da entrega |
| `docs/scripts/preparar-cenario-diagnostico.ps1` | Consulta/reutilização e preparo aditivo via API, credenciais locais, modo `-SomenteConsultar` e bloqueio explícito quando falta configuração de diagnóstico | Sim |
| `docs/scripts/preparar-cenario-diagnostico.md` | Operação, fontes, limitações e cenários do script | Sim |
| `docs/scripts/tests/preparar-cenario-diagnostico.test.ps1` | Seis verificações de orquestração com HTTP/autenticação simulados; não acessa API real nem banco | Sim |
| `docs/passagem-front-diagnostico-estudo.md` | Contratos, revisão de arquivos, resultados e passagem | Sim |
| `backend/scripts/preparar-front-diagnostico-estudo.ts` | Fixture histórica que cria formação/módulos diretamente por Prisma, publica sem controllers e inclui diagnóstico vazio; cada execução duplica o catálogo fictício | **Não**; preservar no disco, fora do commit recomendado |

O script Prisma não é necessário para a aplicação nem para os testes de frontend.
Embora não exclua dados, usa escrita direta e não segue o fluxo de publicação da
API. Não deve ser a instrução de preparação do PR. A existência e a execução
anterior ficam registradas para rastreabilidade; não foi apagado nem reexecutado.
O teste de integração usa Prisma apenas para suas fixtures no banco de teste,
não como caminho de preparação do ambiente de desenvolvimento. Sua URL
`/teste-prompt.svg` é apenas um valor de contrato: o arquivo não existe no
repositório e esse teste não comprova carregamento de mídia.

As classes e a identidade visual existentes foram mantidas. `QuestionFlow` também
é usado por `frontend/src/pages/AssessmentPage.tsx`: a assinatura das props foi
preservada e as proteções de envio se aplicam aos dois consumidores. As regras de
tentativas da avaliação final não foram alteradas. Sua regressão no navegador
continua pendente.

Revisão dos consumidores: `rg` encontrou somente `DiagnosticPage.tsx` e
`AssessmentPage.tsx`. Ambos entregam `onEnviar: Promise<void>` e navegam após
sucesso, portanto a trava mantida até desmontagem é compatível com ambos. Em erro,
o callback rejeita e o componente libera novo envio sem apagar escolhas. A
avaliação final também passa a bloquear radios/voltar durante envio e ocultar o
link inicial enquanto envia. Critérios de aprovação, limites de tentativas,
payload e navegação de resultado não mudaram. Lint/build conferem a integração
estática; os 14 testes de carregamento não exercitam cliques no componente.

`useRef` mantém uma trava que muda imediatamente, antes do próximo render do
React; `useState` apresenta o estado de envio na interface. Em erro, somente a
trava e o estado de envio são liberados: as escolhas e o índice permanecem.
Após sucesso, o consumidor navega e desmonta o formulário. Não há persistência
de rascunho após sair/recarregar a página. As instâncias por ID adicionadas às
páginas de diagnóstico/estudo reiniciam o estado ao trocar de micromódulo; não
houve alteração da página de avaliação final.

## Contratos confirmados

Base: `/api/v1`, montada em `backend/src/routes/index.ts`. Autenticação Bearer
pelo cliente existente `frontend/src/lib/api.ts`; sessão expirada (401 com token)
usa o callback existente. Erros: `{ message, details? }`; 422 inclui detalhes de
validação (`backend/src/middlewares/error-handler.ts`). IDs são UUID.

### Diagnóstico

Fontes: `backend/src/routes/diagnostico.routes.ts`,
`controllers/diagnostico.controller.ts`, `services/diagnostico.service.ts`,
`services/avaliacoes.shared.ts`, `schemas/diagnostico.schemas.ts` e
`prisma/schema.prisma` (caminhos relativos a `backend`).

| Método/rota | Envio e retorno | Erros/regras |
|---|---|---|
| `GET /micromodulos/:id/diagnostico` | 200: `{ jaRealizado: false, questoes: [{ id, enunciado, alternativas: [{ id, texto }] }] }` ou `{ jaRealizado: true, nota }` | Questões e alternativas embaralhadas, sem gabarito; exige identidade longitudinal de participante (403 caso ausente); 401 sem autenticação; 422 UUID inválido |
| `POST /micromodulos/:id/diagnostico` | `{ respostas: [{ questaoId, alternativaId }] }` → 201 `{ nota, acertos, totalQuestoes }` | 422 lista vazia, UUID inválido ou questão repetida; 400 respostas incompletas, questão/alternativa incompatível ou banco de questões vazio; 409 tentativa já concluída, inclusive concorrência |

Distinções essenciais:

- 404 `Este micromódulo não possui diagnóstico configurado.`: ausência conhecida.
- 404 `Micromódulo não encontrado.`: módulo inexistente; não libera estudo.
- 200 `{ jaRealizado: false, questoes: [] }`: diagnóstico configurado sem questões;
  bloqueia a jornada e exige preparo do conteúdo. Não significa conclusão.
- Somente `jaRealizado: true` confirma que já foi respondido. A nota do GET vem
  de um Decimal nullable do Prisma; no JSON pode ser string. O POST calcula um número.
- O POST persiste tentativa e respostas em transação. Não registra unidades como
  concluídas; a mensagem da interface foi ajustada para não afirmar isso.
- Após 409 no envio, o frontend consulta novamente: só navega se o GET confirmar
  `jaRealizado: true`; nos demais casos apresenta erro e mantém as escolhas.

Como não há código de erro estável no JSON, o frontend compara **status e mensagem
exata** para reconhecer ausência. Mudança de mensagem exige alinhamento com backend;
um 404 genérico permanece erro. Nenhuma regra do backend foi alterada.

### Micromódulo e unidades

Fontes em `backend/src`: `routes/micromodulo.routes.ts`,
`controllers/micromodulo.controller.ts`, `services/micromodulo.service.ts`,
`services/editorial.service.ts`, `schemas/micromodulo.schemas.ts`,
`routes/unidadeConteudo.routes.ts`, `controllers/unidadeConteudo.controller.ts`,
`services/unidadeConteudo.service.ts`, `schemas/unidadeConteudo.schemas.ts`.

| Método/rota | Retorno/regras |
|---|---|
| `GET /micromodulos/:id` | 200 com `id`, `titulo`, duração, status, `unidadesConteudo` em ordem crescente e formações; participante só vê publicados; não publicado ou inexistente → 404 `Micromódulo não encontrado.` |
| `GET /micromodulos/:id/unidades` | 200 array ordenado: `{ id, micromoduloId, ordem, tipoConteudo, conteudoTexto, urlMidia }` |
| `GET /micromodulos/:id/unidades/:unidadeId` | 200 unidade; 404 se módulo invisível ou unidade não encontrada |

Os GETs de unidades e catálogo exigem autenticação e validam UUID (422).
`TEXTO` exige texto; `IMAGEM`, `SLIDE` e `VIDEO` exigem URL http(s) de até 255
caracteres; texto é opcional como legenda nesses três tipos. O player já usa as
unidades embutidas no GET de micromódulo, sem uma consulta duplicada às unidades.
Mantidos vídeo direto em `<video controls>`, links externos de outros vídeos e
slides. Nenhuma mídia adicional foi implementada nesta etapa.

### Progresso e atividade

Fontes em `backend/src`: `routes/me.routes.ts`,
`controllers/progresso.controller.ts`, `services/progresso.service.ts`,
`schemas/progresso.schemas.ts`, `services/atividade.service.ts`,
`routes/atividade.routes.ts`, `controllers/atividade.controller.ts`,
`schemas/atividade.schemas.ts`.

| Método/rota | Envio/retorno e erros |
|---|---|
| `GET /me/micromodulos/:id/progresso` | 200 `{ micromodulo, totalUnidades, unidadesConcluidas, percentualProgresso, unidadeRetomada: { id, ordem } ou null, atividade: { id, obrigatoria, respondida } ou null, concluido }`; 403 sem identidade, 404 módulo inexistente, 422 UUID inválido |
| `POST /me/micromodulos/:id/unidades/:unidadeId/concluir` | Sem corpo; 200 mesma visão de progresso; 409 diagnóstico pendente ou tentativa de pular unidade; 404 módulo/unidade incompatível; conclusão repetida é idempotente |
| `GET /micromodulos/:id/atividade` | 200 `{ atividade: { enunciado, obrigatoria }, requisitos, liberada, resposta }`; 404 específico `Este micromódulo não possui atividade.` vira ausência; demais erros são preservados |
| `POST /micromodulos/:id/atividade/respostas` | `{ perguntaId, alternativaId }` → `feedbackGerado` (o texto da alternativa escolhida), `acertou`, `atividadeConcluida`, `dataResposta`, `atualizado`; 409 diagnóstico ou unidades pendentes |

A fonte do progresso são as unidades concluídas, não a posição do player. O
backend devolve a primeira unidade não concluída como `unidadeRetomada`. O player
ainda usa a contagem de unidades concluídas como índice: a integração completa
por ID, inclusive reordenações e lacunas, pertence à Sabrina.

### Ordem das consultas

1. Consultar diagnóstico. Falha não reconhecida encerra carregamento com erro.
2. Se pendente (inclusive sem questões), redirecionar para diagnóstico sem iniciar
   consultas de catálogo, progresso ou atividade.
3. Se concluído ou especificamente ausente, consultar catálogo para confirmar
   existência e visibilidade. A ausência de diagnóstico não autoriza conteúdo.
4. Com catálogo válido, consultar progresso e atividade em paralelo.
5. Após envio confirmado, navegar com `replace` ao estudo, que consulta novamente
   o estado persistido e carrega a primeira unidade para quem tem progresso zero.

O backend atual **permite ler** catálogo/unidades antes do diagnóstico; a conclusão
de unidade é bloqueada com 409. O GET de atividade retorna `liberada: false`, sem
falhar por diagnóstico pendente. A ordem antiga em `Promise.all` fazia qualquer
falha de conteúdo impedir a decisão de apresentar diagnóstico; a sequência nova
remove essa dependência e continua válida se o backend passar a bloquear esses GETs.

## Ambiente e comandos

Versões registradas no desenvolvimento: Node `v24.15.0`, npm `11.12.1`; Vite
`8.3.5` confirmado no build desta revisão. PostgreSQL 17 local na porta 5433 no
ambiente dos testes manuais. Nesta revisão não houve inicialização/parada de
serviços, migração, instalação de dependências ou escrita no banco.

Com dependências e ambiente local já configurados, manter terminais separados:

```powershell
# Terminal 1, a partir da raiz
cd backend
npm run dev

# Terminal 2, a partir da raiz
cd frontend
npm run dev

# Terminal 3, na raiz: consulta sem alterar registros
.\docs\scripts\preparar-cenario-diagnostico.ps1 -SomenteConsultar
```

Os comandos de inicialização/consulta acima são instruções para reprodução, não
ações desta revisão. O setup completo está no README. API:
`http://localhost:3000`, saúde `/health`; frontend: `http://localhost:5173`;
proxy `/api` em `frontend/vite.config.ts`.

Verificações efetivamente executadas nesta revisão final (a partir da raiz,
salvo indicação):

```powershell
node --import ./backend/node_modules/tsx/dist/loader.mjs --test frontend/tests/entradaEstudo.test.ts
pwsh -NoProfile -File docs/scripts/tests/preparar-cenario-diagnostico.test.ps1
git diff --check

# No diretório frontend
cd frontend
npm run lint
npm run build
```

Os testes de frontend usam o runner nativo `node:test` e o `tsx` já instalado no
backend para carregar TypeScript, sem nova dependência ou configuração global de
testes. O arquivo substitui `globalThis.fetch` e o restaura após cada caso; não
importa Prisma, `.env` ou o setup do Vitest. Portanto usar o carregador `tsx` do
backend não executa testes de backend. As chamadas HTTP são simuladas; não são
testes do navegador. O teste PowerShell substitui `Get-Credential`,
`Invoke-RestMethod` e `Invoke-WebRequest` por mocks em um processo separado; sua
simulação de criação não faz escritas reais.

**Não executados nesta revisão:** todos os testes de backend, inclusive
`backend/tests/diagnosticoEstudo.test.ts`; typecheck/build do backend; scripts de
preparação reais (Prisma ou API), seed, reset e migrations. O pedido restringe esta
etapa a verificações sem banco. A leitura de `backend/vitest.config.ts`,
`tests/setup.ts` e `tests/bancoDeTeste.ts` confirmou que os testes de integração
preparam/migram e limpam o banco de teste antes de cada caso; não foram disparados.
Os resultados anteriores de 22 testes de integração e typecheck são históricos,
não uma nova validação desta revisão. Qualquer repetição futura requer confirmar
o isolamento de `TEST_DATABASE_URL`; não executar o seed destrutivo.

## Dados fictícios e endereços

Atualização: para preparar/reutilizar por **endpoints existentes**, usar agora
`docs/scripts/preparar-cenario-diagnostico.ps1`; instruções e limitações em
`docs/scripts/preparar-cenario-diagnostico.md`. Solicita credenciais localmente,
verifica como participante e não altera regras nem acessa o banco diretamente.
Nesta revisão, o utilitário foi testado apenas com mocks. Mariana já executou o
script autenticado e a consulta, conforme saídas fornecidas na conversa em 04/11:
formação/módulo reutilizados, duas unidades, diagnóstico pendente com duas
questões e confirmação dos módulos sem diagnóstico e vazio. Nenhum novo preparo
autenticado foi feito pelo agente nesta revisão. O histórico de preparo por
Prisma abaixo descreve a rodada anterior, não uma nova execução.

`backend/prisma/seed.ts` foi inspecionado, **não executado**: chama
`limparCatalogo()` e contém URLs `exemplo.japiim` inadequadas à validação de mídia.

Historicamente, `backend/scripts/preparar-front-diagnostico-estudo.ts` foi
executado no banco local de desenvolvimento. Criou uma formação publicada e três
micromódulos publicados, sem apagar/atualizar registros existentes e sem criar
usuários. **Não reexecutar nesta passagem nem incluir no commit recomendado**:
cria outra formação e escreve diretamente por Prisma; reutilizar os IDs existentes.

Formação: `86ac0dca-739d-4265-b37a-20a2fe1fb034`.

| Variante | ID local | Endereço de estudo |
|---|---|---|
| Duas questões e diagnóstico | `3c144f12-6067-4aec-9040-98b396f2e657` | `http://localhost:5173/modulo/3c144f12-6067-4aec-9040-98b396f2e657` |
| Sem diagnóstico | `3e06917d-f3d4-48a6-adea-a2f9973530c8` | `http://localhost:5173/modulo/3e06917d-f3d4-48a6-adea-a2f9973530c8` |
| Diagnóstico sem questões | `4e11389c-a654-43a9-b949-d9dd34564acb` | `http://localhost:5173/modulo/4e11389c-a654-43a9-b949-d9dd34564acb` |

Acrescentar `/diagnostico` a cada endereço para testar o acesso direto. Os IDs são
os da preparação anterior, posteriormente confirmados na consulta da Mariana,
e deixam de valer se o banco local for recriado.
Para módulo inexistente, usar `http://localhost:5173/modulo/00000000-0000-4000-8000-000000000001`.
Cada módulo tem texto com quebras de linha e imagem: o logotipo existente em
`http://localhost:5173/src/assets/logo-page-1.png`, apenas como fixture de apresentação.
Essa URL exige o servidor Vite de desenvolvimento na porta 5173; não é mídia de produção.

Criar uma conta exclusivamente fictícia em `/cadastro` (ou usar participante de
teste existente). Exemplo de perfil: nome `Pessoa Teste Frontend`, e-mail
`pessoa.frontend@example.test`, categoria `OUTRO`, CPF sintético `99999999902`,
estado `PR`, município `Cidade fictícia`, contexto `Teste local`. Escolher senha
localmente; não registrá-la neste documento. Aceitar consentimento apenas para
esses dados de teste. O cadastro cria participante e identidade longitudinal;
uma conta com apenas `perfilAcesso: PARTICIPANTE` não basta (403 sem identidade).
Para repetir o diagnóstico já concluído, usar outra conta fictícia; não apagar
tentativas de participantes para permitir repetição.

As fixtures dos testes automatizados são criadas por teste no banco isolado e
limpas pelo setup. Elas não são contas persistentes para login manual. O teste
de integração usa uma URL de imagem somente para validar o contrato; não baixa
nem verifica visualmente essa mídia.

## Testes e evidências

Separação das evidências: **automatizado atual**, **manual confirmado pela Mariana
em 04/11/2026**, **histórico** e **pendente**. O agente não repetiu os testes de
navegador nesta revisão. Foi realizada busca de PNG/JPG/JPEG/WEBP/GIF/PDF no
repositório, incluindo arquivos ignorados e excluindo dependências, `.git` e
builds: somente quatro logotipos em `frontend/src/assets` foram encontrados.
Não há capturas de testes localizadas/versionadas. Prints mencionados pela
Mariana não são tratados aqui como arquivos salvos no repositório.

| Cenário | Esperado | Observado / evidência | Situação |
|---|---|---|---|
| Diagnóstico pendente ou questões vazias | Não consultar estudo | Somente GET de diagnóstico em ambos; `frontend/tests/entradaEstudo.test.ts` | Passou, automatizado atual com HTTP simulado |
| Diagnóstico concluído ou ausente específico | Confirmar catálogo e então progresso/atividade | Ordem e dados da primeira unidade conferidos | Passou, automatizado atual com HTTP simulado |
| 401/403/404/409/422/500 genéricos e offline | Erro, sem liberar estudo | 7 casos de falha conferidos | Passou, automatizado atual com HTTP simulado |
| 404 catálogo após ausência / 404 genérico de atividade | Não ocultar erro nem liberar estudo | Rejeições preservadas | Passou, automatizado atual com HTTP simulado |
| Total dos testes de frontend | Todos os cenários | Runner Node: **14/14**, código de saída 0 | Passou nesta revisão |
| Utilitário PowerShell | Reuso, ordem de publicação simulada, reexecução, erros, perfil e consulta sem escrita | **6 verificações**, código de saída 0; nenhuma chamada real ao banco/API | Passou nesta revisão |
| Lint / build frontend | Sem erros | Ambos com saída 0; Vite compilou 127 módulos | Passou nesta revisão e confirmado pela Mariana nesta versão |
| Diff | Sem erros de whitespace | `git diff --check`, saída 0 | Passou nesta revisão e confirmado pela Mariana nesta versão |
| Concluir diagnóstico e reentrar | Conclusão persistida | Mariana confirmou diagnóstico concluído e `jaRealizado=true` | Passou, manual confirmado em 04/11 |
| Texto, imagem e navegação básica | Estudo utilizável após diagnóstico | Mariana confirmou apresentação e navegação básica | Passou, manual confirmado em 04/11 |
| Módulo sem diagnóstico | Entrada direta no conteúdo | Mariana confirmou abertura direta | Passou, manual confirmado em 04/11 |
| Diagnóstico vazio | Mensagem própria, sem afirmar conclusão | Mariana confirmou mensagem específica | Passou, manual confirmado em 04/11 |
| Módulo inexistente | Exibir erro do contrato | Mariana confirmou “Micromódulo não encontrado” | Passou, manual confirmado em 04/11 |
| API interrompida durante envio | Erro sem apagar escolhas | Mariana confirmou falha e preservação das duas respostas | Passou, manual confirmado em 04/11 |
| Reiniciar API e reenviar | Reenvio válido e entrada no conteúdo | Mariana confirmou conclusão e abertura do conteúdo | Passou, manual confirmado em 04/11 |
| Seleção obrigatória e voltar entre questões | Impedir avanço incompleto e manter escolha | Proteções revisadas no código; não há confirmação específica desse teste no relato final | Pendente de confirmação manual |
| Bloqueio de duplicidade no frontend | Uma chamada ao clicar repetidamente durante envio | Trava implementada; **não comprovado pelos prints**; os testes de carregamento não exercitam esse evento | Pendente, Sabrina |
| UI após conflito 409 / outra aba / resposta perdida | Navegar somente após GET confirmar conclusão | Implementado e revisado; cenário específico não confirmado manualmente | Pendente, Sabrina |
| Avaliação final usando QuestionFlow | Sem regressão de seleção/envio/erro | Consumidor inspecionado; lint/build válidos | Navegador não executado nesta revisão |
| Responsividade, teclado, foco, demais mídias e retomada completa | Revisão final e jornada completa | Fora da etapa Mariana | Pendente, Sabrina |
| Backend: contrato, persistência e concorrência | Testar integração em banco isolado | Registro anterior: **22/22** em `diagnosticoEstudo.test.ts`, `unidades.test.ts`, `micromodulos.test.ts`; não repetido agora | Histórico; backend não executado por instrução |
| Typecheck/backend e preparo real de dados | Verificações distintas do frontend | Typecheck e fixture Prisma constam no histórico anterior; não repetidos agora | Histórico, não executado nesta revisão |

O teste histórico de dois POSTs simultâneos exercita a proteção **do backend**.
Ele não comprova que o botão do frontend emite apenas uma chamada. A conclusão
manual normal também não comprova duplicidade: Sabrina deve observar o Network
com requisição atrasada e cliques repetidos, registrando a quantidade de POSTs.

Também foi conferido whitespace nos nove arquivos não rastreados com
`git diff --no-index --check -- NUL <arquivo>`: nenhum erro. Nesse modo, código 1
indica diferença por ser arquivo novo, não falha do teste. Git emitiu somente
avisos de conversão futura LF/CRLF nos dois `.ps1`; os arquivos foram preservados.

## Pendências da Sabrina e dependências de backend

1. Fazer a revisão final do diagnóstico e repetir os cenários confirmados pela
   Mariana como validação independente. Usar os três endereços locais e acesso via painel
   e rota direta, envio e retorno ao texto inicial, reentrada com diagnóstico já
   realizado, diagnóstico ausente, vazio e módulo inexistente. Conferir Network
   para a ordem das consultas e registrar capturas sem credenciais.
2. No formulário, tentar avançar sem escolha; voltar e confirmar seleção; atrasar
   a resposta HTTP e clicar repetidamente; provocar falha/offline no POST, verificar
   todas as escolhas e reenviar. Testar duas abas e POST que persistiu mas perdeu
   a resposta: o reenvio com 409 só deve navegar após GET confirmar conclusão.
3. Repetir esses testes em `AssessmentPage`, que compartilha `QuestionFlow`.
4. Completar apresentação/carregamento/erro de imagem, slides e vídeo; a fixture
   local desta entrega cobre apenas a base de texto e imagem. Preservar as mídias
   existentes e obter URLs reais para validação final.
5. Integrar retomada pelo ID de `unidadeRetomada`, cenários de reordenação,
   progresso em outras abas, conclusão de conteúdo/atividade e saída/reentrada,
   em coordenação com [progresso](https://trello.com/c/jR0qk6Xp). A navegação do
   player e as regras de progresso existentes foram preservadas nesta etapa.
6. Concluir acessibilidade e responsividade: teclado, foco após troca de questão,
   mensagens de envio/erro, imagens e tamanhos de tela; registrar resultados reais.

Dependências encontradas por leitura do código (não são endpoints criados nesta entrega):

- Não há rota de autoria para configurar `Avaliacao`/associação de diagnóstico
  nas rotas atuais; seed/Prisma preparam esse registro. Dependência da frente de
  [diagnóstico/backend](https://trello.com/c/O2ndy61G). A fixture local supre os
  testes desta etapa sem modificar regras de negócio.
- Diagnóstico configurado sem questões não pode ser respondido; o GET retorna
  vazio e o backend bloqueia a conclusão de unidades. Reprodução: terceiro módulo
  da fixture. É necessário cadastrar questões ou corrigir a configuração pela
  frente responsável; frontend apresenta bloqueio, não desativa a regra.
- `carregarAvaliacao` não aplica o filtro editorial de publicação; diagnóstico e
  progresso podem responder para rascunho embora catálogo/unidades retornem 404.
  Reprodução técnica: participante consulta diagnóstico de rascunho com avaliação
  configurada. Comportamento identificado no código; não testado nesta execução.
  Alinhar a regra com backend. O frontend não usa isso para liberar catálogo.
- Erros de ausência são diferenciados por texto, sem código estável. Contrato a
  manter/alinhar com backend; erro desconhecido permanece visível.
- Os testes manuais confirmados pela Mariana não indicaram bloqueio nos cenários
  publicados existentes. Isso não encerra a validação final da jornada, das demais
  mídias ou da retomada, que permanece com Sabrina.

## Material aproveitável no Documento de Projeto

O conteúdo abaixo é uma proposta de insumo; conferir os títulos efetivos das
Seções 6.1, 6.2 e 6.3 no Documento de Projeto antes de incorporá-lo.

**6.1 — Implementação e organização:** O frontend React/TypeScript reaproveita
um componente de questões para diagnóstico e avaliação final. O carregamento
consulta o diagnóstico antes dos recursos de estudo. O contrato distingue
diagnóstico concluído, ausente, pendente sem questões e recurso inexistente. Os
componentes usam o cliente HTTP central e mantêm o padrão visual existente.

**6.2 — Integração e dados:** A API Express usa autenticação e identidade
longitudinal para registrar respostas sem depender de dados pessoais no fluxo
de avaliação. Diagnóstico e avaliação final compartilham questões do micromódulo;
o GET do participante omite gabarito. A tentativa e suas respostas são gravadas em
transação, com restrição única contra duplicidade. Conclusões de unidades são a
fonte do progresso. Foram preparados dados explicitamente fictícios para testar
a integração, separados das alegações sobre conteúdo didático e aprendizagem.

**6.3 — Verificação e limites:** Na revisão final passaram 14 testes de consultas
simuladas, seis verificações simuladas do utilitário, lint, build e diff. O
histórico anterior registra 22 testes de integração com PostgreSQL isolado, não
reexecutados nesta revisão. Em 04/11, Mariana confirmou diagnóstico concluído,
texto/imagem e navegação básica, entrada sem diagnóstico, mensagem de diagnóstico
vazio, erro de módulo inexistente e recuperação de envio após interromper/reiniciar
a API sem perda das respostas. São verificações funcionais, não evidências de
aprendizagem ou resultados científicos. Não foram localizadas capturas de teste
no repositório. A duplicidade no frontend não foi comprovada pelos prints;
acessibilidade, responsividade, demais mídias, retomada completa e validação final
da jornada permanecem para Sabrina.
