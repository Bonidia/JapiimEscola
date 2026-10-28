# Japiim Educadores

Plataforma web educacional desenvolvida no contexto da disciplina de **Oficina de Integração**, da Universidade Tecnológica Federal do Paraná (UTFPR) - Campus Cornélio Procópio.

O projeto tem como objetivo apoiar a formação de educadores em temas relacionados à Inteligência Artificial, por meio de formações organizadas em micromódulos, conteúdos progressivos, atividades, avaliações e acompanhamento de progresso.

> Este repositório corresponde ao desenvolvimento da plataforma Japiim Educadores. O nome técnico do repositório no GitHub é `JapiimEscola`.

---

## Sobre o projeto

O **Japiim Educadores** é uma plataforma educacional voltada inicialmente à formação de educadores em temas relacionados ao uso consciente, crítico e prático da Inteligência Artificial.

A proposta é oferecer experiências de aprendizagem curtas e progressivas, organizadas em formações compostas por micromódulos.

O sistema deverá permitir que participantes realizem conteúdos, atividades e avaliações, acompanhem seu progresso e obtenham certificados conforme os critérios definidos para cada formação.

O projeto foi concebido considerando também a possibilidade de futura integração com o ecossistema Japiim.

---

## Objetivos

Entre os principais objetivos do projeto estão:

- disponibilizar formações de curta duração para educadores;
- organizar conteúdos em micromódulos progressivos;
- permitir o acompanhamento do progresso dos participantes;
- oferecer atividades e avaliações relacionadas aos conteúdos apresentados;
- possibilitar a retomada de conteúdos anteriormente interrompidos;
- registrar tentativas e resultados de avaliações;
- emitir certificados conforme os critérios de participação e aprovação;
- oferecer uma interface responsiva e acessível;
- permitir evolução futura da plataforma e integração com outros componentes do ecossistema Japiim.

---

## MVP

O Produto Mínimo Viável (MVP) prevê, entre outras, as seguintes funcionalidades:

- cadastro de usuários;
- autenticação de usuários;
- identificação do perfil do participante;
- disponibilização de formações;
- organização de formações em micromódulos;
- diagnóstico inicial;
- conteúdos educacionais progressivos;
- atividades de aprendizagem;
- acompanhamento do progresso;
- retomada do conteúdo a partir da unidade anteriormente acessada;
- avaliação final;
- registro de tentativas e resultados;
- aplicação de critérios de aprovação;
- emissão de certificados.

Os requisitos funcionais e não funcionais completos são mantidos na documentação oficial do projeto.

---

## Formação piloto

A formação piloto definida para o MVP é:

**Primeiros passos com prompts na prática docente: clareza, contexto e revisão crítica**

A formação possui a função de fornecer um cenário pequeno e realista para:

- demonstrar o funcionamento do MVP;
- validar as principais funcionalidades da plataforma;
- orientar o desenvolvimento inicial;
- apoiar os testes do sistema.

A formação piloto é composta por um micromódulo demonstrativo com duração estimada entre 10 e 15 minutos.

---

## Tecnologias

A stack técnica prevista para o projeto é composta pelas seguintes tecnologias.

### Front-end

- React;
- TypeScript;
- Vite.

### Back-end

- Node.js;
- TypeScript;
- Express.

### Banco de dados

- PostgreSQL;
- Prisma ORM.

### Infraestrutura e desenvolvimento

- Docker;
- Git;
- GitHub.


---

## Estrutura do repositório

A estrutura será construída progressivamente conforme o desenvolvimento do projeto.

A organização prevista é semelhante a:

```text
JapiimEscola/
├── frontend/
├── backend/
├── docs/
├── scripts/
├── .github/
├── compose.yaml
├── .editorconfig
├── .gitattributes
├── .gitignore
├── CONTRIBUTING.md
└── README.md
```

Nem todos os diretórios e arquivos acima necessariamente estarão presentes desde o início do desenvolvimento.

---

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

A documentação técnica que precisar ser versionada junto ao código poderá ser mantida no diretório:

```text
docs/
```

Documentos acadêmicos e materiais externos ao código poderão continuar sendo mantidos nas ferramentas de documentação utilizadas pela equipe.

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

## Configuração do ambiente de desenvolvimento

### Pré-requisitos

Antes de configurar o projeto, tenha instalado:

- Git;
- Node.js na versão indicada em `.nvmrc`;
- npm;
- Docker Desktop com Docker Compose.

O ambiente atualmente validado utiliza:

- Node.js 24.15.0;
- React + TypeScript + Vite no frontend;
- Node.js + TypeScript + Express no backend;
- PostgreSQL 17 em Docker;
- Prisma ORM 7.

### Configuração inicial no Windows

Após clonar o repositório, acesse a raiz do projeto:

```powershell
git clone https://github.com/Bonidia/JapiimEscola.git
cd JapiimEscola
```

Execute o script de configuração:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\setup-windows.ps1
```

Na primeira execução, caso o arquivo `.env` ainda não exista, o script cria uma cópia de `.env.example` e encerra a execução para que as variáveis locais sejam configuradas.

Abra o arquivo:

```powershell
code .env
```

Substitua os valores de exemplo, especialmente a senha do PostgreSQL, mantendo `POSTGRES_PASSWORD` e `DATABASE_URL` consistentes entre si.

Exemplo:

```dotenv
POSTGRES_DB=japiim
POSTGRES_USER=japiim
POSTGRES_PASSWORD=uma_senha_local
POSTGRES_PORT=5433

DATABASE_URL=postgresql://japiim:uma_senha_local@localhost:5433/japiim
```

O arquivo `.env` contém configurações locais e não deve ser versionado.

Depois de configurá-lo, execute novamente:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\setup-windows.ps1
```

O script realiza automaticamente as principais etapas de preparação do ambiente:

1. verifica Git, Node.js, npm, Docker e Docker Compose;
2. verifica a versão do Node.js definida pelo projeto;
3. valida as variáveis de ambiente;
4. instala as dependências do frontend e do backend com `npm ci`;
5. inicia o PostgreSQL com Docker Compose;
6. aguarda o banco ficar saudável;
7. gera e valida o Prisma Client;
8. testa a conexão entre backend e PostgreSQL;
9. executa o typecheck e o build do backend;
10. executa o lint e o build do frontend.

Ao final, a mensagem `Ambiente do Japiim configurado com sucesso` indica que as verificações foram concluídas.

### Executando o projeto

#### Frontend

Em um terminal:

```powershell
cd frontend
npm run dev
```

O servidor de desenvolvimento do Vite é disponibilizado normalmente em:

```text
http://localhost:5173
```

#### Backend

Em outro terminal:

```powershell
cd backend
npm run dev
```

A API é disponibilizada em:

```text
http://localhost:3000
```

O endpoint de verificação da API é:

```text
http://localhost:3000/health
```

#### Testes do backend

Com o container do banco em execução:

```powershell
cd backend
npm test
```

Os testes de integração chamam a API de verdade, mas usam um banco separado: o mesmo servidor do `DATABASE_URL`, com o sufixo `_test` no nome do banco (por exemplo, `japiim_test`). Esse banco é criado e migrado automaticamente na primeira execução e **é apagado a cada teste**, então os dados de desenvolvimento não são afetados. Para usar outro banco, defina `TEST_DATABASE_URL` no `.env`; o nome dele também precisa terminar em `_test`.

Durante o desenvolvimento, `npm run test:watch` roda os testes novamente a cada alteração.

### Banco de dados

O PostgreSQL do Japiim é executado em um container Docker.

Por padrão, `.env.example` utiliza a porta `5433` do computador para evitar conflito com instalações locais do PostgreSQL.

Para verificar o estado dos serviços:

```powershell
docker compose ps
```

Para iniciar os serviços:

```powershell
docker compose up -d
```

Para parar os serviços preservando os dados:

```powershell
docker compose down
```

Não utilize:

```powershell
docker compose down -v
```

a menos que exista a intenção explícita de remover também o volume e apagar os dados locais do banco.

### Prisma

O Prisma Client é gerado localmente e não é versionado no repositório.

Para validar o schema:

```powershell
cd backend
npm run prisma:validate
```

Para gerar novamente o Prisma Client:

```powershell
npm run prisma:generate
```

Para testar a conexão entre o backend e o PostgreSQL:

```powershell
npm run db:check
```

### Validações do backend

Dentro de `backend`:

```powershell
npm run typecheck
npm run build
```

### Validações do frontend

Dentro de `frontend`:

```powershell
npm run lint
npm run build
```

### Dependências

As dependências são instaladas de forma reproduzível pelo script utilizando os arquivos `package-lock.json` e o comando:

```powershell
npm ci
```

O backend pode apresentar avisos de segurança referentes a dependências transitivas do Prisma. Não execute `npm audit fix --force` sem revisar previamente as alterações propostas, pois o comando pode realizar mudanças incompatíveis de versão.

---

## Status do projeto

🚧 **Em desenvolvimento**

A estrutura inicial do repositório e o ambiente de desenvolvimento foram configurados.

O projeto encontra-se agora na fase de implementação progressiva das funcionalidades previstas para o MVP.
