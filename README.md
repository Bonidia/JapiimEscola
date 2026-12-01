# Japiim Educadores

Plataforma web educacional da disciplina de **Oficina de Integração 1** da Universidade Tecnológica Federal do Paraná (UTFPR) - Campus Cornélio Procópio. O projeto apoia a formação de educadores no uso consciente, crítico e prático da Inteligência Artificial.

O nome do repositório no GitHub é `JapiimEscola`.

## MVP

O MVP foi implementado e validado localmente. Ele oferece:

- cadastro, autenticação, recuperação de senha e orientação de primeiro acesso;
- catálogo de formações publicadas, diagnóstico inicial, unidades de conteúdo, progresso e retomada;
- atividades de aprendizagem com feedback por alternativa e avaliação final com registro de tentativas;
- certificados de participação ou aprovação, impressão e validação pública por código ou QR Code;
- administração de micromódulos, formações, autoria, publicação e usuários;
- exportação de dados de pesquisa pseudonimizados em CSV e JSON para administradores.

O CPF aparece no certificado autenticado. A validação pública apresenta os dados essenciais do registro e exclui CPF, e-mail e identificadores internos. Para gravações, testes e exemplos de exportação, utilize um banco dedicado com dados fictícios. Os filtros de exportação abrangem micromódulo e, para alguns conjuntos, período.

### Formação piloto

O seed disponibiliza a formação **Primeiros passos com prompts na prática docente: clareza, contexto e revisão crítica**, que contém um micromódulo de 15 minutos, quatro unidades, diagnóstico, atividade obrigatória e avaliação final. Os três PNGs das unidades de imagem estão em `frontend/public/midia/piloto/` e são servidos pelo frontend.

## Validação do MVP

A versão funcional de referência da entrega acadêmica foi validada em ambiente local em 1º de dezembro de 2026.

| Indicador                                                 | Resultado     |
| --------------------------------------------------------- | ------------- |
| Testes automatizados de front-end                         | 40 aprovados  |
| Testes automatizados de back-end                          | 157 aprovados |
| Integração contínua                                       | Aprovada      |
| Migrations versionadas                                    | 10            |
| Participantes simultâneos no cenário de carga documentado | 50            |

Consulte os principais materiais técnicos:

- [Relatório de validação final](docs/validacao-final.md)
- [Documentação da API](docs/api.md)
- [Relatório de teste de carga](docs/teste-carga.md)
- [Integração contínua](https://github.com/Bonidia/JapiimEscola/actions)

## Tecnologias

| Área | Versões de referência |
| --- | --- |
| Ambiente local | Node.js **24.14.0** (`.nvmrc`), npm e Docker Compose |
| Frontend | React 19.3.0, React Router 8.4.0, TypeScript 6.0.3, Vite 8.3.5 e Tailwind CSS 4.3.3 |
| Backend | Express 5.2.1, TypeScript 7.0.2, Prisma ORM 7.10.0 e Vitest 4.1.12 |
| PostgreSQL local | Imagem `postgres:17-alpine` do Compose |

Os números do frontend e do backend acima são as versões resolvidas nos respectivos `package-lock.json`. O frontend acessa a API Express. O backend aplica as regras de negócio e usa Prisma para persistência no PostgreSQL.

## Estrutura do repositório

```text
JapiimEscola/
├── frontend/          # Interface React, testes e mídias servidas pelo Vite
├── backend/           # API Express, testes, schema Prisma, migrations e seed
├── docs/              # Contratos da API, roteiros e documentação técnica
├── scripts/           # Preparação do ambiente no Windows
├── .github/           # CI e template de Pull Request
├── .env.example       # Modelo de configuração local
├── .nvmrc             # Versão de Node.js
├── compose.yaml       # PostgreSQL com volume persistente
├── CONTRIBUTING.md
└── README.md
```

## Fluxo de desenvolvimento

A branch `main` deve representar a versão estável e integrada do projeto.

Alterações não devem ser desenvolvidas diretamente na `main`.

O fluxo adotado pela equipe é:

```text
main
  │
  └── branch de trabalho
          │
          ├── alterações
          ├── commits
          └── push
                │
                ↓
          Pull Request
                │
                ↓
              revisão
                │
                ↓
              merge
                │
                ↓
               main
```

Antes de iniciar uma nova tarefa, a branch `main` local deve ser atualizada:

```bash
git switch main
git pull --ff-only
```

Em seguida, deve ser criada uma nova branch específica para a tarefa.

Exemplo:

```bash
git switch -c feat/cadastro-usuario
```

Mais informações sobre o fluxo de contribuição estão disponíveis em [`CONTRIBUTING.md`](CONTRIBUTING.md).

---

## Convenção de branches

As branches devem possuir nomes curtos e descritivos.

São utilizados os seguintes prefixos:

| Prefixo | Uso |
|---|---|
| `feat/` | Nova funcionalidade |
| `fix/` | Correção de defeito |
| `docs/` | Alteração de documentação |
| `test/` | Criação ou alteração de testes |
| `refactor/` | Refatoração de código |
| `chore/` | Configuração, infraestrutura ou manutenção |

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

---

## Convenção de commits

O projeto utiliza uma convenção baseada em **Conventional Commits**.

Formato:

```text
tipo: descrição da alteração
```

Exemplos:

```text
feat: implementa cadastro de usuário
fix: corrige cálculo de progresso
docs: atualiza instruções do projeto
test: adiciona testes da avaliação final
refactor: reorganiza serviço de autenticação
chore: configura ambiente de desenvolvimento
```

Os commits devem representar alterações coerentes e possuir mensagens claras sobre o que foi modificado.

---

## Pull Requests

As alterações devem ser integradas à `main` por meio de Pull Requests.

Antes do merge, recomenda-se que o Pull Request:

- possua um título descritivo;
- explique as alterações realizadas;
- informe a tarefa relacionada;
- contenha somente mudanças relacionadas ao objetivo da branch;
- seja revisado por outro integrante da equipe;
- não contenha credenciais ou arquivos sensíveis;
- tenha sua documentação atualizada quando necessário.

O repositório possui um template para padronizar a criação dos Pull Requests.

---

## Organização das tarefas

O planejamento e acompanhamento das atividades do projeto são realizados pela equipe por meio do Trello.

Sempre que aplicável, um Pull Request deve indicar o card relacionado à alteração realizada.

Exemplo:

```text
Tarefa relacionada: Configurar o ambiente de desenvolvimento
```

---

## Documentação

A documentação técnica está no diretório:

```text
docs/
```

Consulte [o contrato da API](docs/api.md), [o roteiro de teste de carga](docs/teste-carga.md) e [o roteiro de validação do estudo](docs/validacao-front-estudo.md). Os materiais acadêmicos são mantidos pela equipe.

---

## Segurança

Arquivos contendo informações sensíveis não devem ser versionados.

Isso inclui, por exemplo:

```text
.env
```

Credenciais, senhas, tokens, chaves de API e outras informações privadas nunca devem ser adicionadas ao repositório.

Quando forem necessárias variáveis de ambiente, poderá ser utilizado um arquivo:

```text
.env.example
```

contendo apenas exemplos e nomes das variáveis necessárias, sem valores sensíveis.

---

## Equipe

Projeto desenvolvido por estudantes da disciplina de **Oficina de Integração** da UTFPR — Campus Cornélio Procópio.

- Mariana Gasparotto Palácios
- Maurício Albuquerque Christakis
- Sabrina Cavalcante de Queiroz
- Thiago Henrique Almeida dos Santos
- Douglas Nascimento de Matos

---

## Configuração local no Windows

### Pré-requisitos

- PowerShell, **Node.js 24.14.0** e npm. Confira com `node --version` e `npm.cmd --version`.
- Docker Desktop em execução com Docker Compose v2. Confira o Engine com `docker info` e o Compose com `docker compose version`.
- Git para clonar o repositório e executar `scripts/setup-windows.ps1`. Quem recebeu o ZIP pode seguir a preparação manual.

### 1. Obter os arquivos e configurar o ambiente

Pelo Git, execute na pasta que receberá o projeto.

```powershell
git clone https://github.com/Bonidia/JapiimEscola.git
Set-Location JapiimEscola
```

Pelo ZIP, extraia a pasta inteira e abra o PowerShell na raiz que contém `compose.yaml`, `frontend/` e `backend/`. Use os passos manuais abaixo. O script automatizado exige o executável Git e, ao final, consulta o estado do checkout.

Crie o arquivo local a partir do modelo apenas se ele estiver ausente.

```powershell
if (-not (Test-Path -LiteralPath .env)) {
    Copy-Item -LiteralPath .env.example -Destination .env
}
```

Edite `.env` antes de instalar as dependências.

| Variável | Configuração |
| --- | --- |
| `POSTGRES_DB` | Nome da base criada em um volume novo. O exemplo usa `japiim`. |
| `POSTGRES_USER`, `POSTGRES_PASSWORD` | Usuário e senha locais do PostgreSQL. Substitua o valor de exemplo `change_me`. |
| `POSTGRES_PORT` | Porta no computador. O padrão 5433 é encaminhado à porta 5432 do contêiner. |
| `DATABASE_URL` | URL PostgreSQL com o mesmo usuário, senha, porta e banco. Use codificação de URL nos caracteres reservados da senha. |
| `JWT_SECRET`, `JWT_EXPIRES_IN` | Gere um segredo aleatório exclusivo da instalação. O modelo usa duração de sessão de `1d`. |
| `NODE_ENV`, `APP_URL` | Em desenvolvimento local, use `development` e `http://localhost:5173`. `APP_URL` é a base dos links de e-mail, QR Codes e mídias do piloto cadastradas pelo seed. |

A configuração do Prisma e da API lê o `.env` da raiz, respeitando variáveis já definidas no processo. Antes de executar operações de banco, confirme qual configuração está efetivamente em uso. `japiim_video` foi criado na máquina de validação e gravação, para preservar a base prévia. Em uma instalação nova, configure a sua própria base local, por exemplo `japiim`.

Se houver outra instalação Docker local, isole o projeto Compose e escolha também uma porta PostgreSQL livre no `.env`, ajustando a mesma porta em `DATABASE_URL`. Mantenha o nome do projeto em todos os terminais que vão executar comandos do Compose.

```powershell
$env:COMPOSE_PROJECT_NAME = 'japiim-entrega'
```

### 2. Instalar dependências e iniciar o PostgreSQL

**Opção automatizada para um clone Git.** Na raiz, execute:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\setup-windows.ps1
```

Se o `.env` estiver ausente, a primeira execução copia o modelo e encerra para edição. Depois de configurá-lo, execute novamente. O script verifica a versão exata do Node, instala dependências, sobe o PostgreSQL e aguarda o health check, gera e valida o Prisma Client, verifica a conexão e executa o typecheck/build do backend e lint/build do frontend. Aplique as migrations e inicie a aplicação nos passos seguintes.

**Opção manual para clone ou ZIP.** Na raiz com o `.env` preparado, execute:

```powershell
Push-Location frontend
npm.cmd ci
Pop-Location

Push-Location backend
npm.cmd ci
Pop-Location

docker compose config --quiet
docker compose up -d database
docker compose ps database
```

O `postinstall` do backend gera o Prisma Client. Aguarde o serviço `database` exibir `healthy` antes de prosseguir. O volume do Compose mantém os dados entre reinícios. Para parar o serviço preservando o volume, use `docker compose stop database`. Evite `docker compose down -v` em ambientes com dados a preservar.

### 3. Conferir o banco, aplicar as migrations e carregar o piloto

No diretório `backend`, confira o nome do banco sem imprimir a URL ou as credenciais, verifique a conexão e aplique as migrations versionadas.

```powershell
Set-Location backend
node --env-file=../.env -e "console.log(decodeURIComponent(new URL(process.env.DATABASE_URL).pathname.slice(1)))"
npm.cmd run db:check
npx.cmd prisma migrate deploy --config prisma7.config.ts
```

Para um **banco novo, vazio e dedicado à demonstração**, carregue a formação piloto após o sucesso das migrations.

```powershell
npm.cmd run db:seed
```

O seed recria o catálogo e bloqueia a execução se detectar tentativas, respostas de atividade ou certificados. Essa guarda não substitui a confirmação do destino. Reserve o seed para uma base nova de demonstração. Preserve catálogos e registros de bancos existentes e evite comandos de reset.

Para conferir o schema ou regenerar o cliente após mudanças no schema ou nas dependências, use `npm.cmd run prisma:validate` e `npm.cmd run prisma:generate`, em `backend`.

### 4. Iniciar a aplicação

Abra dois terminais na raiz do projeto.

| Terminal | Comandos | Endereço |
| --- | --- | --- |
| Backend | `Set-Location backend` e `npm.cmd run dev` | `http://localhost:3000/api/v1` |
| Frontend | `Set-Location frontend` e `npm.cmd run dev` | `http://localhost:5173` |

Acesse `http://localhost:3000/health` e confira a resposta HTTP 200. Esse endpoint verifica a disponibilidade da API. Use `npm.cmd run db:check` no backend para verificar o PostgreSQL separadamente. O Vite encaminha `/api` para `http://localhost:3000` no desenvolvimento. Mantenha as portas locais livres e confira as URLs anunciadas nos terminais.

### Primeiro administrador de demonstração

O cadastro público cria participantes, e o convite de administrador exige um administrador ativo. O seed cria o catálogo. Para inicializar o primeiro administrador, o responsável pelo PostgreSQL pode promover uma conta fictícia dedicada em uma instalação **local e isolada de demonstração**.

1. Cadastre pela interface uma conta fictícia distinta da conta usada na jornada de aprendizagem. Escolha a senha diretamente no formulário. Saia da sessão após criar a conta.
2. Na raiz, no mesmo projeto Compose da instalação isolada, informe o banco novo, o usuário de PostgreSQL e o e-mail da conta fictícia. Prossiga após conferir o destino do backend no passo 3.

```powershell
$japiimDemoDb = Read-Host 'Nome do banco isolado de demonstração'
$japiimDemoUser = Read-Host 'POSTGRES_USER dessa instalação'
$japiimDemoEmail = Read-Host 'E-mail fictício cadastrado para administrar'

@'
UPDATE public.usuarios
SET perfil_acesso = 'ADMINISTRADOR',
    versao_token = versao_token + 1
WHERE current_database() = :'db'
  AND current_database() NOT IN ('japiim_video', 'postgres', 'template0', 'template1')
  AND email = lower(btrim(:'email'))
  AND perfil_acesso = 'PARTICIPANTE'
  AND ativo IS TRUE
  AND NOT EXISTS (
    SELECT 1 FROM public.usuarios WHERE perfil_acesso = 'ADMINISTRADOR'
  )
RETURNING perfil_acesso;
'@ | docker compose exec -T database psql -X --set ON_ERROR_STOP=1 --dbname $japiimDemoDb --username $japiimDemoUser --set "db=$japiimDemoDb" --set "email=$japiimDemoEmail"
```

3. Confira `UPDATE 1` e `ADMINISTRADOR`. `UPDATE 0` indica que as condições da operação não foram atendidas. A mudança de `versao_token` invalida a sessão anterior. Faça login novamente com a senha escolhida e abra `/admin`. Para as demais contas privilegiadas, use o convite da área **Usuários**.

### E-mail e recuperação de acesso

Para enviar recuperação de senha e convites de verdade, configure `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS` e `MAIL_FROM` com o provedor e um remetente verificado. Ajuste `SMTP_PORT` e `SMTP_SECURE` conforme o provedor. O modelo usa 587 com `SMTP_SECURE=false` para STARTTLS. Para TLS direto normalmente se usa 465 com `SMTP_SECURE=true`. `MAIL_FROM_NAME` define o nome do remetente. Aponte `APP_URL` para o endereço acessível a quem receber o link.

Com SMTP desativado e `NODE_ENV=development`, o backend pode devolver tokens de recuperação ou convite nos fluxos locais. Trate-os como credenciais. Em produção, use `NODE_ENV=production`, HTTPS e um serviço de e-mail configurado.

## Testes e verificações

Em terminais com os diretórios indicados:

| Diretório | Comandos |
| --- | --- |
| `frontend` | `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd test` |
| `backend` | `npm.cmd run typecheck`, `npm.cmd run build`, `npm.cmd test` |

O build do frontend executa a verificação TypeScript. Para o backend, confirme um banco de testes dedicado, sem dados reais. `TEST_DATABASE_URL` escolhe o banco explicitamente. Sem ela, a suíte deriva o destino de `DATABASE_URL` acrescentando `_test`. O destino deve terminar em `_test`. A suíte cria a base se necessário, aplica migrations e **limpa as tabelas de teste antes de cada caso**. Use um ambiente isolado, além de conferir o sufixo.

A configuração versionada do GitHub Actions executa typecheck e testes do backend, e lint, build e testes do frontend em PRs e pushes para a `main`. O workflow atual usa Node 22 e PostgreSQL 16 na integração, versões distintas da referência documentada para o ambiente local.

## Estado da entrega e limitações

O MVP está disponível para demonstração local. A instalação acadêmica usa as migrations versionadas e os recursos do piloto incluídos no repositório. As fontes externas do frontend têm alternativas locais. As mídias do piloto e os arquivos de configuração de exemplo acompanham o código.

A disponibilização institucional exige domínio e HTTPS, encaminhamento das requisições para a API, persistência e backup, configuração de SMTP e verificação no ambiente de destino. A impressão usa o navegador. Para compartilhar exportações ou registrar a apresentação, trabalhe com dados fictícios e preserve as credenciais locais.

### Gerar o ZIP de entrega

Após integrar e atualizar a `main`, gere o pacote a partir do commit integrado. Confira antes o hash com `git rev-parse main`.

```powershell
git archive --format=zip --prefix=JapiimEscola/ --output=../JapiimEducadores-Entrega.zip main
```

O ZIP contém os arquivos versionados, incluindo o modelo de ambiente, os lockfiles, as migrations, o seed e as mídias. Confirme que a árvore versionada contém apenas arquivos de entrega antes de empacotar.
