# API do backend — catálogo, autoria e administração

Referência das rotas de catálogo (formações, micromódulos, unidades de conteúdo e banco de questões), do fluxo editorial, da administração de contas e da exportação de dados de pesquisa. As rotas da jornada do participante (diagnóstico, avaliação final, atividade, progresso e certificados) não estão descritas aqui.

As referências aos requisitos funcionais identificam as funcionalidades associadas a cada conjunto de rotas. O histórico de implementação e integração está disponível nos Pull Requests do repositório.

## Convenções

- **Base:** `http://localhost:3000/api/v1` (porta definida por `PORT`).
- **Autenticação:** todas as rotas deste documento exigem o cabeçalho `Authorization: Bearer <token>`. O token vem de `POST /auth/login` ou `POST /auth/register`.
- **Corpo:** JSON (`Content-Type: application/json`). Os identificadores são UUID.
- **Perfis:** `PARTICIPANTE`, `AUTOR` e `ADMINISTRADOR`. Cada rota indica quem pode usá-la.

### Acesso do navegador e limites

- **CORS:** só as origens listadas podem chamar a API pelo navegador. Por padrão vale a do front (`APP_URL`); `CORS_ORIGINS` aceita uma lista separada por vírgula, para o front servido em mais de um domínio. Chamadas sem `Origin` (servidor a servidor, `curl`) não passam por essa verificação.
- **Cabeçalhos de segurança:** o `helmet` responde com `X-Content-Type-Options`, `X-Frame-Options`, HSTS e afins, e remove o `X-Powered-By`.
- **Limite por IP (429):** `POST /auth/register`, `/auth/login`, `/auth/forgot-password` e `/auth/reset-password` aceitam no máximo `RATE_LIMIT_AUTH_MAX` tentativas (padrão 10) por `RATE_LIMIT_AUTH_WINDOW_MS` (padrão 15 min). `POST /auth/logout` não entra no limite. Excedido, a resposta é `429` com `{ "message": "Muitas tentativas. Tente novamente em alguns minutos." }`.
- **Atrás de proxy:** em produção, com a API atrás de um proxy HTTPS, defina `TRUST_PROXY=true` para o limite contar o IP real do cliente, e não o do proxy.

### Erros

Todos os erros têm o mesmo formato:

```json
{ "message": "Dados inválidos.", "details": [{ "campo": "titulo", "mensagem": "..." }] }
```

`details` só aparece nos erros de validação.

| Status | Quando |
|---|---|
| 400 | Requisição incoerente com o estado atual (ex.: lista de reordenação incompleta, mesmo estado editorial) |
| 401 | Token ausente, inválido ou expirado (inclusive após troca de senha ou bloqueio da conta) |
| 403 | Perfil sem permissão, autor que não é autor do micromódulo, conta bloqueada ou participante sem o diagnóstico do micromódulo |
| 404 | Recurso inexistente — ou, para o participante, conteúdo não publicado |
| 409 | Conflito com regras de negócio (posição ocupada, e-mail em uso, item em uso etc.) |
| 429 | Limite de tentativas por IP nas rotas de autenticação |
| 422 | Corpo, parâmetro ou query inválidos |

### Estados editoriais (RF22)

Formações e micromódulos têm `status`: `RASCUNHO`, `EM_REVISAO` ou `PUBLICADO`. Itens novos começam como `RASCUNHO`. **O participante só enxerga itens publicados**; para ele, os demais respondem 404, inclusive nas rotas da jornada (diagnóstico, avaliação final, atividade e progresso do micromódulo). Certificados já emitidos continuam disponíveis e válidos se o micromódulo sair de publicação. Autores e administradores veem tudo.

---

## Formações

| Método e rota | Perfis | Descrição |
|---|---|---|
| `GET /formacoes` | todos | Lista as formações por título, com `totalMicromodulos` |
| `GET /formacoes/:id` | todos | Formação com os micromódulos na ordem recomendada |
| `POST /formacoes` | AUTOR, ADMIN | Cria a formação → 201 |
| `PATCH /formacoes/:id` | AUTOR, ADMIN | Atualiza título e/ou descrição |
| `DELETE /formacoes/:id` | AUTOR, ADMIN | Exclui a formação → 204. Os micromódulos continuam existindo |
| `PATCH /formacoes/:id/status` | AUTOR, ADMIN | Muda o estado editorial **(RF22)** |
| `POST /formacoes/:id/micromodulos` | AUTOR, ADMIN | Associa um micromódulo → 201 |
| `PUT /formacoes/:id/micromodulos/ordem` | AUTOR, ADMIN | Define a ordem recomendada |
| `DELETE /formacoes/:id/micromodulos/:micromoduloId` | AUTOR, ADMIN | Desassocia o micromódulo e reorganiza as posições |

**Criar / atualizar**

```json
{ "titulo": "Introdução à IA para Educadores", "descricao": "Texto opcional" }
```

`titulo`: 1 a 150 caracteres. No `PATCH`, todos os campos são opcionais, mas é preciso enviar ao menos um.

**Resposta de `GET /formacoes/:id`**

```json
{
  "id": "…",
  "titulo": "Introdução à IA para Educadores",
  "descricao": "…",
  "status": "PUBLICADO",
  "micromodulos": [
    { "ordem": 1, "id": "…", "titulo": "Primeiros passos com IA generativa", "duracaoEstimadaMinutos": 12, "status": "PUBLICADO" }
  ]
}
```

**Associar micromódulo** — `{ "micromoduloId": "…", "ordem": 2 }`. Sem `ordem`, entra no fim.
- 404: formação ou micromódulo inexistente.
- 409: já associado, posição ocupada ou micromódulo não publicado **(RF22)**.

**Reordenar** — `{ "micromoduloIds": ["…", "…"] }`: lista completa dos micromódulos da formação, na nova ordem. 400 se faltar ou sobrar algum.

**Mudar estado (RF22)** — `{ "status": "PUBLICADO" }`.
- 400: a formação já está nesse estado.
- 409: publicar sem nenhum micromódulo associado.

---

## Micromódulos

| Método e rota | Perfis | Descrição |
|---|---|---|
| `GET /micromodulos` | todos | Lista por título, com `totalUnidades`, `totalFormacoes` e, para autor/admin, `autores` **(TL16)** |
| `GET /micromodulos/:id` | todos | Micromódulo com unidades, formações e (para autor/admin) autores |
| `POST /micromodulos` | AUTOR, ADMIN | Cria o micromódulo → 201. Quem cria vira autor **(RF22)** |
| `PATCH /micromodulos/:id` | autores do micromódulo, ADMIN | Atualiza título e/ou duração |
| `DELETE /micromodulos/:id` | autores do micromódulo, ADMIN | Exclui → 204 |
| `PATCH /micromodulos/:id/status` | autores do micromódulo, ADMIN | Muda o estado editorial **(RF22)** |
| `GET /micromodulos/:id/historico` | AUTOR, ADMIN | Histórico editorial **(RF22)** |
| `GET /micromodulos/:id/autores` | AUTOR, ADMIN | Lista os autores **(RF22)** |
| `POST /micromodulos/:id/autores` | ADMIN | Adiciona um autor → 201 **(RF22)** |
| `DELETE /micromodulos/:id/autores/:usuarioId` | ADMIN | Remove um autor **(RF22)** |

"Autores do micromódulo": um usuário `AUTOR` só altera os micromódulos dos quais é autor (403 nos demais). O administrador altera qualquer um.

**Criar / atualizar**

```json
{ "titulo": "Escrevendo bons prompts", "duracaoEstimadaMinutos": 10 }
```

`titulo`: 1 a 150 caracteres. `duracaoEstimadaMinutos`: inteiro positivo ou `null`.

**Resposta de `GET /micromodulos/:id`**

```json
{
  "id": "…",
  "titulo": "Escrevendo bons prompts",
  "duracaoEstimadaMinutos": 10,
  "status": "PUBLICADO",
  "conteudoLiberado": true,
  "unidadesConteudo": [
    { "id": "…", "ordem": 1, "tipoConteudo": "TEXTO", "conteudoTexto": "…", "urlMidia": null }
  ],
  "formacoes": [{ "id": "…", "titulo": "…", "status": "PUBLICADO", "ordem": 2 }],
  "autores": [{ "id": "…", "nomeCompleto": "Maria Souza" }]
}
```

`autores` não aparece para o participante, e `formacoes` mostra a ele só as publicadas.

**Conteúdo antes do diagnóstico (RF03):** se o micromódulo tem diagnóstico e o participante ainda não o concluiu, a resposta traz `conteudoLiberado: false` e as unidades só com `id`, `ordem` e `tipoConteudo`, com `conteudoTexto` e `urlMidia` nulos. Depois do diagnóstico, ou em micromódulo sem diagnóstico, `conteudoLiberado` é `true`. Para autores e administradores é sempre `true`.

**Excluir** — 409 se o micromódulo estiver associado a alguma formação ou já tiver progresso, tentativas, respostas de atividade ou certificados de participantes.

**Mudar estado (RF22)** — `{ "status": "EM_REVISAO" }`. Qualquer transição entre os três estados é permitida.
- 400: o micromódulo já está nesse estado.
- 409: publicar sem nenhuma unidade de conteúdo, sem nenhuma questão ou sem duração estimada, que é a carga horária do certificado **(RF19)**.
- 409: remover a duração estimada (`null`) de um micromódulo publicado.
- 409: tirar de publicação um micromódulo associado a formações.

**Histórico (RF22)** — do mais recente para o mais antigo:

```json
[
  {
    "id": "…",
    "acao": "MUDANCA_ESTADO",
    "estadoAnterior": "EM_REVISAO",
    "estadoNovo": "PUBLICADO",
    "detalhe": null,
    "registradoEm": "2026-10-21T23:05:12.000Z",
    "usuario": { "id": "…", "nomeCompleto": "Maria Souza" }
  }
]
```

`acao`: `CRIACAO`, `EDICAO` (micromódulo, unidades ou questões), `MUDANCA_ESTADO` ou `AUTORIA`. `usuario` é `null` se a conta tiver sido excluída.

**Autores (RF22)**
- `POST` com `{ "usuarioId": "…" }`. Responde com a lista atualizada de autores.
- 400: o usuário é participante.
- 404: usuário inexistente.
- 409: o usuário já é autor.

---

## Unidades de conteúdo

Rotas em `/micromodulos/:micromoduloId/unidades`.

| Método e rota | Perfis | Descrição |
|---|---|---|
| `GET /` | todos | Unidades na ordem de apresentação |
| `GET /:unidadeId` | todos | Uma unidade |
| `POST /` | autores do micromódulo, ADMIN | Cria → 201 |
| `PATCH /:unidadeId` | autores do micromódulo, ADMIN | Atualiza o conteúdo |
| `PUT /ordem` | autores do micromódulo, ADMIN | Define a sequência |
| `DELETE /:unidadeId` | autores do micromódulo, ADMIN | Remove → 204 e reorganiza as posições |

Para o participante, as unidades de um micromódulo não publicado respondem 404 **(RF22)**. Se o micromódulo tem diagnóstico e o participante ainda não o concluiu, `GET /` e `GET /:unidadeId` respondem 403 **(RF03)**.

**Criar**

```json
{ "tipoConteudo": "VIDEO", "urlMidia": "https://…", "conteudoTexto": "Legenda opcional", "ordem": 3 }
```

- `tipoConteudo`: `TEXTO`, `IMAGEM`, `SLIDE` ou `VIDEO`.
- `TEXTO` exige `conteudoTexto`. Os demais tipos exigem `urlMidia`: http(s), até 255 caracteres. Nesses tipos, o texto é opcional e funciona como legenda.
- Sem `ordem`, a unidade entra no fim. 409 se a posição estiver ocupada.

**Atualizar** — `tipoConteudo`, `conteudoTexto` e `urlMidia`, todos opcionais. A regra por tipo vale sobre o resultado final (422 se ficar incompleto). A posição só muda por `PUT /ordem`.

**Reordenar** — `{ "unidadeIds": ["…", "…"] }`, com todas as unidades do micromódulo. 400 se faltar ou sobrar alguma.

---

## Banco de questões

Rotas em `/micromodulos/:micromoduloId/questoes`. **Somente AUTOR e ADMIN**, inclusive a consulta, porque a resposta traz o gabarito. As alterações exigem ser autor do micromódulo ou administrador **(RF22)**.

| Método e rota | Descrição |
|---|---|
| `GET /` | Lista as questões com alternativas e gabarito |
| `GET /:questaoId` | Uma questão |
| `POST /` | Cria → 201 |
| `PUT /:questaoId` | Substitui enunciado e alternativas |
| `DELETE /:questaoId` | Exclui → 204 |

**Criar / substituir**

```json
{
  "enunciado": "O que é um prompt?",
  "unidadeConteudoId": "…",
  "alternativas": [
    { "texto": "A instrução dada ao modelo", "isCorreta": true },
    { "texto": "Um tipo de vírus", "isCorreta": false }
  ]
}
```

- De 2 a 6 alternativas, sem textos repetidos, e **exatamente uma** correta.
- `unidadeConteudoId` (opcional) liga a questão à unidade de conteúdo que ela avalia, base dos acertos por conteúdo **(RF18)**. A unidade precisa ser do mesmo micromódulo (400). Se a unidade for excluída, a questão fica sem unidade.
- A resposta inclui `possuiRespostas`. Questões já respondidas por participantes não podem ser alteradas nem excluídas (409), porque as respostas são dados de pesquisa.
- O diagnóstico e a avaliação final do micromódulo são criados com a primeira questão e usam o mesmo banco. Sem questões em um rascunho, eles deixam de existir. Um micromódulo publicado precisa manter ao menos uma questão (409).

---

## Atividade de aprendizagem

Rotas em `/micromodulos/:micromoduloId/atividade`. Cada micromódulo tem zero ou uma atividade e, quando existe, ela é obrigatória para a conclusão.

| Método e rota | Perfis | Descrição |
|---|---|---|
| `GET /` | todos | Para o participante, a atividade da jornada. Para autor e administrador, os dados de edição |
| `PUT /` | autores do micromódulo, ADMIN | Cria (201) ou altera (200) a atividade |
| `DELETE /` | autores do micromódulo, ADMIN | Exclui → 204 |
| `POST /respostas` | PARTICIPANTE | Registra a escolha e devolve o feedback daquela alternativa |

A atividade é de **escolha única, com gabarito e um texto de retorno por alternativa** (RF15). O `enunciado` descreve a situação e a atividade pode ter **mais de uma pergunta** — a do piloto tem duas.

Ela é formativa, não uma quarta avaliação: o acerto volta na resposta, mas **concluir o micromódulo exige responder todas as perguntas, não acertá-las**, e não há limite de tentativas — o participante pode trocar cada escolha.

**Criar / alterar**

```json
{
  "enunciado": "Uma professora do 5º ano quer revisar frações. O primeiro pedido foi: …",
  "mensagemConclusao": "Atividade prática realizada. Você aplicou dois princípios …",
  "perguntas": [
    {
      "enunciado": "Qual pedido comunica melhor a necessidade?",
      "alternativas": [
        { "texto": "Crie uma atividade bem feita sobre frações.", "isCorreta": false, "feedback": "Expressões amplas …" },
        { "texto": "Crie quatro questões para o 5º ano, sem calculadora.", "isCorreta": true, "feedback": "Informa tarefa, público …" }
      ]
    }
  ]
}
```

- `enunciado`: 1 a 5000 caracteres. `mensagemConclusao`: opcional, até 2000.
- `perguntas`: de 1 a 10, cada uma com `enunciado` (até 2000) e `alternativas`: de 2 a 6, exatamente uma com `isCorreta: true`, sem textos repetidos, cada uma com `feedback` de 1 a 2000 caracteres — mesmas regras do banco de questões. A `ordem` é atribuída pela posição no array.
- Alterar **substitui as perguntas por inteiro**; como só atividade sem respostas pode ser alterada, nada de participante se perde.
- A visão de edição traz `id`, `micromoduloId`, `enunciado`, `mensagemConclusao`, `obrigatoria`, `perguntas` (com `isCorreta` e `feedback`) e `possuiRespostas`.
- O participante recebe `atividade.perguntas[].alternativas` apenas com `id` e `texto`: **o gabarito e os feedbacks não saem antes da escolha**. Cada pergunta traz `resposta` com `alternativaId`, `feedbackGerado`, `dataResposta` e `acertou`, ou `null`. `atividade.mensagemConclusao` e `concluida` só vêm preenchidos depois de todas as perguntas respondidas.

**Responder** — `{ "perguntaId": "<uuid>", "alternativaId": "<uuid>" }`. A resposta traz `feedbackGerado` (o texto daquela alternativa), `acertou`, `dataResposta`, `atualizado`, `atividadeConcluida` e `mensagemConclusao`.

- 400: a pergunta não pertence a esta atividade, ou a alternativa não pertence a esta pergunta.
- 404: o micromódulo não tem atividade (`GET` e `DELETE`).
- 409: alterar ou excluir uma atividade já respondida, ou criar uma atividade em micromódulo com participantes em andamento. Publicar um micromódulo cuja atividade está sem perguntas também responde 409.


---

## Administração de contas

Rotas em `/admin/usuarios`. **Somente ADMIN.**

| Método e rota | Descrição |
|---|---|
| `GET /` | Lista paginada de contas |
| `GET /:id` | Uma conta |
| `PATCH /:id/perfil` | Altera o perfil de acesso |
| `PATCH /:id/situacao` | Bloqueia ou desbloqueia a conta **(RF17)** |
| `POST /convites` | Convida um autor ou administrador → 201 **(RF17)** |

**Listar** — query: `perfil`, `busca` (nome ou e-mail), `ativo=true|false` **(RF17)**, `pagina` (padrão 1) e `porPagina` (1 a 100, padrão 20).

```json
{
  "itens": [
    { "id": "…", "nomeCompleto": "…", "email": "…", "perfilAcesso": "AUTOR", "ativo": true, "categoriaParticipante": null }
  ],
  "total": 1,
  "pagina": 1,
  "porPagina": 20
}
```

Dados sensíveis (hash de senha, CPF, telefone) nunca são devolvidos.

**Alterar perfil** — `{ "perfilAcesso": "AUTOR" }`. 409 nestes casos:
- o administrador tenta alterar o próprio perfil;
- a mudança deixaria o sistema sem administrador ativo;
- o perfil escolhido é `PARTICIPANTE` e a conta não tem dados de participante.

**Bloquear / desbloquear (RF17)** — `{ "ativo": false }` ou `{ "ativo": true }`.
- O bloqueio encerra as sessões abertas e invalida um link de recuperação de senha pendente.
- A conta bloqueada recebe 403 no login (com a senha certa) e em qualquer rota autenticada.
- 409: bloquear a própria conta ou o último administrador ativo.

**Convidar (RF17)**

```json
{ "nomeCompleto": "Maria Souza", "email": "maria@exemplo.com", "perfilAcesso": "AUTOR" }
```

- `perfilAcesso`: `AUTOR` ou `ADMINISTRADOR`. Participantes se cadastram sozinhos.
- A pessoa recebe por e-mail um link para `/redefinir-senha?token=…`, válido por 7 dias e de uso único. Lá, ela cria a senha usando `POST /auth/reset-password`.
- Resposta: `{ "usuario": { … }, "emailEnviado": true }`. Em desenvolvimento sem SMTP configurado, a resposta também traz o `token`.
- 409: e-mail já cadastrado.

---

## Certificados (administração)

Rota em `/admin/certificados`. **Somente ADMIN (RF19).**

| Método e rota | Descrição |
|---|---|
| `GET /` | Lista paginada dos certificados emitidos, do mais recente ao mais antigo |

**Listar** — query: `micromoduloId`, `tipo` (`APROVACAO` ou `PARTICIPACAO`), `busca` (nome do participante ou código de validação), `pagina` (padrão 1) e `porPagina` (1 a 100, padrão 20).

```json
{
  "itens": [
    {
      "codigoValidacao": "JAP-…",
      "tipo": "APROVACAO",
      "dataEmissao": "…",
      "micromodulo": { "id": "…", "titulo": "…", "cargaHorariaMinutos": 15 },
      "participante": { "id": "…", "nomeCompleto": "…", "email": "…" }
    }
  ],
  "total": 1,
  "pagina": 1,
  "porPagina": 20
}
```

O CPF não aparece na listagem. Ele está só no certificado do próprio participante (`GET /micromodulos/:id/certificado`), junto com o nome, a carga horária (duração estimada do micromódulo, em minutos) e a data de emissão, que é a data de conclusão apresentada (seção 5.2). A validação pública (`GET /certificados/validar/:codigo`) mostra nome, micromódulo, carga horária, tipo e data, sem o CPF. O selo institucional é fixo e faz parte do modelo visual do certificado.

---

## Exportação de dados de pesquisa

`GET /admin/exportacoes/:conjunto` — **somente ADMIN**. Devolve um arquivo para download.

| `:conjunto` | Uma linha por… |
|---|---|
| `respostas` | questão respondida em cada tentativa concluída (acertou ou não) |
| `tentativas` | tentativa concluída de diagnóstico ou avaliação final (nota, acertos, início, conclusão, pausas e tempo em segundos, sem contar as pausas) |
| `atividades` | participante e pergunta da atividade prática respondida (alternativa escolhida e se acertou) |
| `resultados` | participante e micromódulo (progresso, notas do diagnóstico e da avaliação final, certificado) |

Query:

| Parâmetro | Descrição |
|---|---|
| `formato` | `csv` (padrão) ou `json` |
| `micromoduloId` | Restringe a um micromódulo |
| `de`, `ate` | Período `AAAA-MM-DD`, em dias do horário de Brasília, pela data da tentativa — ou da resposta, em `atividades`. Não se aplica a `resultados` |

- O participante aparece só pelo **pseudônimo**, junto com dados de perfil não identificáveis (categoria, estado, município, rede, nível e tempo de experiência, perfil da comunidade). Nome, e-mail, CPF, telefone, instituição e textos livres nunca são exportados.
- As datas saem em ISO 8601 no fuso de Brasília (`-03:00`).
- Em `respostas`, `unidade_conteudo_id` e `unidade_ordem` indicam a unidade de conteúdo avaliada pela questão, para calcular acertos por conteúdo **(RF18)**. Ficam vazias quando a questão não está ligada a uma unidade.
- O CSV usa UTF-8 com BOM, para abrir corretamente no Excel.
- A resposta usa `Cache-Control: no-store`.
- Cada exportação fica registrada na auditoria (ver abaixo).

---

## Painel e auditoria do administrador

Rotas `GET /admin/painel` e `GET /admin/auditoria`. **Somente ADMIN.**

**Painel (TL15)** — só contagens operacionais, sem dados individuais nem de desempenho:

```json
{
  "formacoes": { "total": 2, "porEstado": { "RASCUNHO": 1, "EM_REVISAO": 0, "PUBLICADO": 1 } },
  "micromodulos": { "total": 2, "porEstado": { "RASCUNHO": 0, "EM_REVISAO": 1, "PUBLICADO": 1 } },
  "participantes": { "total": 3, "ativos": 2, "porCategoria": { "EDUCADOR": 2, "ESTUDANTE": 1, "OUTRO": 0 } },
  "certificados": { "total": 1, "porTipo": { "APROVACAO": 1, "PARTICIPACAO": 0 } }
}
```

**Auditoria (seção 2.3)** — acessos sensíveis registrados, do mais recente ao mais antigo:

| `acao` | Quando | `detalhe` |
|---|---|---|
| `EXPORTACAO_DADOS` | Exportação de dados de pesquisa | Conjunto, filtros e número de linhas (JSON) |
| `ALTERACAO_PERFIL` | Mudança de perfil de uma conta | `AUTOR -> ADMINISTRADOR` |
| `ALTERACAO_SITUACAO` | Bloqueio ou desbloqueio | `bloqueio` ou `desbloqueio` |
| `CONVITE_USUARIO` | Convite de autor ou administrador | Perfil convidado |

Query: `acao`, `usuarioId` (registros em que a conta agiu ou foi alvo), `pagina` (padrão 1) e `porPagina` (1 a 100, padrão 20).

```json
{
  "itens": [
    {
      "id": "…",
      "acao": "ALTERACAO_SITUACAO",
      "detalhe": "bloqueio",
      "registradoEm": "…",
      "usuario": { "id": "…", "nomeCompleto": "…" },
      "usuarioAlvo": { "id": "…", "nomeCompleto": "…" }
    }
  ],
  "total": 1,
  "pagina": 1,
  "porPagina": 20
}
```

- Operações recusadas ou sem efeito (por exemplo, repetir o perfil atual) não geram registro.
- O registro permanece se as contas envolvidas forem excluídas; `usuario` ou `usuarioAlvo` ficam `null`.
