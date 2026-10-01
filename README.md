# Japiim Educadores

Plataforma web educacional desenvolvida no contexto da disciplina de **Oficina de Integração**, da Universidade Tecnológica Federal do Paraná (UTFPR) — Campus Cornélio Procópio.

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
├── docker-compose.yml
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

## Status do projeto

🚧 **Em desenvolvimento**

O projeto encontra-se atualmente em fase de estruturação do repositório e preparação do ambiente de desenvolvimento.

As funcionalidades do MVP serão implementadas progressivamente ao longo do desenvolvimento.