// Builds the site into site/dist, without dependencies: node site/build.mjs (after npm run build).
// It fails when the site cites a command or an option that the CLI does not have, or when a scene of captures.mjs
// no longer behaves as the text says.
import { execFileSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { captureScenes } from "./captures.mjs";
import * as c from "./content.mjs";

const site = path.dirname(fileURLToPath(import.meta.url));
const repo = path.dirname(site);
const out = path.join(site, "dist");
const GITHUB = "https://github.com/Soturine/soturail";
const URL_ROOT = "https://soturine.github.io/soturail/";
const read = (file) => readFileSync(path.join(repo, file), "utf8").replace(/\r/g, "");

const { version, engines } = JSON.parse(read("package.json"));
const cliFile = path.join(repo, "dist", "cli.js");
if (!existsSync(cliFile)) throw new Error("Run npm run build first: the site takes the commands from dist/cli.js.");
const program = await (await import(pathToFileURL(cliFile).href)).buildProgram();
const commit = execFileSync("git", ["rev-parse", "--short=7", "HEAD"], { cwd: repo, encoding: "utf8" }).trim();
const today = new Date();

if (!engines.node.includes("22") || !c.start.node.en.includes("22")) throw new Error(`site/content.mjs names another Node.js version than package.json (${engines.node}).`);

const esc = (text) => String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const fill = (text, values) => text.replace(/\{(\w+)\}/g, (_, key) => values[key]);

// ---- facts from the repository ----

const skillList = readdirSync(path.join(repo, "skills"), { withFileTypes: true }).filter((entry) => entry.isDirectory()).map(({ name }) => ({
  name,
  description: JSON.parse(/^description:\s*(".*")\s*$/m.exec(read(`skills/${name}/SKILL.md`))?.[1] ?? '""')
}));

/** Releases of the changelog: { version, date, groups: [{ name, items }] }. */
function releases() {
  return read("CHANGELOG.md").split(/^## \[/m).slice(1).map((part) => {
    const [, name, date] = /^([^\]]+)\](?: - (\S+))?/.exec(part);
    const groups = part.split(/^### /m).slice(1).map((group) => ({
      name: group.split("\n")[0].trim(),
      items: group.split("\n").filter((line) => line.startsWith("- ")).map((line) => line.slice(2))
    })).filter((group) => group.items.length);
    return { name, date, groups };
  });
}

/** Checks a cited command line against the CLI: the command, its subcommands and its options. */
function checkCited(line) {
  const words = line.split(/\s+/).slice(1);
  let command = program;
  while (words.length && command.commands.length) {
    if (words[0].startsWith("-")) break;
    const next = command.commands.find((item) => item.name() === words[0] || item.aliases().includes(words[0]));
    if (!next) throw new Error(`The site cites "${line}", but the CLI has no "${words[0]}".`);
    command = next;
    words.shift();
  }
  for (const word of words.filter((item) => item.startsWith("--"))) {
    if (word === "--") break;
    if (!command.options.some((option) => option.long === word)) throw new Error(`The site cites "${line}", but the CLI has no ${word} there.`);
  }
  return line;
}

const known = new Set(program.commands.map((command) => command.name()));
for (const name of [...c.commands.groups.flatMap((group) => group.commands), ...Object.keys(c.commands.pt)]) {
  if (!known.has(name)) throw new Error(`site/content.mjs has "${name}", which the CLI no longer has.`);
}
for (const name of Object.keys(c.skills.purpose)) {
  if (!skillList.some((skill) => skill.name === name)) throw new Error(`site/content.mjs has the Skill "${name}", which is not in skills/.`);
}
const untranslated = program.commands.filter((command) => c.commands.pt[command.name()]?.[0] !== command.description()).map((command) => command.name());
if (untranslated.length) process.stdout.write(`In English on the Portuguese page, until site/content.mjs has the translation: ${untranslated.join(", ")}\n`);

const scenes = captureScenes(repo);
const [upcoming, ...published] = releases()[0].name === "Unreleased" ? releases() : [null, ...releases()];

// ---- pages ----

const md = (text, l) => esc(text)
  .replace(/`([^`]+)`/g, "<code>$1</code>")
  .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
  .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, href) => `<a href="${/^https?:/.test(href) ? href : `${GITHUB}/blob/main/${href}`}">${label}</a>`);

const copyable = (command, l) => `<div class="cmd"><code>${command.split(" ").map((word) => `<span>${esc(word)}</span>`).join(" ")}</code><button type="button" class="copy" data-copy="${esc(command)}" data-done="${c.hero.copied[l]}">${c.hero.copy[l]}</button></div>`;

const terminal = (steps, l) => `<div class="term" tabindex="0" role="group" lang="en">${steps.map((step) => {
  if (step.edit) return `<p class="edit" lang="${l === "pt" ? "pt-BR" : "en"}">${fill(c.uses.edited[l], { file: step.edit })}</p>`;
  const head = step.agent ? `<p class="edit" lang="${l === "pt" ? "pt-BR" : "en"}">${c.uses.agentRuns[l]}</p><pre class="in">${esc(step.agent)}</pre>` : `<pre class="in">${esc(checkCited(step.cmd)).replace(/--[\w-]+/g, "<span>$&</span>")}</pre>`;
  const body = esc(step.out)
    .replace(/^(.*(?:\[stale\]|STALE|ran before the last change|not-ready|blocked this command).*)$/gm, '<span class="bad">$1</span>')
    .replace(/^(.*(?:&quot;ready&quot;|passed on the current files|result: pass|: matched|✔).*)$/gm, '<span class="good">$1</span>')
    .replace("[REDACTED]", "<mark>[REDACTED]</mark>").replace(/^(.*ERROR.*)$/m, "<mark>$1</mark>");
  return `${head}<pre>${body}</pre>`;
}).join("")}</div>`;

const signal = (l) => `<svg class="signal" viewBox="0 0 200 700" preserveAspectRatio="xMidYMin slice" role="img" aria-labelledby="signal-state">
  <g class="post"><path d="M120 60v620"/><path d="M96 694h48M104 680h32"/><path d="M132 220v456${Array.from({ length: 15 }, (_, i) => `M132 ${240 + i * 30}h-12`).join("")}"/></g>
  <path class="finial" d="M120 14l9 22a12 12 0 1 1-18 0z"/>
  <circle class="lamp" cx="158" cy="104" r="17"/>
  <g class="arm"><path class="blade" d="M120 88H14v32h106z"/><path class="band" d="M32 88h16v32H32z"/>
    <path class="plate" d="M112 80h38a26 26 0 0 1 26 26v0a26 26 0 0 1-26 24h-38z"/>
    <circle class="lens red" cx="158" cy="104" r="13"/><circle class="lens green" cx="146.900" cy="77.100" r="13"/><circle class="pivot" cx="120" cy="104" r="7"/></g>
</svg>`;

const demo = (l) => {
  const d = c.demo;
  const data = ["passed", "failed", "never", "run", "running", "ready", "notReady", "whyReady", "whyStale", "whyFailed", "whyNever"].map((key) => `data-${key.replace(/[A-Z]/g, (x) => `-${x.toLowerCase()}`)}="${esc(d[key][l])}"`).join(" ");
  return `<div class="demo" data-state="stop" ${data}>
  <section class="bench" aria-label="${d.label[l]}">
    <p class="try">${d.label[l]}</p>
    <div class="code"><p class="file">src/cart.mjs</p>
<div class="src"><div>export function total(sum) {</div><div class="live">  return sum <button type="button" id="op" aria-label="${d.op[l]}">-</button> sum * <span class="rate"><button type="button" id="less" aria-label="${d.less[l]}">−</button><output id="rate">0.15</output><button type="button" id="more" aria-label="${d.more[l]}">+</button></span>;</div><div>}</div></div>
      <p class="test">${d.test[l]}</p></div>
    <dl class="facts"><div><dt>${d.state[l]}</dt><dd id="hash" class="hash">…</dd></div><div><dt>${d.last[l]}</dt><dd id="last">…</dd></div></dl>
    <p class="acts"><button type="button" id="run" class="main">${d.run[l]}</button><button type="button" id="undo" class="plain">${d.undo[l]}</button></p>
    <div class="says"><div class="agent"><p class="who">${d.agent[l]}</p><p>${d.claim[l]}</p></div>
      <div class="rail" aria-live="polite"><p class="who">${d.rail[l]}</p><p><strong id="signal-state">${d.notReady[l]}</strong> <span id="why">${d.whyStale[l]}</span></p></div></div>
  </section>
  ${signal(l)}
</div>`;
};

const how = (l) => `<section class="how" id="how"><div class="wrap">
  <h2>${c.how.title[l]}</h2><p class="lead">${c.how.lead[l]} <span class="wide">${c.how.choose[l]}</span></p>
  <div class="route"><div class="line" aria-hidden="true"><svg class="train" viewBox="0 0 128 112"><use href="${l === "pt" ? "../" : ""}assets/fox.svg#fox"/></svg></div>
  ${c.how.stops.map((stop, i) => `<div class="stop"><input type="radio" name="stop" id="stop${i}"${i === 3 ? " checked" : ""}><label for="stop${i}">${stop.name[l]}</label><p>${stop.text[l]}</p></div>`).join("\n  ")}
  </div></div></section>`;

const uses = (l) => `<section class="uses wrap" id="uses"><h2>${c.uses.title[l]}</h2><p class="lead">${c.uses.lead[l]}</p>
  <div class="table">${c.uses.items.map((item, i) => {
    if (!scenes[item.scene]) throw new Error(`captures.mjs has no scene "${item.scene}".`);
    return `<details name="uses"${i === 0 ? " open" : ""}><summary><h3>${item.name[l]}</h3></summary><div class="pair"><p>${item.text[l]}</p>${terminal(scenes[item.scene], l)}</div></details>`;
  }).join("\n")}</div></section>`;

const start = (l) => `<section class="start" id="start"><div class="wrap"><h2>${c.start.title[l]}</h2>
  <fieldset class="hosts"><legend>${c.start.host[l]}</legend>${c.start.hosts.map((host, i) => `<label><input type="radio" name="host" value="${host.id}"${i === 0 ? " checked" : ""}><span>${host.name}</span></label>`).join("")}</fieldset>
  <ol><li><h3>${c.start.install[l]}</h3><p>${c.start.node[l]}</p>${copyable("npm install -g soturail", l)}</li>
  <li><h3>${c.start.init[l]}</h3><p>${c.start.initText[l]}</p>${copyable(checkCited("soturail init"), l)}</li>
  <li><h3>${c.start.skills[l]}</h3>${c.start.hosts.map((host) => `<div class="for" data-host="${host.id}"><p>${fill(c.start.skillsText[l], { dir: `<code>${host.dir}</code>` })}</p>${copyable(checkCited(`soturail skills export --target ${host.id} --layout portable --install`), l)}</div>`).join("")}</li></ol>
  <p class="then">${c.start.then[l]} <q>${c.start.say[l].replace(/[“”]/g, "")}</q></p></div></section>`;

const skillSection = (l) => `<section class="skills wrap"><h2>${c.skills.title[l]}</h2><p class="lead">${c.skills.lead[l]}</p><dl>${skillList.map(({ name, description }) => {
  const purpose = c.skills.purpose[name]?.[l];
  return `<div><dt>${name}</dt><dd${purpose ? "" : ' lang="en"'}>${esc(purpose ?? description)}</dd></div>`;
}).join("")}</dl></section>`;

const commandRow = (command, l) => {
  const [english, portuguese] = c.commands.pt[command.name()] ?? [];
  const translated = l === "en" || english === command.description();
  const text = l === "pt" && translated ? portuguese : command.description();
  const code = (value) => esc(value).replace(/`([^`]+)`/g, "<code>$1</code>");
  const list = (title, rows) => rows.length ? `<h4>${title}</h4><dl lang="en">${rows.map(([name, about]) => `<div><dt>${esc(name)}</dt><dd>${esc(about)}</dd></div>`).join("")}</dl>` : "";
  const subs = command.commands.filter((item) => item.name() !== "help").map((item) => [`${item.name()} ${item.usage().replace(/\[(options|command)\] ?/g, "")}`.trim(), item.description()]);
  const options = command.options.filter((option) => !option.hidden).map((option) => [option.flags, option.description]);
  return `<details class="command" data-find="${esc([command.name(), command.description(), text, ...subs.flat()].join(" ").toLowerCase())}"><summary><code>${command.name()}</code><span${translated ? "" : ' lang="en"'}>${code(text)}</span></summary><div class="inside">${list(c.commands.sub[l], subs)}${list(c.commands.options[l], options)}${subs.length + options.length ? "" : `<p>${c.commands.noOptions[l]}</p>`}</div></details>`;
};

const commands = (l) => {
  const placed = new Set(c.commands.groups.flatMap((group) => group.commands));
  const byName = (name) => program.commands.find((command) => command.name() === name);
  const groups = [...c.commands.groups.map((group) => ({ name: group.name, list: group.commands.map(byName) })), { name: c.commands.rest, list: program.commands.filter((command) => !placed.has(command.name())) }];
  return `<section class="commands wrap" id="commands"><h2>${c.commands.title[l]}</h2><p class="lead">${c.commands.lead[l]}</p>
  <div class="find" hidden><label for="q">${c.commands.search[l]}</label><input id="q" type="search" autocomplete="off" spellcheck="false"><output for="q" data-many="${c.commands.count[l]}" data-one="${c.commands.one[l]}" data-none="${c.commands.none[l]}">${fill(c.commands.count[l], { n: program.commands.length })}</output></div>
  ${groups.map((group) => `<div class="group"><h3>${group.name[l]}</h3><div>${group.list.map((command) => commandRow(command, l)).join("")}</div></div>`).join("\n  ")}</section>`;
};

const limits = (l) => `<section class="limits" id="limits"><div class="wrap"><h2>${c.limits.title[l]}</h2><div class="list">${c.limits.items.map((item) => {
  if (item.link && !existsSync(path.join(repo, item.link.href))) throw new Error(`The site links to ${item.link.href}, which does not exist.`);
  return `<div><h3>${item.name[l]}</h3><p>${item.text[l]}${item.link ? ` <a href="${GITHUB}/blob/main/${item.link.href}">${item.link.label[l]}</a>.` : ""}</p></div>`;
}).join("")}</div></div></section>`;

const date = (value, l) => new Intl.DateTimeFormat(l === "pt" ? "pt-BR" : "en-US", { dateStyle: "long", timeZone: "UTC" }).format(value);
const notes = (release) => `<div class="notes" lang="en">${release.groups.map((group) => `<h4>${esc(group.name)}</h4><ul>${group.items.map((item) => `<li>${md(item)}</li>`).join("")}</ul>`).join("")}</div>`;
const news = (l) => {
  const latest = published[0];
  return `<section class="news wrap" id="news"><h2>${c.news.title[l]}</h2>${c.news.english[l] ? `<p class="lead">${c.news.english[l]}</p>` : ""}
  <div class="table"><details><summary><h3>${fill(c.news.released[l], { version: latest.name, date: date(new Date(latest.date), l) })}</h3></summary>${notes(latest)}</details>
  ${upcoming?.groups.length ? `<details><summary><h3>${c.news.upcoming[l]}</h3><p>${c.news.upcomingText[l]}</p></summary>${notes(upcoming)}</details>` : ""}</div>
  <p><a href="${GITHUB}/blob/main/CHANGELOG.md">${c.news.all[l]}</a></p></section>`;
};

function page(l) {
  const up = l === "pt" ? "../" : "";
  const here = l === "pt" ? `${URL_ROOT}pt/` : URL_ROOT;
  const sections = [["how", c.nav.how], ["uses", c.nav.uses], ["start", c.nav.start], ["commands", c.nav.commands], ["limits", c.nav.limits]];
  return `<!doctype html>
<html lang="${l === "pt" ? "pt-BR" : "en"}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'self'; script-src 'self'; font-src 'self'; img-src 'self'; base-uri 'none'; form-action 'none'">
<title>${esc(c.meta.title[l])}</title>
<meta name="description" content="${esc(c.meta.description[l])}">
<link rel="canonical" href="${here}">
<link rel="alternate" hreflang="en" href="${URL_ROOT}">
<link rel="alternate" hreflang="pt-BR" href="${URL_ROOT}pt/">
<link rel="alternate" hreflang="x-default" href="${URL_ROOT}">
<meta property="og:type" content="website">
<meta property="og:url" content="${here}">
<meta property="og:title" content="${esc(c.meta.title[l])}">
<meta property="og:description" content="${esc(c.meta.description[l])}">
<meta property="og:image" content="${URL_ROOT}assets/card.png">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#d3e2da" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#0e2135" media="(prefers-color-scheme: dark)">
<link rel="icon" href="${up}assets/icon.svg" type="image/svg+xml">
<link rel="preload" href="${up}assets/fonts/big-shoulders.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${up}assets/style.css?${commit}">
<script src="${up}assets/app.js?${commit}" defer></script>
</head>
<body>
<a class="skip" href="#main">${c.nav.skip[l]}</a>
<header class="top"><div class="wrap">
  <a class="brand" href="#main"><svg viewBox="0 0 128 112" aria-hidden="true"><use href="${up}assets/fox.svg#fox"/></svg>SotuRail</a>
  <nav aria-label="${c.nav.label[l]}">${sections.map(([id, name]) => `<a href="#${id}">${name[l]}</a>`).join("")}</nav>
  <p><a href="${l === "pt" ? "../" : "pt/"}" hreflang="${l === "pt" ? "en" : "pt-BR"}" lang="${l === "pt" ? "en" : "pt-BR"}">${c.nav.other[l]}</a><a href="${GITHUB}">GitHub</a></p>
</div></header>
<main id="main">
<section class="hero"><div class="wrap">
  <div class="pitch"><h1>${c.hero.title[l]}</h1><p class="lead">${c.hero.lead[l]}</p>${copyable("npm install -g soturail", l)}<p class="beside">${c.hero.beside[l]}</p></div>
  ${demo(l)}
</div></section>
<section class="fit wrap"><h2>${c.fit.title[l]}</h2><ul>${c.fit.good.map((item) => `<li>${item[l]}</li>`).join("")}</ul><p><strong>${c.fit.badTitle[l]}</strong> ${c.fit.bad[l]}</p></section>
${how(l)}
${uses(l)}
${start(l)}
${skillSection(l)}
${commands(l)}
${limits(l)}
${news(l)}
</main>
<footer><div class="wrap"><p><a href="${GITHUB}">GitHub</a><a href="https://www.npmjs.com/package/soturail">${c.footer.npm[l]}</a><a href="${GITHUB}/blob/main/docs/README.md">${c.footer.docs[l]}</a><a href="${GITHUB}/blob/main/ROADMAP.md">${c.footer.roadmap[l]}</a><a href="${GITHUB}/blob/main/SECURITY.md">${c.footer.security[l]}</a><a href="${GITHUB}/blob/main/LICENSE">${c.footer.license[l]}</a></p>
<p class="built">SotuRail ${version}. ${fill(c.footer.built[l], { commit: `<a href="${GITHUB}/commit/${commit}">${commit}</a>`, date: date(today, l) })}</p></div></footer>
</body>
</html>
`;
}

rmSync(out, { recursive: true, force: true });
mkdirSync(path.join(out, "pt"), { recursive: true });
cpSync(path.join(site, "assets"), path.join(out, "assets"), { recursive: true });
for (const l of ["en", "pt"]) {
  const html = page(l);
  if (/undefined|\[object Object\]/.test(html)) throw new Error(`The ${l} page has a missing text.`);
  for (const [, id] of html.matchAll(/href="#([^"]+)"/g)) if (!html.includes(`id="${id}"`)) throw new Error(`The ${l} page links to #${id}, which does not exist.`);
  writeFileSync(path.join(out, l === "pt" ? "pt/index.html" : "index.html"), html);
}
writeFileSync(path.join(out, "robots.txt"), `User-agent: *\nAllow: /\nSitemap: ${URL_ROOT}sitemap.xml\n`);
writeFileSync(path.join(out, "sitemap.xml"), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${URL_ROOT}</loc></url><url><loc>${URL_ROOT}pt/</loc></url></urlset>\n`);
writeFileSync(path.join(out, ".nojekyll"), "");
process.stdout.write(`Site ${version} (${commit}) written to site/dist: ${program.commands.length} commands, ${skillList.length} Skills, ${Object.keys(scenes).length} scenes.\n`);
