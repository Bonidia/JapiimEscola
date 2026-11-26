# Cenário local por endpoints existentes

Na raiz do projeto, com backend e Vite em execução:

```powershell
.\docs\scripts\preparar-cenario-diagnostico.ps1
```

Na janela de `Get-Credential`, preencher **nome de usuário com o e-mail da conta
PARTICIPANTE de teste** e a senha dessa conta. O script consulta o catálogo e
procura os dados `[Teste frontend]` já preparados. Não é preciso preencher IDs.
Para essa reutilização, não é necessário autenticar como autor.

Se não possuir conta de autoria, primeiro execute o modo de consulta:

```powershell
.\docs\scripts\preparar-cenario-diagnostico.ps1 -SomenteConsultar
```

Esse modo pede somente participante, mostra IDs de formações/módulos, associações,
estado do diagnóstico e tipos de unidades. Não cria registros nem pede autor,
mesmo se também for passada a opção de cenário adicional. Na preparação normal,
o script agora informa o motivo antes de solicitar a autenticação de autoria.

Se não houver um cenário adequado ou formação publicada associada, será solicitado
outro `Get-Credential`, agora de uma conta **AUTOR ou ADMINISTRADOR**. Essa conta
permite criar unidades, questões, publicar módulo, associar e publicar formação.
Contas e perfis não são criados nem elevados pelo script. Uma conta PARTICIPANTE
precisa ter cadastro de participante e identidade longitudinal; o backend responde
403 se ela não tiver essa identidade.

O script não lê `.env`, banco de dados ou arquivos de credenciais. Login e headers
ficam somente em memória e não são retornados na saída. Não executar sob captura
de depuração que inspecione variáveis HTTP. Os parâmetros aceitam apenas URLs
locais e redirecionamentos HTTP estão desabilitados. Não enviar senhas/tokens pelo
chat nem incluí-los em comandos, documentação ou capturas.

## O que é preparado ou reutilizado

- Prioridade: micromódulo publicado `[Teste frontend] com diagnóstico`, contendo
  questões disponíveis (ou diagnóstico já realizado para a conta), texto e a
  imagem local. A formação publicada precisa conter esse módulo.
- Caso não haja diagnóstico configurado reutilizável: cria/reutiliza uma **base
  aguardando diagnóstico**, com duas unidades e duas questões válidas. Essa base
  não é apresentada como diagnóstico funcional: o script registra o bloqueio.
- Os recursos novos nascem como rascunho. As unidades precedem a publicação do
  módulo; o módulo publicado precede a associação e a publicação da formação.
- Não modifica questões/unidades existentes, não despublica, não reordena e não
  exclui registros. Só publica recursos que acabou de criar. Acrescenta vínculos
  quando necessário para o módulo opcional, preservando os vínculos anteriores.
- Se houver erro no meio, os registros criados permanecem; IDs são apresentados
  logo após a criação. Não há rollback por exclusão. Não executar em paralelo.

Para verificar/preparar também o caso **sem diagnóstico**:

```powershell
.\docs\scripts\preparar-cenario-diagnostico.ps1 -PrepararSemDiagnostico
```

Esse caso é permitido: não ter avaliação DIAGNOSTICO configurada é diferente de
ter um diagnóstico configurado com zero questões. O script verifica a ausência
pela mensagem específica de 404; outros 404 são erros. Duas questões podem existir
no módulo sem que uma avaliação tenha sido configurada; são recursos distintos.

Para portas locais diferentes:

```powershell
.\docs\scripts\preparar-cenario-diagnostico.ps1 `
    -ApiBase 'http://localhost:3000/api/v1' `
    -FrontendBase 'http://localhost:5173'
```

A imagem de teste usa o logotipo já versionado:
`/src/assets/logo-page-1.png`. O script verifica sua resposta HTTP e Content-Type
antes de criar registros. Essa fixture é destinada ao Vite em desenvolvimento.

## Bloqueio do contrato atual

`backend/src/routes/diagnostico.routes.ts` expõe apenas GET (estado/questões) e POST
(respostas). Não existe endpoint para criar/configurar a avaliação DIAGNOSTICO.
O POST de micromódulo aceita título e duração, não avaliações. Criar questões não
configura diagnóstico, e publicar exige unidade, não diagnóstico.

Se nenhum diagnóstico reutilizável existir, entregar o ID da base ao responsável
pelo [backend de diagnóstico](https://trello.com/c/O2ndy61G). Este script não cria
endpoints, não envia campos ignorados pelo schema e não usa Prisma/SQL como desvio.

Fontes conferidas em 04/11/2026:

| Contrato | Fontes em `backend/src` |
|---|---|
| Login e perfil | `routes/auth.routes.ts`, `schemas/auth.schemas.ts`, `services/auth.service.ts` |
| Publicação/visibilidade de módulo | `routes/micromodulo.routes.ts`, `schemas/micromodulo.schemas.ts`, `services/micromodulo.service.ts`, `services/editorial.service.ts` |
| Associação/publicação de formação | `routes/formacao.routes.ts`, `schemas/formacao.schemas.ts`, `services/formacao.service.ts` |
| Texto/imagem e questões válidas | `routes/unidadeConteudo.routes.ts`, `schemas/unidadeConteudo.schemas.ts`, `routes/questao.routes.ts`, `schemas/questao.schemas.ts` |
| Diagnóstico ausente/concluído/pendente | `routes/diagnostico.routes.ts`, `schemas/diagnostico.schemas.ts`, `services/diagnostico.service.ts`, `services/avaliacoes.shared.ts` |

Outros cenários:

| Cenário | Como preparar conforme contrato |
|---|---|
| Diagnóstico já realizado | Responder normalmente pelo frontend, depois reentrar com a mesma conta; script só consulta e não consome tentativas |
| Primeira unidade com progresso zero | Usar outra conta fictícia cadastrada; script informa unidades concluídas, sem zerar progresso |
| Sem diagnóstico | Opção acima; conteúdo e publicação válidos, ausência específica confirmada por GET |
| Diagnóstico com questões vazias | Não fabricar: depende de avaliação previamente configurada pelo backend. Não criar estado inconsistente para o teste |
| Módulo não publicado | Rascunho é estado válido, mas não serve como formação acessível ao participante; não despublicar os recursos existentes para testá-lo |
| Módulo inexistente | Consultar UUID sem registro, sem excluir um módulo para provocar o erro |
| Slides/vídeo | Endpoints de unidades permitem esses tipos com URL http(s); obtenha mídia de teste real. Este script prepara somente texto/imagem |

## Verificação desta entrega

Executados: parser PowerShell sem erros; testes de orquestração em memória com
`pwsh -NoProfile -File docs/scripts/tests/preparar-cenario-diagnostico.test.ps1`;
GET real `/health` com `status: ok`; GET real da imagem local com HTTP 200.

Os testes simulados cobrem reutilização sem escrita/sem token na saída, criação
em ordem válida, reexecução sem duplicar, bloqueio de configuração de diagnóstico,
404 genérico, diagnóstico já realizado e perfil incompatível. Não fazem chamadas
reais à API nem limpam banco. O runner dos testes exige PowerShell 7; o script de
preparação é destinado a PowerShell 5.1 ou superior.

Correção após execução local: `Invoke-RestMethod` pode emitir um array JSON como
um único objeto no pipeline. Isso fazia o filtro receber a coleção inteira e
interpolar vários IDs em uma URL, resultando em 422. O cliente agora emite cada
item separadamente. O mock foi corrigido para reproduzir esse comportamento e
o teste de regressão usa três módulos, duas formações e duas unidades. O runner
atual tem seis verificações, incluindo consulta sem escrita, e passou na revisão
final. A falha original relatada ocorreu antes das escritas de preparo.

**Mariana confirmou a execução autenticada em 04/11/2026.** A saída fornecida
mostrou reutilização da formação/módulo e duas unidades com progresso zero naquele
momento; a consulta confirmou também ausência de diagnóstico no módulo adicional
e zero questões no diagnóstico vazio. Posteriormente, Mariana confirmou conclusão
do diagnóstico, texto/imagem e navegação, os estados ausente/vazio/inexistente e
recuperação de envio após reiniciar a API, preservando as duas respostas. Nenhum
novo preparo real foi executado pelo agente na revisão final; foram rodados apenas
os testes simulados do utilitário. Os IDs reutilizados/consultados foram:

| Recurso existente esperado | ID |
|---|---|
| Formação de teste | `86ac0dca-739d-4265-b37a-20a2fe1fb034` |
| Micromódulo com diagnóstico | `3c144f12-6067-4aec-9040-98b396f2e657` |
| Micromódulo sem diagnóstico | `3e06917d-f3d4-48a6-adea-a2f9973530c8` |

Após o login local, o script imprime os **IDs efetivamente encontrados/criados**,
o que reutilizou/criou, os endereços e o estado do diagnóstico/progresso verificado
pela conta participante. Se a conta já tiver respondido, isso será informado;
não há tentativa de apagar respostas para permitir repetição. A verificação de API
não substitui os testes visuais de diagnóstico → estudo no navegador.
