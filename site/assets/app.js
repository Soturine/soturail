const $ = (selector, root = document) => root.querySelector(selector);
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, calm ? 0 : ms));

// ---- The signal. Same rule as the tool: the last run counts only for the code it ran on. ----
const demo = $(".demo");
if (demo) {
  const START = { op: "-", rate: 10 };
  const code = { ...START };
  let last = null;
  let drawing = 0;
  let touched = false;
  let running = false;

  const source = () => `export function total(sum) {\n  return sum ${code.op} sum * ${(code.rate / 100).toFixed(2)};\n}\n`;
  const passes = () => Math.abs(100 + (code.op === "-" ? -1 : 1) * code.rate - 90) < 1e-9;
  const fingerprint = async () => {
    const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(source()));
    return [...new Uint8Array(bytes)].slice(0, 4).map((byte) => byte.toString(16).padStart(2, "0")).join("");
  };

  async function draw() {
    const turn = ++drawing;
    const hash = await fingerprint();
    if (turn !== drawing) return;
    const text = demo.dataset;
    const current = last?.hash === hash;
    const ready = current && last.pass;
    demo.dataset.state = ready ? "clear" : "stop";
    $("#op").textContent = code.op === "-" ? "−" : "+";
    $("#rate").textContent = (code.rate / 100).toFixed(2);
    $("#less").disabled = code.rate <= 5;
    $("#more").disabled = code.rate >= 50;
    $("#undo").disabled = code.op === START.op && code.rate === START.rate;
    const cell = $("#hash");
    if (cell.textContent !== hash) {
      cell.textContent = hash;
      if (!calm) cell.animate([{ backgroundColor: "var(--fox)", color: "var(--night)" }, { backgroundColor: "transparent" }], 900);
    }
    $("#last").textContent = last ? (last.pass ? text.passed : text.failed).replace("{hash}", last.hash) : text.never;
    $("#last").classList.toggle("old", Boolean(last) && !current);
    $("#signal-state").textContent = ready ? text.ready : text.notReady;
    $("#why").textContent = !last ? text.whyNever : !current ? text.whyStale : last.pass ? text.whyReady : text.whyFailed;
    $("#run").classList.toggle("wanted", !current);
  }

  async function run() {
    if (running) return;
    running = true;
    const button = $("#run");
    button.setAttribute("aria-busy", "true");
    button.textContent = demo.dataset.running;
    const result = { hash: await fingerprint(), pass: passes() };
    await wait(650);
    last = result;
    button.removeAttribute("aria-busy");
    button.textContent = demo.dataset.run;
    running = false;
    await draw();
  }

  const act = (id, change) => $(id).addEventListener("click", () => {
    touched = true;
    change();
    draw();
  });
  act("#op", () => { code.op = code.op === "-" ? "+" : "-"; });
  act("#less", () => { code.rate -= 5; });
  act("#more", () => { code.rate += 5; });
  act("#undo", () => { Object.assign(code, START); });
  $("#run").addEventListener("click", () => { touched = true; run(); });

  // One opening scene: the test passes, the signal clears, somebody edits the code, the signal drops.
  (async () => {
    last = { hash: await fingerprint(), pass: true };
    await wait(700);
    await draw();
    await wait(2600);
    if (touched) return;
    code.rate = 15;
    await draw();
  })();
}

// ---- Copy buttons ----
for (const button of document.querySelectorAll(".copy")) {
  const label = button.textContent;
  let timer;
  button.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(button.dataset.copy);
    } catch {
      getSelection().selectAllChildren(button.previousElementSibling);
      return;
    }
    button.textContent = button.dataset.done;
    button.classList.add("done");
    clearTimeout(timer);
    timer = setTimeout(() => { button.textContent = label; button.classList.remove("done"); }, 1800);
  });
}

// ---- Command search ----
const find = $(".find");
if (find) {
  find.hidden = false;
  const input = $("input", find);
  const output = $("output", find);
  const plain = (text) => text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
  const rows = [...document.querySelectorAll(".command")].map((row) => ({ row, text: plain(row.dataset.find) }));
  input.addEventListener("input", () => {
    const words = plain(input.value).replace(/^\s*soturail\s+/, "").split(/\s+/).filter(Boolean);
    let shown = 0;
    for (const { row, text } of rows) {
      row.hidden = !words.every((word) => text.includes(word));
      if (!row.hidden) shown++;
    }
    for (const group of document.querySelectorAll(".group")) group.hidden = !$(".command:not([hidden])", group);
    output.textContent = shown === 0 ? output.dataset.none : shown === 1 ? output.dataset.one : output.dataset.many.replace("{n}", shown);
  });
}
