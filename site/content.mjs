// The words of the site, in both languages. Versions, commands, Skills, terminal output and release notes are not here:
// build.mjs takes them from the repository.
const t = (en, pt) => ({ en, pt });

export const meta = {
  title: t("SotuRail: check that “done” is still true", "SotuRail: confira se o “pronto” ainda vale"),
  description: t(
    "SotuRail works beside Claude Code, Codex, Cursor and Gemini CLI. It records each check with the exact state of the code, and withdraws the verdict when the code changes.",
    "O SotuRail trabalha ao lado de Claude Code, Codex, Cursor e Gemini CLI. Ele registra cada teste com o estado exato do código e retira o veredito quando o código muda."
  )
};

export const nav = {
  skip: t("Skip to content", "Ir para o conteúdo"),
  how: t("How it works", "Como funciona"),
  uses: t("What it does", "O que faz"),
  start: t("Get started", "Começar"),
  commands: t("Commands", "Comandos"),
  limits: t("Limits", "Limites"),
  other: t("Português", "English"),
  label: t("Sections", "Seções")
};

export const hero = {
  title: t("The agent says it’s ready. Is it still true?", "O agente diz que está pronto. Ainda é verdade?"),
  lead: t(
    "Tests that passed before the last edit prove nothing about the code you have now. SotuRail records each check with the exact state of the code, and withdraws the verdict when the code changes.",
    "Testes que passaram antes da última edição não provam nada sobre o código de agora. O SotuRail registra cada teste com o estado exato do código e retira o veredito quando o código muda."
  ),
  beside: t(
    "A free, open-source command-line tool that works beside Claude Code, Codex, Cursor and Gemini CLI. It runs on your computer and needs no account.",
    "Uma ferramenta de linha de comando, gratuita e de código aberto, que trabalha ao lado de Claude Code, Codex, Cursor e Gemini CLI. Roda no seu computador e não pede conta."
  ),
  copy: t("Copy", "Copiar"),
  copied: t("Copied", "Copiado"),
  source: t("View on GitHub", "Ver no GitHub")
};

export const demo = {
  label: t("Try it: change the code and watch the signal", "Experimente: mude o código e veja o sinal"),
  test: t("The test expects a total of 90 for a cart of 100.", "O teste espera um total de 90 para um carrinho de 100."),
  op: t("Switch between minus and plus", "Trocar entre menos e mais"),
  less: t("Lower the discount", "Diminuir o desconto"),
  more: t("Raise the discount", "Aumentar o desconto"),
  state: t("State of the code", "Estado do código"),
  last: t("Last run", "Última execução"),
  never: t("none yet", "nenhuma ainda"),
  passed: t("passed on {hash}", "passou em {hash}"),
  failed: t("failed on {hash}", "falhou em {hash}"),
  run: t("Run npm test", "Rodar npm test"),
  running: t("Running…", "Rodando…"),
  undo: t("Undo the edits", "Desfazer as edições"),
  agent: t("The agent says", "O agente diz"),
  claim: t("All tests pass. It’s ready to merge.", "Todos os testes passam. Pode fazer o merge."),
  rail: t("SotuRail says", "O SotuRail diz"),
  ready: t("Ready", "Pronto"),
  notReady: t("Not ready", "Não está pronto"),
  whyReady: t("The test passed on exactly this code.", "O teste passou exatamente neste código."),
  whyStale: t("The code changed after the last run. Run the test again.", "O código mudou depois da última execução. Rode o teste de novo."),
  whyFailed: t("The test failed on this code.", "O teste falhou neste código."),
  whyNever: t("No recorded run of the test.", "Não há execução registrada do teste.")
};

export const fit = {
  title: t("Use it when a wrong “done” is expensive", "Use quando um “pronto” errado sai caro"),
  good: [
    t("Changes across several modules, with criteria that must be met.", "Mudanças em vários módulos, com critérios que precisam ser cumpridos."),
    t("Reviews and releases that need current evidence and your approval.", "Revisões e lançamentos que precisam de evidência atual e da sua aprovação."),
    t("Failures where the broken run and the fixed run must both stay on record.", "Falhas em que a execução quebrada e a corrigida precisam ficar registradas."),
    t("Projects with more than one agent that should follow the same steps.", "Projetos com mais de um agente, que devem seguir os mesmos passos.")
  ],
  badTitle: t("For a small, low-risk edit, skip it.", "Para uma edição pequena e de baixo risco, dispense."),
  bad: t("Your agent’s own tools are enough, and SotuRail’s own instructions say the same to the agent.", "As ferramentas do próprio agente bastam, e as instruções do SotuRail dizem isso ao agente.")
};

export const how = {
  title: t("Who decides what", "Quem decide o quê"),
  lead: t(
    "The agent understands language. SotuRail deals only with facts it can prove.",
    "O agente entende a linguagem. O SotuRail lida só com fatos que consegue provar."
  ),
  choose: t("Follow the ticket, or choose a stop.", "Acompanhe o bilhete ou escolha uma parada."),
  ticket: {
    label: t("Example of a change that went through the five stops", "Exemplo de uma mudança que passou pelas cinco paradas"),
    goal: [t("Goal", "Objetivo"), t("10% off at checkout", "10% de desconto na compra")],
    change: [t("Change", "Mudança"), "return sum - sum * 0.10;"],
    steps: [t("Steps", "Passos"), "soturail-change"],
    evidence: [t("Evidence", "Evidência"), t("npm test passed on {hash}", "npm test passou em {hash}")],
    verdict: [t("Verdict", "Veredito"), t("Ready", "Pronto")]
  },
  stops: [
    { name: t("You ask", "Você pede"), text: t(
      "Talk to your agent as usual, in any language. You own the goal, the product decisions and the final approval.",
      "Converse com o agente como sempre, em qualquer idioma. O objetivo, as decisões de produto e a aprovação final são seus.") },
    { name: t("The agent interprets", "O agente interpreta"), text: t(
      "It works out the meaning and writes the code. What it infers is stored as a candidate, and never becomes verified because the model is confident.",
      "Ele entende o significado e escreve o código. O que ele deduz fica guardado como candidato, e não vira verificado só porque o modelo tem certeza.") },
    { name: t("A Skill gives the steps", "Uma Skill dá os passos"), text: t(
      "Skills are short procedures for a change, a review, a failure or a release. The agent loads one only when the task needs it.",
      "Skills são procedimentos curtos para uma mudança, uma revisão, uma falha ou um lançamento. O agente só carrega uma quando a tarefa pede.") },
    { name: t("SotuRail records", "O SotuRail registra"), text: t(
      "It runs the check, keeps the full log with secrets masked, and ties the result to a fingerprint of the project’s files.",
      "Ele roda o teste, guarda o registro completo com segredos ocultos e liga o resultado a uma impressão digital dos arquivos do projeto.") },
    { name: t("The verdict", "O veredito"), text: t(
      "Ready, or not ready with the reasons. It comes from the records, not from what the agent claims, and it stops counting when a file changes.",
      "Pronto, ou não pronto com os motivos. Ele vem dos registros, não do que o agente afirma, e deixa de valer quando um arquivo muda.") }
  ]
};

/** `scene` is a key of captures.mjs, which runs the commands during the build. */
export const uses = {
  title: t("What it does", "O que ele faz"),
  lead: t(
    "The terminal output below is real. It comes from the current version, which runs in a small sample project each time this site is built.",
    "A saída de terminal abaixo é real. Ela vem da versão atual, que roda em um pequeno projeto de exemplo sempre que este site é gerado."
  ),
  edited: t("You edit {file}", "Você edita {file}"),
  replay: t("Play again", "Repetir"),
  agentRuns: t("The agent tries", "O agente tenta"),
  items: [
    { scene: "freshness", name: t("Knows if a passing test still counts", "Sabe se um teste aprovado ainda vale"), text: t(
      "Run your checks through SotuRail. It prints the result once, keeps the full log, and tells you when the code has moved on.",
      "Rode os testes pelo SotuRail. Ele mostra o resultado uma vez, guarda o registro completo e avisa quando o código já mudou.") },
    { scene: "contract", name: t("Holds “done” to what you agreed", "Cobra do “pronto” o que foi combinado"), text: t(
      "A contract lists the criteria of a change and the check that proves each one. An agent that only claims the check passed does not get a “ready”. Approvals that need a person are given in an interactive terminal.",
      "Um contrato lista os critérios de uma mudança e o teste que prova cada um. Um agente que só afirma que o teste passou não recebe um “pronto”. Aprovações que dependem de uma pessoa são dadas em um terminal interativo.") },
    { scene: "questions", name: t("Keeps open questions open", "Não deixa pergunta sem resposta"), text: t(
      "Start from a written spec and note what still needs an answer. The change is not ready while a question is open, and the answer stays recorded with its reason.",
      "Comece por uma especificação escrita e anote o que ainda precisa de resposta. A mudança não fica pronta com uma pergunta aberta, e a resposta fica registrada com o motivo.") },
    { scene: "outcomes", name: t("Shows how each change ended", "Mostra como cada mudança terminou"), text: t(
      "Record whether a change was accepted, rejected, reverted or caused an incident. In time you see how often a “ready” held up.",
      "Registre se uma mudança foi aceita, recusada, desfeita ou causou um incidente. Com o tempo, você vê quantas vezes um “pronto” se confirmou.") },
    { scene: "session", name: t("Picks up where the last session stopped", "Retoma de onde a última sessão parou"), text: t(
      "End a session with a short summary. The next one, in the same agent or another, starts from the handoff, the open changes and the checks that still hold.",
      "Encerre a sessão com um resumo curto. A próxima, no mesmo agente ou em outro, começa pela passagem de turno, pelas mudanças abertas e pelos testes que ainda valem.") },
    { scene: "memory", name: t("Remembers decisions, and doubts old ones", "Lembra decisões e desconfia das antigas"), text: t(
      "Link a decision to a file. When that file changes, the memory comes back marked as stale, so nobody relies on it without looking.",
      "Ligue uma decisão a um arquivo. Quando ele muda, a memória volta marcada como desatualizada, e ninguém confia nela sem conferir.") },
    { scene: "read", name: t("Finds the line that matters in a big file", "Acha a linha que importa em um arquivo grande"), text: t(
      "Give a file and a question. The agent gets the relevant lines and their numbers instead of the whole file, and can still ask for all of it.",
      "Informe um arquivo e uma pergunta. O agente recebe as linhas relevantes, numeradas, em vez do arquivo inteiro, e ainda pode pedir tudo.") },
    { scene: "secrets", name: t("Hides secrets in the output", "Oculta segredos na saída"), text: t(
      "Known token and key formats are masked before the agent sees the output. The original log stays on your computer.",
      "Formatos conhecidos de tokens e chaves são ocultados antes de o agente ver a saída. O registro original fica no seu computador.") },
    { scene: "hooks", name: t("Stops risky commands in Claude Code", "Barra comandos arriscados no Claude Code"), text: t(
      "Optional hooks refuse forced deletions, sudo and git push, and leave the decision to you.",
      "Hooks opcionais recusam exclusões forçadas, sudo e git push, e deixam a decisão com você.") },
    { scene: "deps", name: t("Reads the docs of the version you have", "Lê a documentação da versão que você tem"), text: t(
      "It finds the documentation and types inside the installed package, offline. Agents often remember a different version. This is still experimental and covers npm and Python.",
      "Ele encontra a documentação e os tipos dentro do pacote instalado, sem internet. Agentes costumam lembrar de outra versão. Ainda é experimental e cobre npm e Python.") },
    { scene: "mcp", name: t("Connects through MCP", "Conecta por MCP"), text: t(
      "A local server offers the same facts as typed tools. It has no tool that runs shell commands, and logs stay masked.",
      "Um servidor local oferece os mesmos fatos como ferramentas tipadas. Nenhuma delas executa comandos, e os registros continuam ocultados.") }
  ]
};

export const start = {
  title: t("Three steps to start", "Três passos para começar"),
  node: t("You need Node.js 22 or newer.", "Você precisa do Node.js 22 ou mais novo."),
  host: t("Your agent", "Seu agente"),
  install: t("Install it", "Instale"),
  init: t("Prepare your project", "Prepare o projeto"),
  initText: t("Run this in the root of the repository. It creates one folder, .soturail, and changes no other file.", "Rode na raiz do repositório. Cria uma pasta, .soturail, e não muda nenhum outro arquivo."),
  skills: t("Give your agent the Skills", "Dê as Skills ao seu agente"),
  skillsText: t("They are installed in {dir}.", "Elas são instaladas em {dir}."),
  then: t("Then talk to the agent normally:", "Depois, converse com o agente normalmente:"),
  say: t("“Review this change, and only call it ready if the evidence is current.”", "“Revise esta mudança e só diga que está pronta se a evidência for atual.”"),
  hosts: [
    { id: "claude", name: "Claude Code", dir: ".claude/skills" },
    { id: "codex", name: "Codex", dir: ".agents/skills" },
    { id: "cursor", name: "Cursor", dir: ".agents/skills" },
    { id: "gemini", name: "Gemini CLI", dir: ".agents/skills" }
  ]
};

export const skills = {
  title: t("The Skills it brings", "As Skills que ele traz"),
  lead: t("The agent chooses among them by the task. You do not have to call them.", "O agente escolhe entre elas conforme a tarefa. Você não precisa chamá-las."),
  /** A Skill that is not here shows the description of its SKILL.md. */
  purpose: {
    "soturail-core": t("The base workflow: look, choose, act, verify.", "O fluxo básico: olhar, escolher, agir, verificar."),
    "soturail-change": t("Plan a change, make it, and prove it with recorded checks.", "Planejar uma mudança, fazê-la e prová-la com testes registrados."),
    "soturail-debug": t("Reproduce a failure, find the cause, and confirm the fix with the same check.", "Reproduzir uma falha, achar a causa e confirmar a correção com o mesmo teste."),
    "soturail-review": t("Review a change against its contract and its evidence.", "Revisar uma mudança contra o contrato e a evidência dela."),
    "soturail-security": t("Extra care for logins, secrets, permissions and dependencies.", "Cuidado extra com login, segredos, permissões e dependências."),
    "soturail-research": t("Answer a question with sources, and keep facts apart from guesses.", "Responder uma pergunta com fontes e separar fatos de suposições."),
    "soturail-knowledge": t("Turn project documents into knowledge that points to its source.", "Transformar documentos do projeto em conhecimento que aponta para a fonte."),
    "soturail-release": t("Qualify a release, and publish only after your approval.", "Preparar um lançamento e só publicar depois da sua aprovação.")
  }
};

export const commands = {
  title: t("Every command", "Todos os comandos"),
  lead: t("Your agent uses these for you. They are also there for people, CI and diagnostics.", "O agente usa estes comandos por você. Eles também servem para pessoas, CI e diagnóstico."),
  search: t("Search commands", "Buscar comandos"),
  key: t("Press {key} to search", "Aperte {key} para buscar"),
  count: t("{n} commands", "{n} comandos"),
  one: t("1 command", "1 comando"),
  none: t("No command matches. Try a shorter word.", "Nenhum comando corresponde. Tente uma palavra mais curta."),
  options: t("Options", "Opções"),
  sub: t("Subcommands", "Subcomandos"),
  noOptions: t("No options.", "Sem opções."),
  groups: [
    { name: t("Prove and decide", "Provar e decidir"), commands: ["run", "expand", "contract", "evidence", "policy", "governance", "release"] },
    { name: t("Keep context", "Manter o contexto"), commands: ["status", "read", "index", "context", "memory", "knowledge", "deps", "session", "handoff", "feature", "workflow", "spec", "diagram", "ingest", "rules", "candidates"] },
    { name: t("Connect agents", "Conectar agentes"), commands: ["init", "skills", "agents", "hooks", "mcp", "capabilities"] }
  ],
  rest: t("Inspect and measure", "Inspecionar e medir"),
  /** Translation of the CLI description. Used only while the English text is still the one in the CLI. */
  pt: {
    init: ["Create a minimal, non-destructive .soturail workspace.", "Cria a pasta .soturail, sem alterar o que já existe."],
    agents: ["Export and install safe agent integration profiles.", "Exporta e instala perfis de integração com agentes."],
    capabilities: ["Inspect the canonical capability and tool registry.", "Mostra o registro de capacidades e ferramentas."],
    candidates: ["Record and list Semantic Worker candidate artifacts (never verified by recording).", "Registra e lista o que o agente deduziu. Registrar não torna verificado."],
    contract: ["Create, revise, attest and verify change contracts.", "Cria, revisa, atesta e verifica contratos de mudança."],
    index: ["Scan the repository and write a Heuristic Repo Map.", "Varre o repositório e escreve um mapa aproximado dele."],
    read: ["Read a file progressively with line prefixes.", "Lê um arquivo aos poucos, com o número das linhas."],
    run: ["Run a command through the safe tee-stream runner.", "Roda um comando e registra a saída completa."],
    bench: ["Run reproducible local SotuRail benchmarks.", "Roda medições de desempenho reproduzíveis."],
    context: ["Build cache-friendly prompt/context packs.", "Monta pacotes de contexto para o agente."],
    dashboard: ["Build and inspect a static local SotuRail dashboard.", "Gera e abre um painel local estático."],
    dedupe: ["Inspect cross-call output dedupe state.", "Mostra as saídas repetidas entre chamadas."],
    deps: ["Facts about dependencies. Offline, except `deps fetch`.", "Fatos sobre dependências. Sem internet, exceto `deps fetch`."],
    diagram: ["Manage local Diagram Rail visual contracts.", "Gerencia diagramas do projeto e os valida."],
    eval: ["Run deterministic local SotuRail evaluation fixtures.", "Roda avaliações locais e determinísticas."],
    evidence: ["Collect source-backed local evidence and provenance.", "Reúne evidência local com a origem de cada item."],
    expand: ["Print the original raw log for a raw_id.", "Mostra o registro completo de uma execução."],
    fs: ["Record filesystem evidence for local workflows.", "Registra o que mudou nos arquivos."],
    format: ["Compress verbose AI or documentation output into task-oriented modes.", "Encurta textos longos conforme a tarefa."],
    feature: ["Manage the local feature lifecycle list.", "Gerencia a lista de funcionalidades em andamento."],
    harness: ["Record local harness failures and acceptance contracts.", "Registra falhas do ambiente do agente e critérios de aceite."],
    handoff: ["Generate safe local session handoffs.", "Gera a passagem de turno entre sessões."],
    hooks: ["Install or inspect agent hook and prompt-only integrations.", "Instala ou confere os hooks do agente."],
    governance: ["Evaluate deterministic authority provider boundaries.", "Avalia se uma ação está autorizada."],
    ingest: ["Ingest Markdown, TXT, JSON or YAML into structured local rules.", "Transforma documentos em regras estruturadas."],
    knowledge: ["Compile deterministic local source-backed knowledge packs.", "Compila documentos em conhecimento ligado à fonte."],
    spec: ["Manage Spec-Driven Development artifacts.", "Gerencia especificações do projeto."],
    memory: ["Manage local Git-linked memory records.", "Gerencia memórias ligadas aos arquivos do projeto."],
    mcp: ["Expose local SotuRail context through an MCP-compatible stdio server.", "Oferece o SotuRail por um servidor MCP local."],
    native: ["Inspect the optional Rust native reducer engine.", "Mostra o acelerador opcional em Rust."],
    policy: ["Inspect local safety policy and approval queue.", "Mostra a política de segurança e a fila de aprovações."],
    raw: ["Inspect and manage local raw-log sensitivity and retention.", "Gerencia os registros completos e por quanto tempo ficam."],
    report: ["Build local SotuRail reports for humans, CI and agents.", "Gera relatórios para pessoas, CI e agentes."],
    rules: ["List, validate and export extracted SotuRail rules.", "Lista, valida e exporta regras extraídas."],
    release: ["Run local release reliability checks and release-note helpers.", "Confere um lançamento e ajuda com as notas."],
    self: ["Run SotuRail's self-dogfooding workflow.", "Roda as verificações do SotuRail sobre ele mesmo."],
    session: ["Manage local harness lifecycle sessions.", "Inicia e encerra sessões de trabalho."],
    skills: ["Create, validate, export and route portable Agent Skills.", "Cria, valida, exporta e indica Skills."],
    status: ["Build a unified local SotuRail status model.", "Mostra o estado do projeto e os testes que ainda valem."],
    doctor: ["Check SotuRail local health.", "Confere se a instalação está saudável."],
    stats: ["Print honest local metrics from raw and metrics manifests.", "Mostra métricas locais das execuções."],
    validate: ["Validate local structured payloads before agent handoff.", "Valida dados estruturados antes de passá-los ao agente."],
    workflow: ["Manage safe local Workflow Rail tasks.", "Gerencia tarefas com plano, execução e verificação."]
  }
};

export const limits = {
  title: t("What it does not do", "O que ele não faz"),
  items: [
    { name: t("It does not make agents better at the task.", "Não deixa os agentes melhores na tarefa."), text: t(
      "We measured it. On the larger tasks, agents without SotuRail solved 40 of 40 runs, so there was nothing to gain, and the Skills cost extra tokens. What you get is a verdict that does not depend on the agent’s word.",
      "Nós medimos. Nas tarefas maiores, os agentes sem o SotuRail resolveram 40 de 40 execuções: não havia o que ganhar, e as Skills custam tokens a mais. O que você ganha é um veredito que não depende da palavra do agente."),
      link: { label: t("Read the measurements", "Ler as medições"), href: "docs/audits/2026-12-24-evolution-ledger.md" } },
    { name: t("It is a guardrail, not a sandbox.", "É uma proteção, não um isolamento."), text: t(
      "It limits paths and masks logs, but isolating processes and protecting credentials is still the job of your agent and your system.",
      "Ele limita caminhos e oculta segredos nos registros, mas isolar processos e proteger credenciais continua sendo tarefa do agente e do sistema."),
      link: { label: t("Read the threat model", "Ler o modelo de ameaças"), href: "docs/security/threat-model.md" } },
    { name: t("Whoever can write to its records can forge them.", "Quem pode escrever nos registros pode forjá-los."), text: t(
      "Evidence is a set of local files in .soturail. It protects you from mistakes and careless claims, not from someone who wants to cheat.",
      "A evidência são arquivos locais em .soturail. Ela protege contra erros e afirmações apressadas, não contra quem quer trapacear.") },
    { name: t("It does not prove how production behaves.", "Não prova o comportamento em produção."), text: t(
      "A recorded check proves that the check passed on that code. Nothing more.",
      "Um teste registrado prova que aquele teste passou naquele código. Nada além disso.") }
  ]
};

export const news = {
  title: t("What changed", "O que mudou"),
  released: t("Version {version}, {date}", "Versão {version}, {date}"),
  upcoming: t("Coming in the next version", "Na próxima versão"),
  upcomingText: t("Already on the main branch, not on npm yet.", "Já está no ramo principal, ainda não está no npm."),
  all: t("See every version", "Ver todas as versões"),
  english: t("", "As notas de versão são escritas em inglês.")
};

export const footer = {
  docs: t("Documentation", "Documentação"),
  roadmap: t("Roadmap", "Planos"),
  security: t("Report a vulnerability", "Relatar uma vulnerabilidade"),
  npm: t("npm package", "Pacote no npm"),
  license: t("Apache-2.0 license", "Licença Apache-2.0"),
  built: t("Generated from commit {commit} on {date}.", "Gerado do commit {commit} em {date}.")
};
