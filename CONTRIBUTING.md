# Contribuindo com o Japiim Educadores

Este documento apresenta as convenções utilizadas pela equipe para colaboração no repositório.

## Fluxo de desenvolvimento

Alterações não devem ser realizadas diretamente na branch `main`.

Para iniciar uma nova tarefa:

1. Atualize a branch `main`.
2. Crie uma branch específica para a tarefa.
3. Realize as alterações necessárias.
4. Revise as alterações localmente.
5. Faça commits pequenos e descritivos.
6. Envie a branch para o GitHub.
7. Abra um Pull Request.
8. Solicite revisão de outro integrante.
9. Realize o merge após a aprovação.

## Atualizando a main

Antes de iniciar uma nova tarefa:

```bash
git switch main
git pull --ff-only
```

## Criando uma branch

Crie uma nova branch a partir da `main` atualizada:

```bash
git switch -c <tipo>/<descricao>
```

Exemplo:

```bash
git switch -c feat/cadastro-usuario
```

## Convenção de branches

Utilizamos os seguintes prefixos:

- `feat/` — nova funcionalidade;
- `fix/` — correção de defeito;
- `docs/` — documentação;
- `test/` — testes;
- `refactor/` — refatoração;
- `chore/` — configuração, infraestrutura ou manutenção.

Exemplos:

```text
feat/cadastro-usuario
feat/progresso-micromodulo
fix/calculo-progresso
docs/atualizar-readme
test/avaliacao-final
refactor/servico-autenticacao
chore/configurar-docker
```

Cada branch deve tratar de uma tarefa ou alteração bem definida.

## Convenção de commits

O projeto utiliza uma convenção baseada em Conventional Commits.

Formato:

```text
tipo: descrição da alteração
```

Exemplos:

```text
feat: implementa cadastro de usuário
fix: corrige cálculo de progresso
docs: atualiza README
test: adiciona testes da avaliação final
refactor: reorganiza serviço de autenticação
chore: configura ambiente de desenvolvimento
```

Antes de realizar um commit, verifique as alterações:

```bash
git status
git diff
```

Depois de adicionar os arquivos ao staging, revise novamente:

```bash
git diff --staged
```

## Pull Requests

As alterações devem ser integradas à `main` por meio de Pull Requests.

Cada Pull Request deve:

- possuir um título descritivo;
- explicar o que foi alterado;
- informar o card do Trello relacionado;
- conter somente alterações relacionadas ao objetivo da branch;
- ser revisado por outro integrante da equipe;
- não conter credenciais, tokens, senhas ou outros dados sensíveis;
- atualizar a documentação quando necessário.

## Revisão

Sempre que possível, o Pull Request deve ser revisado por outro integrante da equipe antes do merge.

Comentários e solicitações de alteração devem ser resolvidos antes da integração à `main`.

## Após o merge

Depois que um Pull Request for integrado:

```bash
git switch main
git pull --ff-only
git branch -d nome-da-branch
git fetch --prune
```

A branch utilizada para a tarefa não deve continuar sendo reutilizada em novas atividades.

Uma nova tarefa deve gerar uma nova branch.