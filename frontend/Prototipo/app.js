const app = document.querySelector("#app");
const siteHeader = document.querySelector("#site-header");
const mainNav = document.querySelector("#main-nav");
const headerActions = document.querySelector("#header-actions");
const footer = document.querySelector(".site-footer");
const mobileMenuButton = document.querySelector("#mobile-menu-button");
const prototypeTrigger = document.querySelector("#prototype-trigger");
const prototypeDrawer = document.querySelector("#prototype-drawer");
const drawerBackdrop = document.querySelector("#drawer-backdrop");
const drawerClose = document.querySelector("#drawer-close");
const drawerContent = document.querySelector("#drawer-content");
const toastRegion = document.querySelector("#toast-region");

const state = {
  diagnosticIndex: 0,
  slideIndex: 0,
  activityAnswer: null,
  validationVisible: false,
};

const screenMeta = {
  "/inicio": {
    id: "TL01",
    title: "Início público",
    audience: "Visitantes e professores(as)",
    objective:
      "Apresentar a proposta do Japiim Educadores e oferecer entradas diretas para cadastro, autenticação e validação pública de certificados.",
    from: ["Página Japiim na Escola", "Acesso direto por URL", "Encerramento de sessão"],
    to: ["Cadastro", "Entrar", "Validar certificado"],
    requirements: ["RF01", "RF02", "RF08"],
    nfr: ["RNF01", "RNF02", "RNF03", "RNF04"],
    checks: [
      "As três ações principais devem estar visíveis sem ambiguidade.",
      "A hierarquia deve continuar legível em celular e com zoom de 200%.",
      "A logo oficial deve permanecer íntegra e com contraste suficiente.",
    ],
  },
  "/entrar": {
    id: "TL02",
    title: "Autenticação",
    audience: "Participantes cadastrados",
    objective:
      "Permitir que o participante acesse sua formação com e-mail e senha e encerrar tentativas inválidas com feedback compreensível.",
    from: ["Início público", "Cadastro já existente"],
    to: ["Painel do participante", "Início público"],
    requirements: ["RF02"],
    nfr: ["RNF01", "RNF02", "RNF04", "RNF05"],
    checks: [
      "Campos obrigatórios devem ser identificados e validados.",
      "Erros de autenticação não devem revelar se um e-mail está cadastrado.",
      "Após sucesso, o fluxo deve levar ao painel ou ao diagnóstico pendente.",
    ],
  },
  "/cadastro": {
    id: "TL03",
    title: "Cadastro de participante",
    audience: "Novos participantes",
    objective:
      "Coletar os dados mínimos de identificação, acesso e contexto educacional necessários para acompanhar a formação.",
    from: ["Início público", "Tela de autenticação"],
    to: ["Diagnóstico inicial", "Entrar"],
    requirements: ["RF01"],
    nfr: ["RNF01", "RNF02", "RNF04", "RNF05"],
    checks: [
      "Campos obrigatórios e formatos devem ser validados antes do envio.",
      "Senha e confirmação devem coincidir e ser armazenadas com proteção adequada.",
      "Localização e rede de ensino devem usar opções compreensíveis e inclusivas.",
    ],
  },
  "/diagnostico": {
    id: "TL04",
    title: "Avaliação diagnóstica",
    audience: "Participantes no primeiro acesso",
    objective:
      "Registrar o conhecimento inicial sobre IA antes da formação, sem caráter punitivo ou de aprovação.",
    from: ["Cadastro concluído", "Painel com diagnóstico pendente"],
    to: ["Próxima questão", "Painel do participante"],
    requirements: ["RF03", "RF06"],
    nfr: ["RNF01", "RNF02", "RNF03"],
    checks: [
      "A resposta deve ser persistida antes de avançar.",
      "Progresso e quantidade de questões devem ser informados.",
      "O participante deve compreender que o diagnóstico não vale nota.",
    ],
  },
  "/painel": {
    id: "TL05",
    title: "Painel do participante",
    audience: "Participantes autenticados",
    objective:
      "Centralizar o progresso, a retomada do estudo, os micromódulos disponíveis e o acesso aos certificados.",
    from: ["Entrar", "Diagnóstico concluído", "Micromódulo ou avaliação"],
    to: ["Micromódulo", "Certificados", "Validar certificado", "Sair"],
    requirements: ["RF06", "RF09"],
    nfr: ["RNF01", "RNF02", "RNF03", "RNF04"],
    checks: [
      "O botão de retomada deve abrir o último ponto salvo.",
      "Cada módulo deve indicar status e duração de forma inequívoca.",
      "Módulos bloqueados não devem iniciar por navegação direta.",
    ],
  },
  "/modulo": {
    id: "TL06",
    title: "Micromódulo em slides",
    audience: "Participantes autenticados",
    objective:
      "Apresentar conteúdo curto em uma sequência de slides interativos, registrar o avanço e permitir retomada.",
    from: ["Painel do participante", "Retomar formação"],
    to: ["Slide anterior", "Próximo slide", "Avaliação final", "Painel"],
    requirements: ["RF04", "RF06"],
    nfr: ["RNF01", "RNF02", "RNF03", "RNF04"],
    checks: [
      "Avanço, retorno e seleção de slide devem manter o progresso consistente.",
      "Atividades obrigatórias devem impedir avanço até uma tentativa.",
      "O conteúdo deve funcionar por teclado e em telas pequenas.",
    ],
  },
  "/avaliacao": {
    id: "TL07",
    title: "Avaliação final do micromódulo",
    audience: "Participantes que concluíram os slides",
    objective:
      "Verificar a fixação do conteúdo ao final do micromódulo e persistir as respostas para acompanhamento.",
    from: ["Último slide do micromódulo"],
    to: ["Próxima questão", "Resultado", "Micromódulo"],
    requirements: ["RF05", "RF06"],
    nfr: ["RNF01", "RNF02", "RNF03"],
    checks: [
      "Uma alternativa deve ser selecionada antes do envio.",
      "Recarregar a página não deve duplicar tentativas ou apagar respostas salvas.",
      "A regra de conclusão deverá seguir a definição posterior do levantamento.",
    ],
  },
  "/resultado": {
    id: "TL08",
    title: "Resultado e feedback",
    audience: "Participantes após a avaliação",
    objective:
      "Apresentar o resultado, oferecer feedback sobre as respostas e registrar a conclusão do micromódulo.",
    from: ["Avaliação final"],
    to: ["Certificados", "Painel do participante", "Revisar conteúdo"],
    requirements: ["RF05", "RF06", "RF07"],
    nfr: ["RNF01", "RNF02"],
    checks: [
      "Resultado e feedback devem corresponder às respostas persistidas.",
      "A emissão do certificado deve respeitar a regra de conclusão que ainda será validada.",
      "O participante deve conseguir retornar ao conteúdo sem perder o resultado.",
    ],
  },
  "/certificados": {
    id: "TL09",
    title: "Meus certificados",
    audience: "Participantes autenticados",
    objective:
      "Listar certificados emitidos, exibir seus dados e disponibilizar o identificador único para consulta.",
    from: ["Painel do participante", "Resultado de avaliação"],
    to: ["Baixar certificado", "Validar certificado", "Painel"],
    requirements: ["RF07"],
    nfr: ["RNF01", "RNF02", "RNF06"],
    checks: [
      "Somente certificados do participante autenticado devem ser listados.",
      "O arquivo e o código exibido devem pertencer ao mesmo registro.",
      "O layout precisa continuar legível em impressão e telas pequenas.",
    ],
  },
  "/validar-certificado": {
    id: "TL10",
    title: "Validação pública de certificado",
    audience: "Visitantes, instituições e participantes",
    objective:
      "Permitir a consulta pública da autenticidade de um certificado por meio de seu identificador único.",
    from: ["Início público", "Rodapé", "Meus certificados", "Link compartilhado"],
    to: ["Resultado da consulta", "Início público"],
    requirements: ["RF08"],
    nfr: ["RNF01", "RNF02", "RNF03", "RNF04", "RNF06"],
    checks: [
      "Códigos válidos, inexistentes e malformados devem ter respostas distintas.",
      "A consulta pública deve expor apenas os dados necessários para validação.",
      "O resultado deve ser verificável sem autenticação.",
    ],
  },
  "/admin": {
    id: "TL11",
    title: "Painel administrativo",
    audience: "Equipe administradora",
    objective:
      "Oferecer uma visão de conteúdos, avaliações, publicações e dados disponíveis para gestão.",
    from: ["Autenticação com perfil administrativo"],
    to: ["Editor de micromódulo", "Exportação de dados", "Área do participante"],
    requirements: ["RF10", "RF11"],
    nfr: ["RNF01", "RNF02", "RNF05"],
    checks: [
      "Acesso deve ser restrito a perfis autorizados.",
      "Status de rascunho, revisão e publicação não podem ser confundidos.",
      "Ações administrativas devem produzir confirmação e registro de auditoria.",
    ],
  },
  "/admin/modulo": {
    id: "TL12",
    title: "Editor de micromódulo",
    audience: "Equipe administradora",
    objective:
      "Criar e atualizar metadados, slides e questões de um micromódulo antes da publicação.",
    from: ["Painel administrativo"],
    to: ["Pré-visualizar micromódulo", "Salvar rascunho", "Painel administrativo"],
    requirements: ["RF10"],
    nfr: ["RNF01", "RNF02", "RNF05"],
    checks: [
      "Alterações devem permanecer como rascunho até uma publicação explícita.",
      "Slides e questões precisam manter ordem e vínculo com o módulo.",
      "Saída com alterações não salvas deve exigir confirmação.",
    ],
  },
  "/admin/dados": {
    id: "TL13",
    title: "Exportação de dados anonimizados",
    audience: "Equipe administradora autorizada",
    objective:
      "Filtrar e exportar respostas e indicadores sem dados pessoais diretos para análise da pesquisa.",
    from: ["Painel administrativo"],
    to: ["Arquivo CSV anonimizado", "Painel administrativo"],
    requirements: ["RF11"],
    nfr: ["RNF01", "RNF02", "RNF05"],
    checks: [
      "A exportação não deve conter nome, e-mail ou outro identificador direto.",
      "Filtros e quantidade de registros devem ser confirmados antes do arquivo.",
      "A ação deve ser registrada para auditoria e controle de acesso.",
    ],
  },
  "/mapa-de-telas": {
    id: "DOC",
    title: "Mapa e documentação das telas",
    audience: "Equipe do projeto, orientador e avaliadores",
    objective:
      "Reunir o escopo prototipado, a rastreabilidade com requisitos e o acesso direto a cada tela.",
    from: ["Rodapé", "Ficha de qualquer tela"],
    to: ["Todas as telas do protótipo"],
    requirements: ["RF01–RF11"],
    nfr: ["RNF01", "RNF02"],
    checks: [
      "Toda tela do escopo deve possuir ficha e link navegável.",
      "IDs e requisitos devem coincidir com o Documento de Projeto.",
      "Telas desejáveis ainda não confirmadas devem permanecer fora do escopo.",
    ],
  },
};

const productRoutes = [
  "/inicio",
  "/entrar",
  "/cadastro",
  "/diagnostico",
  "/painel",
  "/modulo",
  "/avaliacao",
  "/resultado",
  "/certificados",
  "/validar-certificado",
  "/admin",
  "/admin/modulo",
  "/admin/dados",
];

const diagnosticQuestions = [
  {
    title: "O que melhor descreve uma ferramenta de IA generativa?",
    options: [
      "Um sistema que apenas armazena arquivos na nuvem.",
      "Uma tecnologia que produz novos conteúdos a partir de padrões aprendidos.",
      "Um programa que substitui qualquer decisão humana.",
      "Uma ferramenta usada somente para criar imagens.",
    ],
  },
  {
    title: "Ao usar IA para preparar uma atividade, qual cuidado é mais importante?",
    options: [
      "Aceitar a primeira resposta sem revisar.",
      "Compartilhar dados dos estudantes para obter mais contexto.",
      "Revisar o conteúdo e verificar se ele é adequado à turma.",
      "Usar sempre o maior texto possível no comando.",
    ],
  },
  {
    title: "Qual informação ajuda uma IA a produzir uma resposta mais útil?",
    options: [
      "O contexto da turma e o objetivo da atividade.",
      "Apenas o nome da ferramenta.",
      "A senha do usuário.",
      "Nenhuma informação: prompts curtos são sempre melhores.",
    ],
  },
  {
    title: "O que fazer quando uma resposta da IA apresenta um dado importante?",
    options: [
      "Publicá-lo imediatamente.",
      "Verificar a informação em fontes confiáveis.",
      "Pedir que a própria IA confirme sem outra fonte.",
      "Ignorar possíveis erros se o texto estiver bem escrito.",
    ],
  },
  {
    title: "Qual prática protege melhor a privacidade dos estudantes?",
    options: [
      "Remover dados pessoais antes de usar uma ferramenta externa.",
      "Enviar nomes completos para personalizar a resposta.",
      "Usar a mesma senha em todos os serviços.",
      "Compartilhar avaliações individuais em prompts públicos.",
    ],
  },
];

function chips(items, type = "") {
  return items
    .map((item) => `<span class="chip ${type}">${item}</span>`)
    .join("");
}

function currentRoute() {
  const route = window.location.hash.replace(/^#/, "") || "/inicio";
  return screenMeta[route] ? route : "/inicio";
}

function go(route) {
  if (currentRoute() === route) {
    render();
    return;
  }
  window.location.hash = route;
}

function pageTitle(title) {
  return `${title} — Japiim Educadores`;
}

function renderHeader(route) {
  const isAdmin = route.startsWith("/admin");
  const isParticipant = [
    "/painel",
    "/modulo",
    "/avaliacao",
    "/resultado",
    "/certificados",
  ].includes(route);

  const navItems = isAdmin
    ? [
        ["/admin", "Visão geral"],
        ["/admin/modulo", "Conteúdos"],
        ["/admin/dados", "Dados"],
      ]
    : isParticipant
      ? [
          ["/painel", "Minha formação"],
          ["/certificados", "Certificados"],
          ["/validar-certificado", "Validar certificado"],
        ]
      : [
          ["/inicio", "Início"],
          ["/cadastro", "Começar formação"],
          ["/validar-certificado", "Validar certificado"],
        ];

  mainNav.innerHTML = navItems
    .map(
      ([path, label]) =>
        `<a href="#${path}" ${route === path ? 'aria-current="page"' : ""}>${label}</a>`,
    )
    .join("");

  if (isAdmin) {
    headerActions.innerHTML = `
      <a class="btn btn-secondary btn-small" href="#/painel">Área do participante</a>
      <span class="status">Administradora</span>
    `;
  } else if (isParticipant) {
    headerActions.innerHTML = `
      <span class="status">Professora</span>
      <a class="btn btn-secondary btn-small" href="#/inicio">Sair</a>
    `;
  } else {
    headerActions.innerHTML = `
      <a class="btn btn-secondary btn-small" href="#/entrar">Entrar</a>
      <a class="btn btn-primary btn-small" href="#/cadastro">Criar conta</a>
    `;
  }

  footer.hidden = route === "/modulo" || isAdmin;
}

function renderDrawer(route) {
  const meta = screenMeta[route];
  drawerContent.innerHTML = `
    <section class="drawer-section">
      <span class="route-label">${meta.id} · #${route}</span>
      <h3 style="margin-top: 1rem;">Objetivo</h3>
      <p>${meta.objective}</p>
    </section>
    <section class="drawer-section">
      <h3>Público</h3>
      <p>${meta.audience}</p>
    </section>
    <section class="drawer-section">
      <h3>Dinâmica de navegação</h3>
      <p><strong>É chamada por:</strong></p>
      <ul>${meta.from.map((item) => `<li>${item}</li>`).join("")}</ul>
      <p><strong>Pode chamar:</strong></p>
      <ul>${meta.to.map((item) => `<li>${item}</li>`).join("")}</ul>
    </section>
    <section class="drawer-section">
      <h3>Rastreabilidade</h3>
      <div class="chip-row">
        ${chips(meta.requirements)}
        ${chips(meta.nfr, "nfr")}
      </div>
    </section>
    <section class="drawer-section">
      <h3>Pontos para implementação e testes</h3>
      <ul>${meta.checks.map((item) => `<li>${item}</li>`).join("")}</ul>
    </section>
    <section class="drawer-section">
      <a class="btn btn-dark" href="#/mapa-de-telas">Ver mapa completo</a>
    </section>
  `;
}

function landingPage() {
  return `
    <section class="hero">
      <div class="hero-inner">
        <div class="hero-copy">
          <span class="eyebrow">Formação gratuita para professores(as)</span>
          <h1>Aprenda a usar Inteligência Artificial com segurança e propósito.</h1>
          <p>
            Micromódulos de 10 a 15 minutos para explorar possibilidades, reconhecer limites
            e levar a IA para a educação de forma crítica, ética e responsável.
          </p>
          <div class="hero-actions">
            <a class="btn btn-primary" href="#/cadastro">Começar minha formação <span aria-hidden="true">→</span></a>
            <a class="btn btn-ghost" href="#/entrar">Já tenho cadastro</a>
          </div>
          <div class="chip-row" aria-label="Características da formação">
            <span class="chip">Gratuito</span>
            <span class="chip">Linguagem acessível</span>
            <span class="chip">IA ética e social</span>
          </div>
        </div>
        <div class="hero-card">
          <div class="official-logo">
            <img
              src="./assets/logo-page-1.png"
              alt="Logo oficial Japiim Educadores, com professora, lousa e pássaro japiim"
            />
          </div>
          <div class="hero-card-meta">
            <span>Formação no seu ritmo</span>
            <small>10–15 min por módulo</small>
          </div>
        </div>
      </div>
    </section>

    <section class="page-shell">
      <div class="section-intro">
        <span class="eyebrow">Como funciona</span>
        <h2>Um caminho curto, claro e conectado à prática docente</h2>
        <p>
          Você identifica seu ponto de partida, aprende em pequenas etapas e acompanha cada
          avanço em um só lugar.
        </p>
      </div>
      <div class="steps-grid">
        <article class="step-card">
          <span class="step-number">01</span>
          <h3>Descubra seu ponto de partida</h3>
          <p>Um diagnóstico inicial registra o que você já conhece sobre Inteligência Artificial.</p>
        </article>
        <article class="step-card">
          <span class="step-number">02</span>
          <h3>Aprenda em micromódulos</h3>
          <p>Slides interativos, linguagem simples e exemplos que cabem na rotina.</p>
        </article>
        <article class="step-card">
          <span class="step-number">03</span>
          <h3>Pratique e reflita</h3>
          <p>Atividades rápidas ajudam a reconhecer boas práticas, riscos e possibilidades.</p>
        </article>
        <article class="step-card">
          <span class="step-number">04</span>
          <h3>Acompanhe sua formação</h3>
          <p>Progresso, resultados e certificados verificáveis ficam organizados no seu painel.</p>
        </article>
      </div>

      <div class="validation-strip">
        <div>
          <span class="eyebrow" style="color:#9cf2f7;">Consulta pública</span>
          <h2>Recebeu um certificado Japiim Educadores?</h2>
          <p>Confira a autenticidade usando o identificador único impresso no documento.</p>
        </div>
        <a class="btn btn-primary" href="#/validar-certificado">Validar certificado</a>
      </div>
    </section>
  `;
}

function authAside() {
  return `
    <aside class="auth-aside">
      <div>
        <span class="eyebrow" style="color:#9cf2f7;">Japiim Educadores</span>
        <h2>Formação acessível para uma IA mais humana na educação.</h2>
        <img class="auth-logo" src="./assets/logo-page-1.png" alt="" />
      </div>
      <ul class="auth-benefits">
        <li>Micromódulos curtos e objetivos</li>
        <li>Progresso salvo para continuar depois</li>
        <li>Certificados com código de validação</li>
      </ul>
    </aside>
  `;
}

function loginPage() {
  return `
    <section class="auth-page">
      ${authAside()}
      <div class="auth-main">
        <form class="form-card narrow" data-form="login">
          <span class="eyebrow">Bem-vindo(a) de volta</span>
          <h1 style="font-size:clamp(2rem,5vw,3.1rem);">Entre na sua formação</h1>
          <p>Use o e-mail e a senha cadastrados para continuar de onde parou.</p>
          <div class="field">
            <label for="login-email">E-mail</label>
            <input id="login-email" name="email" type="email" placeholder="voce@exemplo.com" autocomplete="email" required />
          </div>
          <div class="field" style="margin-top:1rem;">
            <label for="login-password">Senha</label>
            <input id="login-password" name="password" type="password" placeholder="Digite sua senha" autocomplete="current-password" required />
          </div>
          <button class="btn btn-primary" style="width:100%;margin-top:1.4rem;" type="submit">
            Entrar
          </button>
          <p class="form-note">
            Ainda não tem cadastro? <a class="text-link" href="#/cadastro">Crie sua conta</a>.
          </p>
        </form>
      </div>
    </section>
  `;
}

function registrationPage() {
  return `
    <section class="auth-page">
      ${authAside()}
      <div class="auth-main">
        <form class="form-card" data-form="register">
          <span class="eyebrow">Primeiro acesso</span>
          <h1 style="font-size:clamp(2rem,5vw,3.1rem);">Crie sua conta</h1>
          <p>Conte um pouco sobre você para organizarmos sua formação e seu certificado.</p>
          <div class="form-grid">
            <div class="field full">
              <label for="full-name">Nome completo</label>
              <input id="full-name" name="name" type="text" autocomplete="name" required />
            </div>
            <div class="field">
              <label for="register-email">E-mail</label>
              <input id="register-email" name="email" type="email" autocomplete="email" required />
            </div>
            <div class="field">
              <label for="network">Rede de ensino</label>
              <select id="network" name="network" required>
                <option value="">Selecione</option>
                <option>Municipal</option>
                <option>Estadual</option>
                <option>Federal</option>
                <option>Privada</option>
                <option>Outra</option>
              </select>
            </div>
            <div class="field">
              <label for="state">Estado</label>
              <select id="state" name="state" required>
                <option value="">Selecione</option>
                <option>Paraná</option>
                <option>São Paulo</option>
                <option>Santa Catarina</option>
                <option>Outro</option>
              </select>
            </div>
            <div class="field">
              <label for="city">Município</label>
              <input id="city" name="city" type="text" autocomplete="address-level2" required />
            </div>
            <div class="field">
              <label for="register-password">Senha</label>
              <input id="register-password" name="password" type="password" minlength="8" autocomplete="new-password" required />
            </div>
            <div class="field">
              <label for="confirm-password">Confirmar senha</label>
              <input id="confirm-password" name="confirmPassword" type="password" minlength="8" autocomplete="new-password" required />
            </div>
            <label class="checkbox-field field full">
              <input type="checkbox" required />
              <span>Li as informações de privacidade e concordo com o uso dos dados para acompanhamento da formação.</span>
            </label>
          </div>
          <div class="form-actions">
            <a class="text-link" href="#/entrar">Já tenho cadastro</a>
            <button class="btn btn-primary" type="submit">Criar conta e continuar <span aria-hidden="true">→</span></button>
          </div>
          <p class="form-note">Protótipo: nenhum dado digitado nesta tela é enviado ou armazenado.</p>
        </form>
      </div>
    </section>
  `;
}

function diagnosticPage() {
  const index = state.diagnosticIndex;
  const question = diagnosticQuestions[index];
  const progress = ((index + 1) / diagnosticQuestions.length) * 100;
  const isLast = index === diagnosticQuestions.length - 1;
  return `
    <section class="page-shell">
      <div class="page-heading">
        <div>
          <span class="eyebrow">Diagnóstico inicial</span>
          <h1 style="font-size:clamp(2.2rem,5vw,3.8rem);">Vamos conhecer seu ponto de partida</h1>
          <p>Esta etapa não vale nota. Suas respostas ajudam a acompanhar a evolução da formação.</p>
        </div>
      </div>
      <div class="quiz-layout">
        <form class="card question-card" data-form="diagnostic">
          <div class="progress-header">
            <span>Questão ${index + 1} de ${diagnosticQuestions.length}</span>
            <span>${Math.round(progress)}%</span>
          </div>
          <div class="progress-track" style="--progress:${progress}%"><span></span></div>
          <h2>${question.title}</h2>
          <div class="option-list">
            ${question.options
              .map(
                (option, optionIndex) => `
                  <label class="option">
                    <input type="radio" name="answer" value="${optionIndex}" required />
                    <span>${option}</span>
                  </label>
                `,
              )
              .join("")}
          </div>
          <div class="form-actions">
            <button class="btn btn-secondary" type="button" data-action="diagnostic-back" ${index === 0 ? "disabled" : ""}>
              Voltar
            </button>
            <button class="btn btn-primary" type="submit">
              ${isLast ? "Concluir diagnóstico" : "Salvar e continuar"} <span aria-hidden="true">→</span>
            </button>
          </div>
        </form>
        <aside class="info-card">
          <strong>Por que fazemos este diagnóstico?</strong>
          <p>Para comparar conhecimentos antes e depois da formação e melhorar os conteúdos.</p>
          <strong>Privacidade</strong>
          <p>As respostas devem ser tratadas de acordo com as regras definidas no projeto.</p>
        </aside>
      </div>
    </section>
  `;
}

function dashboardPage() {
  return `
    <section class="page-shell wide">
      <div class="dashboard-hero">
        <article class="card welcome-card">
          <span class="eyebrow" style="color:#9cf2f7;">Sua formação</span>
          <h1>Olá, professora! Vamos continuar?</h1>
          <p>Você já concluiu um micromódulo e está avançando em “Prompts que funcionam”.</p>
          <div class="button-row">
            <a class="btn btn-primary" href="#/modulo">Retomar de onde parei <span aria-hidden="true">→</span></a>
          </div>
        </article>
        <article class="card continue-card">
          <span class="status in-progress">Em andamento</span>
          <h2 style="font-size:1.65rem;margin-top:1rem;">Prompts que funcionam</h2>
          <p>Próximo: contexto, tarefa e formato de saída.</p>
          <div class="progress-header"><span>Seu progresso</span><span>50%</span></div>
          <div class="progress-track" style="--progress:50%"><span></span></div>
          <a class="btn btn-dark" href="#/modulo">Continuar micromódulo</a>
        </article>
      </div>

      <div class="stats-grid">
        <article class="stat-card"><span class="stat-icon">2</span><div><strong>2 de 4</strong><span>módulos iniciados</span></div></article>
        <article class="stat-card"><span class="stat-icon">40%</span><div><strong>Progresso geral</strong><span>na formação</span></div></article>
        <article class="stat-card"><span class="stat-icon">1</span><div><strong>Certificado</strong><span>disponível</span></div></article>
      </div>

      <div class="page-heading">
        <div>
          <span class="eyebrow">Micromódulos</span>
          <h2>Sua trilha de aprendizagem</h2>
        </div>
        <a class="text-link" href="#/certificados">Ver meus certificados</a>
      </div>
      <div class="module-grid">
        <article class="module-card">
          <div class="module-card-top"><span class="status">Concluído</span><span class="module-number">01</span></div>
          <div class="module-card-body">
            <h3>Fundamentos de Inteligência Artificial</h3>
            <p>Conceitos básicos, possibilidades e limites das ferramentas de IA.</p>
            <span class="field-label">12 minutos</span>
            <a class="btn btn-secondary" href="#/resultado">Rever resultado</a>
          </div>
        </article>
        <article class="module-card">
          <div class="module-card-top"><span class="status in-progress">Em andamento</span><span class="module-number">02</span></div>
          <div class="module-card-body">
            <h3>Prompts que funcionam</h3>
            <p>Como dar contexto, definir uma tarefa e pedir o formato de resposta.</p>
            <span class="field-label">15 minutos</span>
            <a class="btn btn-primary" href="#/modulo">Continuar</a>
          </div>
        </article>
        <article class="module-card">
          <div class="module-card-top"><span class="status locked">Ainda não iniciado</span><span class="module-number">03</span></div>
          <div class="module-card-body">
            <h3>Uso crítico, ético e responsável</h3>
            <p>Privacidade, vieses, verificação de respostas, justiça e equidade.</p>
            <span class="field-label">15 minutos</span>
            <button class="btn btn-secondary" type="button" disabled>Disponível em breve</button>
          </div>
        </article>
      </div>
      <p class="prototype-note">
        Os títulos e a sequência dos micromódulos são conteúdo ilustrativo para validar a interface.
        A definição pedagógica final permanece sujeita ao levantamento de requisitos.
      </p>
    </section>
  `;
}

function slideContent(index) {
  if (index === 0) {
    return `
      <span class="slide-kicker">Micromódulo 02 · Slide 1</span>
      <h1>Um bom prompt começa por uma intenção clara.</h1>
      <p style="font-size:1.15rem;">
        Prompt é a instrução que você fornece a uma ferramenta de IA. Quanto mais claro for o
        objetivo, maiores são as chances de receber uma resposta útil.
      </p>
      <div class="prompt-example">
        Pense antes de escrever: “O que eu preciso produzir, para quem e em qual formato?”
      </div>
    `;
  }
  if (index === 1) {
    return `
      <span class="slide-kicker">Micromódulo 02 · Slide 2</span>
      <h1>Três partes ajudam a orientar a resposta.</h1>
      <div class="concept-grid">
        <article class="concept-card"><strong>1. Contexto</strong><span>Quem é a turma? Qual é o tema e a situação?</span></article>
        <article class="concept-card"><strong>2. Tarefa</strong><span>O que a ferramenta deve criar, comparar ou explicar?</span></article>
        <article class="concept-card"><strong>3. Formato</strong><span>Como a resposta deve ser organizada e qual deve ser seu tamanho?</span></article>
      </div>
      <div class="prompt-example">
        “Para uma turma do 8º ano, crie três perguntas sobre mudanças climáticas em formato de
        múltipla escolha, com gabarito comentado.”
      </div>
    `;
  }
  if (index === 2) {
    const feedback = state.activityAnswer
      ? state.activityAnswer === "b"
        ? `<div class="feedback-box">Boa escolha: a opção B informa público, objetivo, duração e formato esperado.</div>`
        : `<div class="feedback-box" style="background:#fff4d6;color:#865400;">Essa instrução é possível, mas ainda deixa público, objetivo e formato em aberto. Compare com a opção B.</div>`
      : "";
    return `
      <span class="slide-kicker">Micromódulo 02 · Atividade rápida</span>
      <h1>Qual prompt orienta melhor a ferramenta?</h1>
      <p>Selecione uma opção para receber feedback.</p>
      <div class="activity-options">
        <button class="activity-option ${state.activityAnswer === "a" ? "selected" : ""}" type="button" data-action="select-answer" data-answer="a">
          A. “Crie uma atividade sobre alimentação.”
        </button>
        <button class="activity-option ${state.activityAnswer === "b" ? "selected" : ""}" type="button" data-action="select-answer" data-answer="b">
          B. “Para o 7º ano, crie uma atividade de 20 minutos sobre alimentação saudável, com um estudo de caso e três perguntas abertas.”
        </button>
      </div>
      ${feedback}
    `;
  }
  return `
    <span class="slide-kicker">Micromódulo 02 · Resumo</span>
    <h1>Antes de enviar, revise três perguntas.</h1>
    <div class="concept-grid">
      <article class="concept-card"><strong>Contexto suficiente?</strong><span>A turma e a situação estão claras?</span></article>
      <article class="concept-card"><strong>Tarefa específica?</strong><span>A ação esperada está bem definida?</span></article>
      <article class="concept-card"><strong>Formato adequado?</strong><span>A resposta será fácil de revisar e adaptar?</span></article>
    </div>
    <div class="prompt-example">A resposta da IA é um ponto de partida. Revise sempre antes de usar com estudantes.</div>
  `;
}

function modulePage() {
  const slideTitles = ["Intenção clara", "Três partes", "Atividade", "Resumo"];
  const progress = ((state.slideIndex + 1) / slideTitles.length) * 100;
  const activityBlocked = state.slideIndex === 2 && !state.activityAnswer;
  const isLast = state.slideIndex === slideTitles.length - 1;
  return `
    <section class="course-layout">
      <aside class="course-sidebar">
        <a class="text-link" href="#/painel">← Voltar à formação</a>
        <span class="eyebrow" style="margin-top:1.5rem;">Micromódulo 02</span>
        <h2>Prompts que funcionam</h2>
        <ol class="slide-list">
          ${slideTitles
            .map(
              (title, index) => `
                <li>
                  <button type="button" data-action="select-slide" data-index="${index}" ${index === state.slideIndex ? 'aria-current="step"' : ""}>
                    <span class="slide-step">${index + 1}</span>
                    <span>${title}</span>
                  </button>
                </li>
              `,
            )
            .join("")}
        </ol>
      </aside>
      <div class="course-main">
        <div class="course-topbar">
          <strong>Slide ${state.slideIndex + 1} de ${slideTitles.length}</strong>
          <div style="width:min(100%,320px);">
            <div class="progress-header"><span>Progresso</span><span>${Math.round(progress)}%</span></div>
            <div class="progress-track" style="--progress:${progress}%"><span></span></div>
          </div>
        </div>
        <div class="slide-stage">
          <article class="slide">${slideContent(state.slideIndex)}</article>
        </div>
        <div class="course-controls">
          <button class="btn btn-secondary" type="button" data-action="module-prev" ${state.slideIndex === 0 ? "disabled" : ""}>← Anterior</button>
          <button class="btn btn-primary" type="button" data-action="module-next" ${activityBlocked ? "disabled" : ""}>
            ${isLast ? "Ir para avaliação" : "Próximo"} <span aria-hidden="true">→</span>
          </button>
        </div>
      </div>
    </section>
  `;
}

function assessmentPage() {
  return `
    <section class="page-shell">
      <div class="page-heading">
        <div>
          <span class="eyebrow">Avaliação final · Micromódulo 02</span>
          <h1 style="font-size:clamp(2.2rem,5vw,3.8rem);">Vamos revisar o que você aprendeu</h1>
          <p>Responda às questões e confira o feedback ao final.</p>
        </div>
      </div>
      <div class="quiz-layout">
        <form class="card question-card" data-form="assessment">
          <div class="progress-header"><span>Questão 3 de 5</span><span>60%</span></div>
          <div class="progress-track" style="--progress:60%"><span></span></div>
          <h2>Qual prompt oferece contexto e formato suficientes?</h2>
          <div class="option-list">
            <label class="option"><input type="radio" name="assessment-answer" required /><span>“Explique fotossíntese.”</span></label>
            <label class="option"><input type="radio" name="assessment-answer" required /><span>“Para uma turma do 6º ano, explique fotossíntese em até cinco tópicos e finalize com uma pergunta de revisão.”</span></label>
            <label class="option"><input type="radio" name="assessment-answer" required /><span>“Escreva tudo o que sabe sobre plantas.”</span></label>
            <label class="option"><input type="radio" name="assessment-answer" required /><span>“Faça uma aula perfeita.”</span></label>
          </div>
          <div class="form-actions">
            <a class="btn btn-secondary" href="#/modulo">Rever conteúdo</a>
            <button class="btn btn-primary" type="submit">Finalizar avaliação <span aria-hidden="true">→</span></button>
          </div>
        </form>
        <aside class="info-card">
          <strong>Antes de enviar</strong>
          <p>Você pode voltar ao conteúdo sem perder o progresso desta tentativa.</p>
          <strong>Critério de conclusão</strong>
          <p>A regra final de nota, tentativas ou conclusão ainda deverá ser validada pelo projeto.</p>
        </aside>
      </div>
    </section>
  `;
}

function resultPage() {
  return `
    <section class="page-shell">
      <div class="page-heading">
        <div>
          <span class="eyebrow">Resultado demonstrativo</span>
          <h1 style="font-size:clamp(2.2rem,5vw,3.8rem);">Micromódulo concluído</h1>
          <p>Confira seu desempenho e revise os pontos que merecem atenção.</p>
        </div>
      </div>
      <article class="card result-card">
        <div class="score-ring" aria-label="4 de 5 respostas corretas">4/5</div>
        <div>
          <span class="status">Conclusão registrada</span>
          <h2 style="margin-top:1rem;">Você reconheceu os elementos de um prompt claro.</h2>
          <p>Uma resposta pode ser revisada para reforçar a importância de verificar os resultados antes de usá-los com a turma.</p>
          <div class="answer-review">
            <div class="review-item"><span class="marker">✓</span><div><strong>Contexto e público</strong><br /><span>Você identificou corretamente para quem a resposta seria criada.</span></div></div>
            <div class="review-item incorrect"><span class="marker">!</span><div><strong>Verificação da resposta</strong><br /><span>Relembre por que uma resposta bem escrita ainda pode conter erros.</span></div></div>
          </div>
          <div class="button-row" style="margin-top:1.5rem;">
            <a class="btn btn-primary" href="#/certificados">Ver certificado</a>
            <a class="btn btn-secondary" href="#/painel">Voltar à formação</a>
          </div>
          <p class="prototype-note">Nota e certificado são estados ilustrativos. O critério oficial de conclusão ainda será definido.</p>
        </div>
      </article>
    </section>
  `;
}

function certificatesPage() {
  return `
    <section class="page-shell wide">
      <div class="page-heading">
        <div>
          <span class="eyebrow">Sua formação</span>
          <h1 style="font-size:clamp(2.2rem,5vw,3.8rem);">Meus certificados</h1>
          <p>Consulte documentos emitidos e compartilhe o código para validação pública.</p>
        </div>
        <a class="btn btn-secondary" href="#/painel">Voltar ao painel</a>
      </div>
      <div class="certificate-layout">
        <article class="certificate-card">
          <div class="certificate-preview">
            <span class="eyebrow">Japiim Educadores</span>
            <h2>Certificado de conclusão</h2>
            <p>Certificamos que</p>
            <p class="certificate-name">Professora Participante</p>
            <p>concluiu o micromódulo</p>
            <h3>Fundamentos de Inteligência Artificial</h3>
            <p>Formação para o uso crítico, ético e responsável de IA na educação.</p>
            <span class="certificate-code">JED-2026-000184</span>
          </div>
          <div class="button-row" style="margin-top:1rem;">
            <button class="btn btn-primary" type="button" data-action="download-certificate">Baixar certificado</button>
            <a class="btn btn-secondary" href="#/validar-certificado">Consultar código</a>
          </div>
        </article>
        <aside class="certificate-list">
          <article class="certificate-list-item active">
            <span class="status">Disponível</span>
            <h3 style="margin-top:.8rem;">Fundamentos de IA</h3>
            <p>Emitido após a conclusão do micromódulo.</p>
            <span class="route-label">JED-2026-000184</span>
          </article>
          <article class="certificate-list-item">
            <span class="status in-progress">Em andamento</span>
            <h3 style="margin-top:.8rem;">Prompts que funcionam</h3>
            <p>Conclua as etapas restantes para consultar a emissão.</p>
          </article>
          <p class="prototype-note">Todos os nomes, códigos e estados exibidos são fictícios.</p>
        </aside>
      </div>
    </section>
  `;
}

function validatePage() {
  return `
    <section class="validate-shell">
      <div class="validate-hero">
        <span class="eyebrow" style="color:#9cf2f7;">Consulta pública</span>
        <h1>Validar certificado</h1>
        <p>Digite o identificador impresso no certificado para conferir sua autenticidade.</p>
      </div>
      <form class="card form-card" style="width:100%;" data-form="validate">
        <label class="field-label" for="certificate-code">Código do certificado</label>
        <div class="validation-form">
          <input class="code-input" id="certificate-code" name="code" value="JED-2026-000184" pattern="[A-Za-z0-9-]{8,30}" required />
          <button class="btn btn-primary" type="submit">Consultar</button>
        </div>
        <p class="form-note">Exemplo de formato: JED-2026-000184</p>
      </form>
      ${
        state.validationVisible
          ? `
            <article class="validation-result" id="validation-result" tabindex="-1">
              <div class="validation-result-header">
                <span class="validation-check" aria-hidden="true">✓</span>
                <div><strong>Certificado válido</strong><br /><span>Registro localizado no Japiim Educadores.</span></div>
              </div>
              <dl class="data-list">
                <dt>Participante</dt><dd>Professora Participante</dd>
                <dt>Micromódulo</dt><dd>Fundamentos de Inteligência Artificial</dd>
                <dt>Identificador</dt><dd>JED-2026-000184</dd>
                <dt>Situação</dt><dd>Válido</dd>
              </dl>
              <p class="prototype-note">Resultado totalmente fictício, exibido apenas para validar o fluxo da interface.</p>
            </article>
          `
          : ""
      }
    </section>
  `;
}

function adminShell(route, content) {
  const items = [
    ["/admin", "Visão geral"],
    ["/admin/modulo", "Micromódulos"],
    ["/admin/dados", "Dados da pesquisa"],
  ];
  return `
    <section class="admin-shell">
      <aside class="admin-sidebar">
        <span class="eyebrow" style="color:#9cf2f7;">Área restrita</span>
        <h2>Administração</h2>
        <nav class="admin-nav" aria-label="Navegação administrativa">
          ${items
            .map(([path, label]) => `<a href="#${path}" ${route === path ? 'aria-current="page"' : ""}>${label}</a>`)
            .join("")}
        </nav>
      </aside>
      <div class="admin-main">${content}</div>
    </section>
  `;
}

function adminDashboardPage() {
  return adminShell(
    "/admin",
    `
      <div class="admin-toolbar">
        <div><span class="eyebrow">Gestão do sistema</span><h1 style="font-size:clamp(2rem,5vw,3.3rem);">Visão geral</h1></div>
        <a class="btn btn-primary" href="#/admin/modulo">Novo micromódulo</a>
      </div>
      <div class="stats-grid admin-stats">
        <article class="stat-card"><span class="stat-icon">4</span><div><strong>Micromódulos</strong><span>2 publicados</span></div></article>
        <article class="stat-card"><span class="stat-icon">128</span><div><strong>Participantes</strong><span>dados demonstrativos</span></div></article>
        <article class="stat-card"><span class="stat-icon">76%</span><div><strong>Conclusão</strong><span>média ilustrativa</span></div></article>
        <article class="stat-card"><span class="stat-icon">92</span><div><strong>Certificados</strong><span>emitidos</span></div></article>
      </div>
      <div class="admin-toolbar" style="margin-top:2rem;">
        <div><h2>Conteúdos</h2><p>Acompanhe o status editorial dos micromódulos.</p></div>
        <a class="text-link" href="#/admin/dados">Ir para dados da pesquisa</a>
      </div>
      <div class="table-card table-scroll">
        <table>
          <thead><tr><th>Micromódulo</th><th>Status</th><th>Slides</th><th>Avaliação</th><th>Ação</th></tr></thead>
          <tbody>
            <tr><td><strong>Fundamentos de IA</strong></td><td><span class="status">Publicado</span></td><td>8</td><td>5 questões</td><td><a class="text-link" href="#/admin/modulo">Editar</a></td></tr>
            <tr><td><strong>Prompts que funcionam</strong></td><td><span class="status review">Em revisão</span></td><td>6</td><td>5 questões</td><td><a class="text-link" href="#/admin/modulo">Revisar</a></td></tr>
            <tr><td><strong>Uso crítico e responsável</strong></td><td><span class="status draft">Rascunho</span></td><td>4</td><td>Não criada</td><td><a class="text-link" href="#/admin/modulo">Continuar</a></td></tr>
          </tbody>
        </table>
      </div>
      <p class="prototype-note">Indicadores e conteúdos são dados fictícios para validação do painel.</p>
    `,
  );
}

function adminModulePage() {
  return adminShell(
    "/admin/modulo",
    `
      <div class="admin-toolbar">
        <div><span class="eyebrow">Gerenciar conteúdo</span><h1 style="font-size:clamp(2rem,5vw,3.3rem);">Editar micromódulo</h1></div>
        <div class="button-row">
          <button class="btn btn-secondary" type="button" data-action="preview-module">Pré-visualizar</button>
          <button class="btn btn-primary" type="button" data-action="save-module">Salvar rascunho</button>
        </div>
      </div>
      <div class="admin-grid">
        <form class="card editor-card" data-form="admin-module">
          <div class="form-grid">
            <div class="field full"><label for="module-title">Título</label><input id="module-title" value="Prompts que funcionam" required /></div>
            <div class="field"><label for="module-duration">Duração estimada</label><select id="module-duration"><option>15 minutos</option><option>10 minutos</option></select></div>
            <div class="field"><label for="module-status">Status</label><select id="module-status"><option>Rascunho</option><option selected>Em revisão</option><option>Publicado</option></select></div>
            <div class="field full"><label for="module-description">Descrição</label><textarea id="module-description">Como dar contexto, definir uma tarefa e solicitar um formato de resposta.</textarea></div>
          </div>
        </form>
        <aside class="card editor-card">
          <h2 style="font-size:1.5rem;">Estrutura</h2>
          <ol class="editor-list">
            <li><span><strong>01</strong> · Intenção clara</span><button class="text-link" type="button">Editar</button></li>
            <li><span><strong>02</strong> · Três partes</span><button class="text-link" type="button">Editar</button></li>
            <li><span><strong>03</strong> · Atividade rápida</span><button class="text-link" type="button">Editar</button></li>
            <li><span><strong>04</strong> · Resumo</span><button class="text-link" type="button">Editar</button></li>
          </ol>
          <button class="btn btn-secondary" type="button" style="width:100%;margin-top:1rem;">+ Adicionar slide</button>
          <hr style="border:0;border-top:1px solid var(--border);margin:1.5rem 0;" />
          <h3>Avaliação</h3>
          <p>5 questões associadas a este micromódulo.</p>
          <button class="text-link" type="button">Gerenciar questões</button>
        </aside>
      </div>
    `,
  );
}

function adminDataPage() {
  return adminShell(
    "/admin/dados",
    `
      <div class="admin-toolbar">
        <div><span class="eyebrow">Pesquisa e acompanhamento</span><h1 style="font-size:clamp(2rem,5vw,3.3rem);">Dados anonimizados</h1><p>Defina o recorte antes de gerar o arquivo para análise.</p></div>
      </div>
      <div class="admin-grid">
        <form class="card editor-card" data-form="export-data">
          <h2 style="font-size:1.6rem;">Filtros da exportação</h2>
          <div class="form-grid">
            <div class="field"><label for="export-module">Micromódulo</label><select id="export-module"><option>Todos</option><option>Fundamentos de IA</option><option>Prompts que funcionam</option></select></div>
            <div class="field"><label for="export-network">Rede de ensino</label><select id="export-network"><option>Todas</option><option>Municipal</option><option>Estadual</option><option>Federal</option><option>Privada</option></select></div>
            <div class="field"><label for="date-from">Data inicial</label><input id="date-from" type="date" value="2026-01-01" /></div>
            <div class="field"><label for="date-to">Data final</label><input id="date-to" type="date" value="2026-09-08" /></div>
          </div>
          <div class="info-card" style="margin-top:1.2rem;">
            <strong>128 registros no recorte demonstrativo</strong>
            <p>Nome, e-mail e identificadores diretos não serão incluídos.</p>
          </div>
          <button class="btn btn-primary" style="margin-top:1.2rem;" type="submit">Exportar CSV de exemplo</button>
        </form>
        <aside class="card editor-card">
          <h2 style="font-size:1.6rem;">Campos previstos</h2>
          <ul>
            <li>ID anonimizado do participante</li>
            <li>UF e tipo de rede de ensino</li>
            <li>Micromódulo e data de conclusão</li>
            <li>Respostas do diagnóstico</li>
            <li>Respostas da avaliação final</li>
            <li>Indicadores de progresso</li>
          </ul>
          <div class="prototype-note">A estratégia de anonimização, base legal, retenção e permissões deverá ser validada antes da implementação.</div>
        </aside>
      </div>
    `,
  );
}

function screenMapPage() {
  return `
    <section class="page-shell wide">
      <div class="page-heading">
        <div>
          <span class="eyebrow">Documentação navegável</span>
          <h1 style="font-size:clamp(2.2rem,5vw,3.8rem);">Mapa de telas</h1>
          <p>
            O primeiro ciclo cobre RF01–RF11. RF12 (mídias externas) e RF13 (recuperação de
            senha) não foram prototipados porque estão classificados como desejáveis.
          </p>
        </div>
      </div>
      <div class="screen-grid">
        ${productRoutes
          .map((route) => {
            const meta = screenMeta[route];
            return `
              <article class="screen-card">
                <div class="screen-card-top">
                  <div><span class="route-label">${meta.id}</span><h2 style="font-size:1.5rem;margin-top:.8rem;">${meta.title}</h2></div>
                  <span class="chip prototype">${meta.audience.split(" ")[0]}</span>
                </div>
                <p>${meta.objective}</p>
                <div class="chip-row">${chips(meta.requirements)}${chips(meta.nfr, "nfr")}</div>
                <a class="btn btn-secondary btn-small" href="#${route}">Abrir tela</a>
              </article>
            `;
          })
          .join("")}
      </div>
    </section>
  `;
}

const renderers = {
  "/inicio": landingPage,
  "/entrar": loginPage,
  "/cadastro": registrationPage,
  "/diagnostico": diagnosticPage,
  "/painel": dashboardPage,
  "/modulo": modulePage,
  "/avaliacao": assessmentPage,
  "/resultado": resultPage,
  "/certificados": certificatesPage,
  "/validar-certificado": validatePage,
  "/admin": adminDashboardPage,
  "/admin/modulo": adminModulePage,
  "/admin/dados": adminDataPage,
  "/mapa-de-telas": screenMapPage,
};

function render() {
  const route = currentRoute();
  const meta = screenMeta[route];
  document.title = pageTitle(meta.title);
  renderHeader(route);
  renderDrawer(route);
  app.innerHTML = renderers[route]();
  siteHeader.classList.remove("menu-open");
  mobileMenuButton.setAttribute("aria-expanded", "false");
  closeDrawer();
  window.scrollTo({ top: 0, behavior: "instant" });
  window.setTimeout(() => {
    const heading = app.querySelector("h1");
    if (heading) {
      heading.setAttribute("tabindex", "-1");
      heading.focus({ preventScroll: true });
    }
  }, 0);
}

function openDrawer() {
  drawerBackdrop.hidden = false;
  prototypeDrawer.classList.add("open");
  prototypeDrawer.setAttribute("aria-hidden", "false");
  document.body.classList.add("drawer-open");
  drawerClose.focus();
}

function closeDrawer() {
  prototypeDrawer.classList.remove("open");
  prototypeDrawer.setAttribute("aria-hidden", "true");
  drawerBackdrop.hidden = true;
  document.body.classList.remove("drawer-open");
}

function showToast(message) {
  const toast = document.createElement("div");
  toast.className = "toast";
  toast.textContent = message;
  toastRegion.appendChild(toast);
  window.setTimeout(() => toast.remove(), 3200);
}

function exportSyntheticCsv() {
  const csv = [
    "participant_hash,uf,rede,micromodulo,diagnostico_acertos,avaliacao_acertos,concluido",
    "p_demo_001,PR,estadual,fundamentos_ia,2,4,sim",
    "p_demo_002,PR,municipal,fundamentos_ia,3,5,sim",
    "p_demo_003,SP,estadual,prompts,1,3,nao",
  ].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "japiim-dados-anonimizados-exemplo.csv";
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  showToast("CSV fictício gerado para demonstrar o fluxo.");
}

app.addEventListener("click", (event) => {
  const control = event.target.closest("[data-action]");
  if (!control) return;
  const action = control.dataset.action;

  if (action === "diagnostic-back" && state.diagnosticIndex > 0) {
    state.diagnosticIndex -= 1;
    render();
  }
  if (action === "select-slide") {
    state.slideIndex = Number(control.dataset.index);
    render();
  }
  if (action === "select-answer") {
    state.activityAnswer = control.dataset.answer;
    render();
  }
  if (action === "module-prev" && state.slideIndex > 0) {
    state.slideIndex -= 1;
    render();
  }
  if (action === "module-next") {
    if (state.slideIndex < 3) {
      state.slideIndex += 1;
      render();
    } else {
      go("/avaliacao");
    }
  }
  if (action === "download-certificate") {
    showToast("Download simulado: o arquivo final será gerado na implementação.");
  }
  if (action === "preview-module") {
    state.slideIndex = 0;
    go("/modulo");
  }
  if (action === "save-module") {
    showToast("Rascunho salvo no protótipo.");
  }
});

app.addEventListener("submit", (event) => {
  const form = event.target.closest("form[data-form]");
  if (!form) return;
  event.preventDefault();
  if (!form.checkValidity()) {
    form.reportValidity();
    return;
  }

  const action = form.dataset.form;
  if (action === "login") {
    go("/painel");
    window.setTimeout(() => showToast("Acesso demonstrativo realizado."), 50);
  }
  if (action === "register") {
    const password = form.querySelector('[name="password"]').value;
    const confirmation = form.querySelector('[name="confirmPassword"]').value;
    if (password !== confirmation) {
      showToast("As senhas precisam ser iguais.");
      return;
    }
    state.diagnosticIndex = 0;
    go("/diagnostico");
  }
  if (action === "diagnostic") {
    if (state.diagnosticIndex < diagnosticQuestions.length - 1) {
      state.diagnosticIndex += 1;
      render();
    } else {
      state.diagnosticIndex = 0;
      go("/painel");
      window.setTimeout(() => showToast("Diagnóstico concluído e progresso registrado."), 50);
    }
  }
  if (action === "assessment") {
    go("/resultado");
  }
  if (action === "validate") {
    state.validationVisible = true;
    render();
    window.setTimeout(() => document.querySelector("#validation-result")?.focus(), 0);
  }
  if (action === "export-data") {
    exportSyntheticCsv();
  }
});

mobileMenuButton.addEventListener("click", () => {
  const isOpen = siteHeader.classList.toggle("menu-open");
  mobileMenuButton.setAttribute("aria-expanded", String(isOpen));
});

siteHeader.addEventListener("click", (event) => {
  if (event.target.closest("a")) {
    siteHeader.classList.remove("menu-open");
    mobileMenuButton.setAttribute("aria-expanded", "false");
  }
});

prototypeTrigger.addEventListener("click", openDrawer);
drawerClose.addEventListener("click", closeDrawer);
drawerBackdrop.addEventListener("click", closeDrawer);

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && prototypeDrawer.classList.contains("open")) {
    closeDrawer();
    prototypeTrigger.focus();
  }
});

window.addEventListener("hashchange", render);
render();
