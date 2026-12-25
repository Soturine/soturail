const $ = (selector, root = document) => root.querySelector(selector);
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, calm ? 0 : ms));

/** Changes a short text like the flaps of a station board: each place turns until its letter comes. */
const turning = new WeakMap();
function flap(cell, text, signs = "0123456789abcdef") {
  clearInterval(turning.get(cell));
  if (calm) { cell.textContent = text; return; }
  let frame = 0;
  const timer = setInterval(() => {
    frame++;
    const settled = Math.floor((frame - 4) / 1.5);
    cell.textContent = [...text].map((sign, i) => (i <= settled || sign === " " ? sign : signs[Math.floor(Math.random() * signs.length)])).join("");
    if (settled >= text.length - 1) clearInterval(timer);
  }, 38);
  turning.set(cell, timer);
}

// ---- The train of the hero. It waits before the post, and leaves when the arm goes up. ----
const dispatch = (() => {
  const train = $(".land .train");
  if (!train) return () => {};
  const wheels = [...train.querySelectorAll(".wheel")];
  let at = "away";
  let goal = "away";
  let moving = false;
  // On a small screen only the engine is left, at the right of the drawing.
  const box = () => ({ width: train.getBoundingClientRect().width, engine: getComputedStyle($(".cars", train)).display === "none" });
  const stop = () => {
    const { width } = box();
    const post = $(".signal .finial").getBoundingClientRect();
    return post.left - train.parentElement.getBoundingClientRect().left - width - 10;
  };
  const place = (x) => { train.style.transform = `translateX(${x}px)`; };
  async function go(from, to, duration, easing) {
    const turn = ((to - from) / (9 * (box().width / 452))) * (180 / Math.PI);
    for (const wheel of wheels) wheel.animate([{ transform: "rotate(0)" }, { transform: `rotate(${turn}deg)` }], { duration, easing });
    await train.animate([{ transform: `translateX(${from}px)` }, { transform: `translateX(${to}px)` }], { duration, easing, fill: "backwards" }).finished;
    place(to);
  }
  addEventListener("resize", () => { if (at === "waiting" && !moving) place(stop()); });
  return async (next) => {
    goal = next;
    if (moving) return;
    moving = true;
    train.style.visibility = "visible";
    while (goal !== at) {
      const target = goal;
      if (calm) { place(target === "waiting" ? stop() : -2000); at = target; continue; }
      if (target === "waiting") await go(-box().width - 20, stop(), 1700, "cubic-bezier(0.12, 0.62, 0.3, 1)");
      else await go(stop(), innerWidth + 20, 1700, "cubic-bezier(0.55, 0, 0.85, 0.6)");
      at = target;
    }
    moving = false;
  };
})();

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
    if (cell.dataset.hash !== hash) {
      cell.dataset.hash = hash;
      flap(cell, hash);
      if (!calm) cell.animate([{ backgroundColor: "var(--fox)", color: "var(--night)" }, { backgroundColor: "transparent" }], 900);
    }
    $("#last").textContent = last ? (last.pass ? text.passed : text.failed).replace("{hash}", last.hash) : text.never;
    $("#last").classList.toggle("old", Boolean(last) && !current);
    const verdict = $("#signal-state");
    const word = ready ? text.ready : text.notReady;
    if (verdict.textContent !== word) {
      verdict.textContent = word;
      if (!calm) verdict.animate([{ transform: "perspective(20rem) rotateX(88deg)" }, { transform: "perspective(20rem) rotateX(-14deg)", offset: 0.6 }, { transform: "none" }], { duration: 420, easing: "ease-out" });
    }
    dispatch(ready ? "gone" : "waiting");
    $("#why").textContent = !last ? text.whyNever : !current ? text.whyStale : last.pass ? text.whyReady : text.whyFailed;
    // One button stands out: the one that gets the train moving.
    const broken = current && !last.pass;
    $("#run").classList.toggle("wanted", !current && last !== null && passes());
    $("#undo").classList.toggle("wanted", broken || (!current && last !== null && !passes()));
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

  // One opening scene: the train waits, the test passes, the signal clears, somebody edits the code, the signal drops.
  (async () => {
    await draw();
    await wait(1900);
    if (touched) return;
    await run();
    await wait(4200);
    if (touched) return;
    code.rate = 15;
    await draw();
  })();
}

// ---- Where you are, in the menu ----
const nav = $(".top nav");
if (nav && "IntersectionObserver" in window) {
  const links = new Map([...nav.querySelectorAll("a")].map((link) => [link.hash.slice(1), link]));
  const mark = (link) => {
    for (const other of links.values()) other.toggleAttribute("aria-current", other === link);
    nav.style.setProperty("--w", link ? link.offsetWidth : 0);
    if (link) nav.style.setProperty("--x", `${link.offsetLeft}px`);
  };
  const seen = new Set();
  const watch = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) seen[isIntersecting ? "add" : "delete"](target.id);
    mark([...links.keys()].filter((id) => seen.has(id)).map((id) => links.get(id)).at(-1));
  }, { rootMargin: "-45% 0px -50% 0px" });
  for (const id of links.keys()) watch.observe(document.getElementById(id));
}

// ---- The route: the scroll drives the train, and each stop prints its line on the ticket ----
const how = $(".how");
if (how) {
  const route = $(".route", how);
  const ticket = $(".ticket", how);
  const stops = [...how.querySelectorAll(".stop input")];
  const room = matchMedia("(min-width: 68.01rem) and (min-height: 43rem)");
  const span = () => how.offsetHeight - innerHeight;
  const reach = (index) => { stops[index].checked = true; ticket.dataset.step = index; };
  let printed = false;
  let chosen = false;
  const follow = () => {
    if (!how.classList.contains("ride")) return;
    const share = Math.min(1, Math.max(0, -how.getBoundingClientRect().top / span()));
    // A little rest at both ends, so that the first and the last stop can be read.
    const at = Math.min(4, Math.max(0, (share - 0.06) / 0.86 * 4));
    route.style.setProperty("--at", at);
    if (Math.round(at) !== Number(ticket.dataset.step)) reach(Math.round(at));
  };
  const fit = () => {
    const ride = room.matches && !calm;
    how.classList.toggle("ride", ride);
    if (ride) { reach(0); follow(); } else route.style.removeProperty("--at");
  };
  stops.forEach((stop, index) => stop.addEventListener("change", () => {
    chosen = true;
    if (how.classList.contains("ride")) scrollTo({ top: scrollY + how.getBoundingClientRect().top + (0.06 + 0.86 * index / 4) * span(), behavior: "smooth" });
    else ticket.dataset.step = index;
  }));
  room.addEventListener("change", fit);
  addEventListener("scroll", follow, { passive: true });
  addEventListener("resize", follow);
  fit();
  // Without the ride, the ticket prints itself once when it comes into view.
  if (!calm && !how.classList.contains("ride")) {
    stops[0].checked = true;
    ticket.dataset.step = "";
    new IntersectionObserver(async ([entry], observer) => {
      if (!entry.isIntersecting || printed) return;
      printed = true;
      observer.disconnect();
      for (let step = 0; step < 5 && !chosen; step++) { reach(step); await wait(900); }
    }, { threshold: 0.5 }).observe(ticket);
  }
}

// ---- Terminals play what they show: the command word by word, then its output line by line ----
if (!calm) {
  const play = (term) => {
    for (const old of term.getAnimations({ subtree: true })) old.cancel();
    let at = 150;
    const show = (part, frames, options) => part.animate(frames, { fill: "backwards", delay: at, ...options });
    for (const part of term.children) {
      if (part.matches(".in")) {
        show(part, [{ opacity: 0 }, { opacity: 1 }], { duration: 1 });
        for (const word of part.children) { at += 65; show(word, [{ opacity: 0 }, { opacity: 1 }], { duration: 1 }); }
        at += 260;
      } else if (part.matches(".edit")) {
        show(part, [{ opacity: 0, transform: "translateX(-1rem)" }, { opacity: 1, transform: "none" }], { duration: 260, easing: "ease-out" });
        at += 620;
      } else {
        const lines = Math.max(1, Math.round(part.offsetHeight / parseFloat(getComputedStyle(part).lineHeight)));
        show(part, [{ clipPath: "inset(0 0 100% 0)" }, { clipPath: "inset(0)" }], { duration: lines * 70, easing: `steps(${lines})` });
        at += lines * 70 + 320;
      }
    }
  };
  for (const screen of document.querySelectorAll(".screen")) {
    const term = $(".term", screen);
    const button = $(".replay", screen);
    const row = screen.closest("details");
    let ready = !row.open;
    button.hidden = false;
    button.addEventListener("click", () => play(term));
    // A click on the terminal shows the rest at once.
    term.addEventListener("click", () => { for (const part of term.getAnimations({ subtree: true })) part.finish(); });
    row.addEventListener("toggle", () => { if (row.open && ready) play(term); });
    if (!ready) new IntersectionObserver(([entry], observer) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      ready = true;
      play(term);
    }, { threshold: 0.4 }).observe(term);
  }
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
    button.closest(".start li")?.classList.add("did");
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
  addEventListener("keydown", (event) => {
    if (event.key !== "/" || event.ctrlKey || event.metaKey || event.altKey || event.target.closest("input")) return;
    event.preventDefault();
    input.focus();
    input.select();
  });
  input.addEventListener("input", () => {
    const words = plain(input.value).replace(/^\s*soturail\s+/, "").split(/\s+/).filter(Boolean);
    let shown = 0;
    for (const { row, text } of rows) {
      row.hidden = !words.every((word) => text.includes(word));
      if (!row.hidden) shown++;
    }
    for (const group of document.querySelectorAll(".group")) group.hidden = !$(".command:not([hidden])", group);
    const count = shown === 0 ? output.dataset.none : shown === 1 ? output.dataset.one : output.dataset.many.replace("{n}", shown);
    if (output.textContent !== count) output.textContent = count;
  });
}
