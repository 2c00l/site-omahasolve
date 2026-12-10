/* OmahaSolve extras: session tracking, sounds, keyboard, theme toolkit */

/* ---- toast + session tracking ---- */
let sessionGraded = 0;
const MILESTONES = { 10: "🔥 10 decisions graded", 25: "💪 25 decisions graded",
  50: "🏆 50 decisions graded", 100: "🚀 100 decisions graded" };

function toast(msg, ms = 2600) {
  const t = $("toast");
  /* Never float over an open dialog (audit D, 2026-09-27: the paywall's
     message sat on the Premium sheet's fine print, the dated charge terms,
     for nine seconds on a phone). The words go INTO the dialog instead, as
     its first line, and leave with it (app.js clears them on close). */
  const open = document.querySelector(".modal-backdrop:not(.hidden) .modal");
  if (open) {
    let n = open.querySelector(".modal-toast");
    if (!n) {
      n = document.createElement("p");
      n.className = "modal-toast";
      n.setAttribute("role", "status");
      const at = open.querySelector(".up-reason, .signin-title, .modal-body, h2");
      if (at) at.parentNode.insertBefore(n, at); else open.appendChild(n);
    }
    n.textContent = msg;
    t.classList.remove("show");
    return;
  }
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(t._h);
  t._h = setTimeout(() => t.classList.remove("show"), ms);
}

function onNewGrade(ev) {
  if (ev.severity === "info" || ev.status === "skipped" || String(ev.seq).startsWith("note")) return;
  // an ungraded spot is not a graded decision: counting "outside the
  // library" outcomes made the session counter claim work never done
  if (ev.status === "failed") return;
  sessionGraded += 1;
  if (MILESTONES[sessionGraded]) toast(MILESTONES[sessionGraded]);
  if (ev.severity === "ok") sfx("ok");
  else if (["mistake", "blunder"].includes(ev.severity)) sfx("bad");
  if (typeof announce === "function" && ev.severity && ev.status !== "pending") {
    announce(`Decision graded: ${ev.severity}${ev.best_action && ev.severity !== "ok" ? `. Best was ${ev.best_action}` : ""}.`);
  }
}

/* ---- subtle synth sounds (default off) ---- */
let _ac = null;
function sfx(kind) {
  if (!localStorage.osSound || localStorage.osSound === "0") return;
  try {
    _ac = _ac || new (window.AudioContext || window.webkitAudioContext)();
    const o = _ac.createOscillator(), g = _ac.createGain();
    o.connect(g); g.connect(_ac.destination);
    const now = _ac.currentTime;
    if (kind === "deal") { o.frequency.value = 340; o.type = "triangle"; g.gain.value = 0.025; o.start(now); o.stop(now + 0.05); }
    else if (kind === "ok") { o.frequency.setValueAtTime(660, now); o.frequency.setValueAtTime(880, now + 0.07); o.type = "sine"; g.gain.value = 0.05; o.start(now); o.stop(now + 0.14); }
    else { o.frequency.value = 200; o.type = "sine"; g.gain.value = 0.05; o.start(now); o.stop(now + 0.16); }
    g.gain.setTargetAtTime(0, now + 0.1, 0.05);
  } catch (e) { /* audio blocked, fine */ }
}

/* ---- keyboard shortcuts ---- */
// Enter/Space activate generated role=button elements (crumbs, line rows,
// card picker, theme swatches), they're not native buttons
document.addEventListener("keydown", (e) => {
  if ((e.key === "Enter" || e.key === " ") &&
      e.target instanceof Element && e.target.matches('[role="button"]:not(button)')) {
    e.preventDefault();
    e.target.click();
  }
});
// Escape closes whichever modal is open. This used to name only the theme
// and help modals, so Settings and Feedback trapped a keyboard user with no
// way out but the mouse. Close every open backdrop instead, so a modal added
// later is covered automatically. The replayer owns its own Escape (it also
// nulls its replay state), so leave that one to app.js.
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  document.querySelectorAll(".modal-backdrop").forEach((m) => {
    if (m.id === "replayer") return;
    if (!m.classList.contains("hidden")) m.classList.add("hidden");
  });
});
document.addEventListener("keydown", (e) => {
  const ae = document.activeElement || {};
  const tag = ae.tagName;
  const k = e.key.toLowerCase();
  // NEXT HAND FIRST, gated only by real conflicts: typing text, or
  // the replayer being open. Focus parked on a checkbox, slider or
  // button (settings just closed, bet sizer just used) ate SPACE
  // behind the old blanket gates - or worse, space re-clicked the
  // still-focused Settings button, so "next hand" opened a popup.
  const texty = tag === "TEXTAREA" ||
    (tag === "INPUT" && !["checkbox", "radio", "range", "button", "submit"].includes(ae.type || ""));
  const rep = document.getElementById("replayer");
  const repOpen = rep && !rep.classList.contains("hidden");
  if (typeof state !== "undefined" && state && state.finished
      && (k === " " || k === "enter") && !texty && !repOpen) {
    e.preventDefault();
    newHand();
    return;
  }
  if (["INPUT", "TEXTAREA", "SELECT"].includes(tag)) return;
  // a modal (replayer/theme/help) is open: keys must not reach the live
  // table, F used to fold a hand hidden behind the replayer
  if (typeof modalOpen === "function" && modalOpen()) return;
  if (!state) return;
  if (state.finished || !state.legal || !state.legal.length) return;
  const bets = state.legal.filter((a) => a.kind === "bet");
  let payload = null;
  if (k === "f" && state.legal.some((a) => a.kind === "fold")) payload = { kind: "fold" };
  else if (k === "c") {
    const c = state.legal.find((a) => a.kind === "check" || a.kind === "call");
    if (c) payload = { kind: c.kind };
  } else if (k === "r" && state.legal.some((a) => a.kind === "raise")) payload = { kind: "raise" };
  else if (["1", "2", "3"].includes(k) && bets[+k - 1]) payload = { kind: "bet", frac: bets[+k - 1].frac };
  if (payload) { e.preventDefault(); act(payload); return; }
  // Instant mode can filter hero's options, so a shortcut may match no
  // button. Silence looked like a frozen table: say what IS available.
  if (["f", "c", "r", "1", "2", "3"].includes(k)) {
    e.preventDefault();
    const have = state.legal.map((a) => a.kind === "bet"
      ? (a.name === "pot" ? "pot" : Math.round(a.frac * 100) + "%") : a.kind);
    const why = state.action_note ? " " + state.action_note : "";
    if (typeof toast === "function") toast("not available here, you can: " + have.join(", ") + why);
    if (typeof announce === "function") announce("That action is not available. Available: " + have.join(", "));
  }
});

/* ---- theme system ---- */
const THEME_KEYS = ["bg0", "bg1", "bg2", "bg3", "edge", "edge2", "text", "muted", "gold",
  "mint", "coral", "sky", "amber", "arena-tint", "cardback1", "cardback2",
  "bigcard-w", "bigcard-h", "card-w", "card-h", "fs", "radius-lg"];

const THEMES = {
  // the house look and the default for anyone who has not chosen:
  // warm card-room neutrals with a real felt and brass, instead of
  // the blue-grey dashboard every tool on the internet ships
  cardroom: { label: "Card Room", vars: {
    bg0: "#11130e", bg1: "#171a14", bg2: "#1f241b", bg3: "#283023",
    edge: "#2c3527", edge2: "#42503a", text: "#ece5d3", muted: "#a5a68e",
    gold: "#d4a94e", mint: "#6cc998", coral: "#e07a6a", sky: "#7fb4d9",
    amber: "#d9a03d", "arena-tint": "#1c5038",
    cardback1: "#742c2c", cardback2: "#471a1a" } },
  // the three 2026-08-21 design-canvas directions, offered as themes
  clubgreen: { label: "Club Green", vars: {
    bg0: "#101713", bg1: "#141c17", bg2: "#182219", bg3: "#21301f",
    edge: "#2a352c", edge2: "#3a473c", text: "#ece7db", muted: "#9aa79b",
    gold: "#d4af6a", mint: "#4fd6a0", coral: "#e08a7c", sky: "#7fb4d9",
    amber: "#c9a558", "arena-tint": "#1d3226",
    cardback1: "#2c4a3a", cardback2: "#1a2f24" } },
  daylight: { label: "Daylight Pro (light)", vars: {
    bg0: "#f6f4ee", bg1: "#ffffff", bg2: "#f1efe8", bg3: "#e7e5dc",
    edge: "#dcded4", edge2: "#c8ccc2", text: "#191b18", muted: "#6e746b",
    gold: "#0b6b3a", mint: "#158a4c", coral: "#b3341f", sky: "#2f6fd9",
    amber: "#d9a03c", "arena-tint": "#e9efe6",
    cardback1: "#24523c", cardback2: "#163524" } },
  broadcast: { label: "Broadcast", vars: {
    bg0: "#0a0e1c", bg1: "#0e1428", bg2: "#131b3a", bg3: "#16204a",
    edge: "#232c4a", edge2: "#32406b", text: "#eef1fa", muted: "#8b93b8",
    gold: "#5b8cff", mint: "#58e6a8", coral: "#ff7a6b", sky: "#9db4ff",
    amber: "#ffb14d", "arena-tint": "#101735",
    cardback1: "#2b3560", cardback2: "#1a2140" } },
  workspace: { label: "Workspace", vars: {} },
  felt: { label: "Classic Felt", vars: { "arena-tint": "#1d5c40", bg1: "#121a16", bg2: "#18241e",
    edge: "#24352b", edge2: "#33493c", gold: "#e8c545", cardback1: "#2c5c44", cardback2: "#173a29" } },
  midnight: { label: "Midnight", vars: { bg0: "#0a0e17", bg1: "#101624", bg2: "#161f31", bg3: "#1d2940",
    edge: "#1f2b42", edge2: "#2e4060", gold: "#5aa9ff", "arena-tint": "#16233a",
    cardback1: "#26436e", cardback2: "#182c4a" } },
  emerald: { label: "Emerald", vars: { gold: "#34d399", "arena-tint": "#123a2a",
    cardback1: "#1e4d38", cardback2: "#123425" } },
  crimson: { label: "Crimson Room", vars: { bg0: "#120a0c", bg1: "#1a1013", bg2: "#241419", bg3: "#301a20",
    edge: "#33191f", edge2: "#4d2630", gold: "#f43f5e", "arena-tint": "#3a1220",
    cardback1: "#5c1f2e", cardback2: "#38121d" } },
  synthwave: { label: "Synthwave", vars: { bg0: "#100820", bg1: "#170c2c", bg2: "#20123a", bg3: "#2a184a",
    edge: "#2a1846", edge2: "#42266b", gold: "#f472b6", sky: "#22d3ee", "arena-tint": "#2a1045",
    cardback1: "#4a1f7a", cardback2: "#2d1250" } },
  ocean: { label: "Ocean", vars: { gold: "#38bdf8", "arena-tint": "#0c2b3d",
    cardback1: "#155a78", cardback2: "#0c3a50" } },
  forest: { label: "Forest", vars: { gold: "#a3e635", "arena-tint": "#17301b",
    cardback1: "#2c5230", cardback2: "#1a361e" } },
  ivory: { label: "Ivory (light)", vars: { bg0: "#eef1f6", bg1: "#ffffff", bg2: "#f4f6fa", bg3: "#e8ecf3",
    edge: "#d8dfe9", edge2: "#c2ccd9", text: "#1b2432", muted: "#5d6b7e", gold: "#b57e10",
    "arena-tint": "#dbe7dd", cardback1: "#3a5a8c", cardback2: "#27406a" } },
  contrast: { label: "High Contrast", vars: { bg0: "#000000", bg1: "#0a0a0a", bg2: "#141414", bg3: "#1e1e1e",
    edge: "#3a3a3a", edge2: "#5a5a5a", text: "#ffffff", muted: "#cfd8e2", gold: "#ffd60a",
    mint: "#4ade80", coral: "#ff8080", "arena-tint": "#1a1a1a" } },
};

const EDITOR_FIELDS = [
  ["Accent", "gold", "color"], ["Background", "bg0", "color"], ["Panels", "bg1", "color"],
  ["Table glow", "arena-tint", "color"], ["Raised surfaces", "bg2", "color"],
  ["Text", "text", "color"], ["Secondary text", "muted", "color"],
  ["Good / call", "mint", "color"], ["Bad / fold", "coral", "color"], ["Info", "sky", "color"],
  ["Card back A", "cardback1", "color"], ["Card back B", "cardback2", "color"],
  ["Card size", "bigcard-w", "range", 46, 76, "px"],
  ["Corner rounding", "radius-lg", "range", 4, 22, "px"],
  ["Text size", "fs", "range", 13, 17, "px"],
];

function applyVars(vars) {
  const rootEl = document.documentElement;
  for (const k of THEME_KEYS) rootEl.style.removeProperty("--" + k);
  // when bigcard-w is present the three size vars below are DERIVED from
  // it, stale stored copies must not overwrite the derived values (they
  // used to pin villain cards at the old size after a slider change)
  const hasBig = vars && vars["bigcard-w"] !== undefined;
  for (const [k, v] of Object.entries(vars || {})) {
    if (hasBig && ["bigcard-h", "card-w", "card-h"].includes(k)) continue;
    rootEl.style.setProperty("--" + k, v);
    if (k === "bigcard-w") {
      const w = parseInt(v, 10);
      rootEl.style.setProperty("--bigcard-h", Math.round(w * 1.4) + "px");
      rootEl.style.setProperty("--card-w", Math.round(w * 0.73) + "px");
      rootEl.style.setProperty("--card-h", Math.round(w * 1.02) + "px");
    }
  }
  const themeColor = getComputedStyle(rootEl).getPropertyValue("--bg0").trim();
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta && themeColor) meta.setAttribute("content", themeColor);
}

function currentVars() {
  const cs = getComputedStyle(document.documentElement);
  const out = {};
  for (const k of THEME_KEYS) out[k] = cs.getPropertyValue("--" + k).trim();
  return out;
}

function applyThemeByName(name) {
  const t = THEMES[name];
  if (!t) return;
  localStorage.osTheme = name;
  localStorage.removeItem("osThemeCustom");
  applyVars(t.vars);
}

function applyCustom(vars) {
  localStorage.osTheme = "custom";
  localStorage.osThemeCustom = JSON.stringify(vars);
  applyVars(vars);
}

function themeInit() {
  // one-time migration: "workspace" was the old default and mostly got
  // saved by the picker, not chosen. Move those devices to the house
  // Card Room look once; anyone who re-picks Workspace after keeps it.
  try {
    if (localStorage.osTheme === "workspace" && localStorage.osThemeMigrated !== "1") {
      localStorage.osTheme = "cardroom";
    }
    localStorage.osThemeMigrated = "1";
  } catch (e) {}
  const name = localStorage.osTheme || "cardroom";
  if (name === "custom" && localStorage.osThemeCustom) {
    try { applyVars(JSON.parse(localStorage.osThemeCustom)); return; } catch (e) { /* fall through */ }
  }
  if (THEMES[name]) applyVars(THEMES[name].vars);
}

function buildThemeUI() {
  const grid = $("theme-grid");
  grid.innerHTML = "";
  const active = localStorage.osTheme || "cardroom";
  for (const [name, t] of Object.entries(THEMES)) {
    const bg = t.vars.bg0 || "#0c0f14";
    const dot = t.vars.gold || "#f0b445";
    const d = document.createElement("div");
    d.className = "swatch" + (name === active ? " active" : "");
    d.style.background = bg;
    d.style.color = t.vars.text || "#e9eef5";
    d.setAttribute("role", "button");
    d.setAttribute("tabindex", "0");
    d.setAttribute("aria-pressed", name === active ? "true" : "false");
    d.innerHTML = '<span class="dot" style="background:' + dot + '"></span>' + t.label;
    d.onclick = () => { applyThemeByName(name); buildThemeUI(); };
    grid.appendChild(d);
  }
  const ed = $("theme-editor");
  ed.innerHTML = "";
  const cur = currentVars();
  let custom;
  try { custom = localStorage.osThemeCustom ? JSON.parse(localStorage.osThemeCustom) : { ...cur }; }
  catch (e) { custom = { ...cur }; }
  for (const [label, key, type, min, max, unit] of EDITOR_FIELDS) {
    const row = document.createElement("div");
    row.className = "themerow";
    if (type === "color") {
      const val = toHex((custom[key] || cur[key] || "#888888"));
      row.innerHTML = '<label>' + label + '</label><input type="color" value="' + val + '">';
      row.querySelector("input").oninput = (e) => { custom[key] = e.target.value; applyCustom(custom); };
    } else {
      const val = parseInt(custom[key] || cur[key] || min, 10);
      row.innerHTML = '<label>' + label + '</label><input type="range" min="' + min + '" max="' + max +
        '" value="' + val + '"><span class="rangeval">' + val + unit + '</span>';
      const inp = row.querySelector("input");
      inp.oninput = (e) => {
        custom[key] = e.target.value + unit;
        row.querySelector(".rangeval").textContent = e.target.value + unit;
        applyCustom(custom);
      };
    }
    ed.appendChild(row);
  }
}

function toHex(c) {
  c = String(c).trim();
  if (c.startsWith("#")) return c.length === 4 ? "#" + [...c.slice(1)].map((x) => x + x).join("") : c.slice(0, 7);
  const m = c.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/);
  if (m) return "#" + [m[1], m[2], m[3]].map((x) => (+x).toString(16).padStart(2, "0")).join("");
  return "#888888";
}

function themeExport() {
  const vars = localStorage.osThemeCustom ||
    JSON.stringify((THEMES[localStorage.osTheme || "workspace"] || THEMES.workspace).vars);
  navigator.clipboard.writeText("OS1:" + btoa(vars));
  toast("theme share-code copied, send it to a mate");
}

function themeImport() {
  const code = prompt("Paste a theme share-code (OS1:...)");
  if (!code || !code.startsWith("OS1:")) return;
  try {
    const vars = JSON.parse(atob(code.slice(4)));
    applyCustom(vars);
    buildThemeUI();
    toast("theme applied");
  } catch (e) { toast("couldn't read that code"); }
}

/* ---- "?" explainers: every control gets a click-for-explanation ---- */

const INFO = {
  "multiway": { t: "Multiway (3-way) postflop", b: `Three-way pots are the real game, but they cost
    far more to solve.<br><br>
    A <b>heads-up</b> flop uses the exact CFR+ solver: about <b>2 seconds</b>, and the cache already
    covers all 1,755 flop textures, so you almost never wait.<br>
    A <b>three-way</b> flop uses sampled MCCFR: about <b>165 seconds</b> of CPU for a converged
    solve, and the multiway cache is far thinner, so you will hit uncached spots and wait for them.
    Three-player games also carry no equilibrium guarantee, so those grades are a good approximation
    rather than ground truth.<br><br>
    <b>Four-way isn't offered.</b> The multiway solver is built for exactly three players, and a
    four-player tree would need far more iterations again to produce a number nobody can verify.<br><br>
    Switch this off and every postflop spot stays heads-up: near-instant cached grading, at the cost
    of never practising multiway.<br><br>
    At a 6-max training table, hands are dealt from <b>fully-solved matchups</b> (see the "solved
    training spot" line above the action bar) whenever possible, so even three-way flops
    usually grade instantly. The waits above only apply to hands dealt outside that pool.` },
  "skip-trash": { t: "Skip trash", b: `Doesn't deal you hands that the solved preflop ranges
    almost never play from your seat (under 5% frequency). Marginal, mixed-frequency hands are
    still dealt, those are the ones worth practising. Turn this on to stop folding junk all day.` },
  "only-playable": { t: "Only playable", b: `Only deals hands your seat actually plays at 50%+
    frequency in the solved ranges. Every hand you see is one you should be entering the pot
    with, maximum reps on real decisions, zero auto-folds.` },
  "table-size": { t: "Table size", b: `How many seats are dealt. <b>Heads-up</b> (2) means you and
    one bot, and the small blind has the button. 6-max is standard online PLO. Fewer players =
    wider ranges = more playable hands per hour.<br><br>
    At <b>6-max</b>, training hands come from fully-solved matchups when available (the
    "solved training spot" line names the spot; off-line moves void the hand, though your
    action still gets graded). Heads-up and short-handed tables always use normal dealing,
    no voids.` },
  "game-mode": { t: "Game modes", b: `<b>Part-solved</b> (default), play any postflop line at
    any table; spots outside the library are sent to the solver as you play. A spot the
    library does not hold yet takes several minutes to solve, up to half an hour for some
    heads-up flops, and a heavy solve can briefly freeze
    the table. Pick this to explore unusual lines. Preflop, a move the solved chart never
    makes with your hand is graded and then refused: the table waits for you to click the
    chart's move, and that click is not graded again.<br>
    <b>Instant spots</b>, hands come from fully pre-solved matchups (named above the action
    bar). Grades are read from the stored solution, usually within a few seconds, and
    nothing is ever solved while you play. Only the
    solved bet sizes are offered, and when a betting line reaches the edge of the library
    the board runs out and the hand ends with a note, so you are never shown a guess.<br>
    <b>Play</b>, real 6-max poker against the house bots: bet any amount up to the pot,
    full-ring flops, profit graph in Stats. Nothing is graded.` },
  "stack-depth": { t: "Stack depth", b: `Starting stacks in big blinds (blinds are 0.5/1). Strategy
    changes a lot with depth: at <b>25bb</b> correct play is much looser and shovier (UTG opens ~38%
    of hands, that's correct, not a bug); at <b>200bb</b> implied odds and nut potential dominate.
    Each depth has its own solved ranges and cache.` },
  "pace": { t: "Opponent speed", b: `How opponent actions play out after you act:<br><br>
    <b>Instant</b>: everything appears at once.<br>
    <b>Quick / normal / slow</b>: each opponent action lands one at a time at that pace, like a
    real table.<br>
    <b>Step-by-step</b>: nothing moves until you click the table or press space, read every
    action at your own speed.` },
  "auto-deal": { t: "Auto-deal", b: `Deals the next hand automatically a moment after each hand
    ends. Training velocity, turn it off if you want to sit with the coaching card first.` },
  "queue-badge": { t: "Solver queue", b: `What the solving engine is doing right now. Your hands'
    grades jump the queue ahead of everything else, so "solving N" rarely delays your feedback.` },
  "stats": { t: "The header numbers", b: `<b>Graded</b>, decisions graded (plus any still analysing).<br>
    <b>Accuracy</b>, % of graded decisions rated <i>ok</i>.<br>
    <b>EV lost</b>, total big blinds your postflop mistakes cost vs perfect play.<br>
    <b>Cache</b>, solved spots available for instant grading (grows constantly, the solver farm
    never stops).<br>
    <b>Streak</b>, consecutive days of real training.` },
  "tabs": { t: "The panels", b: `<b>Coach</b>, live feed: every decision graded as you play, with
    the why.<br>
    <b>Analyse</b>, open exploration: pick any matchup and board, walk every betting line, deal any
    turn/river.` },
  "severity": { t: "What the grades mean", b: `Postflop decisions are graded by how much EV they
    give up, measured as a % of the pot:<br><br>
    <b>ok</b>, within 1% of pot of the best line (includes all solver mixes).<br>
    <b>inaccuracy</b>, 1-3% of pot lost. Style points, not real damage.<br>
    <b>mistake</b>, 3-8% of pot lost.<br>
    <b>blunder</b>, over 8% of pot. These are where your money goes.<br>
    <b>not graded</b>, the spot is outside the pre-solved library, so no grade is claimed
    (Instant mode never solves live). Switch to Part-solved to have such spots solved.<br><br>
    Preflop is graded by frequency loss vs the solved ranges instead (how far your action's
    frequency sits from the range's). A <b>mix N%</b> chip means the solver itself takes your
    action N% of the time, near-mixed spots are close calls, not crimes.<br><br>
    <b>expl N%</b> on a card is the solve's own accuracy figure (exploitability): how far the
    solution is from perfect equilibrium, in % of pot. Under ~0.35% is very tight.` },
  "selfplay": { t: "Self-play (operator)", b: `Bots play full hands against themselves and every
    street reached gets solved into the cache along realistic lines. Server-operator control.` },
  "grinder": { t: "Grinder (operator)", b: `Systematically pre-solves sampled flops and expands
    every completed solve into next-street coverage (including check-raise lines). Server-operator
    control.` },
};

let _infoOpenFor = null;

function openInfo(key, anchor) {
  const info = INFO[key];
  if (!info) return;
  let pop = $("infopop");
  if (!pop) {
    pop = document.createElement("div");
    pop.id = "infopop";
    pop.setAttribute("role", "dialog");
    pop.setAttribute("aria-modal", "false");
    pop.setAttribute("tabindex", "-1");
    document.body.appendChild(pop);
  }
  if (_infoOpenFor === key && !pop.classList.contains("hidden")) { closeInfo(); return; }
  _infoOpenFor = key;
  pop.setAttribute("aria-label", info.t);
  pop.innerHTML = `<div class="infohead"><b>${info.t}</b>
    <button class="xbtn" aria-label="Close explanation" onclick="closeInfo()">✕</button></div>
    <div class="infobody">${info.b}</div>`;
  pop.classList.remove("hidden");
  const r = anchor.getBoundingClientRect();
  const w = Math.min(360, window.innerWidth - 20);
  pop.style.width = w + "px";
  let left = Math.min(r.left, window.innerWidth - w - 10);
  pop.style.left = Math.max(10, left) + "px";
  const below = r.bottom + 8;
  pop.style.top = (below + 300 < window.innerHeight ? below : Math.max(10, r.top - Math.min(320, pop.offsetHeight) - 8)) + "px";
  pop.focus();
}

function closeInfo() {
  const pop = $("infopop");
  if (pop) pop.classList.add("hidden");
  _infoOpenFor = null;
}

function infoBtn(key, label) {
  const b = document.createElement("button");
  b.className = "infobtn";
  b.textContent = "?";
  b.setAttribute("aria-label", `Explain: ${label || (INFO[key] || {}).t || key}`);
  b.onclick = (e) => { e.stopPropagation(); openInfo(key, b); };
  return b;
}

function attachInfoButtons() {
  // tolerant: one control moving or being removed must not stop every
  // other explain button from attaching
  const put = (el, key) => {
    try {
      if (!el || el.dataset.hasInfo) return;
      // settings rows now carry their own (?) <details class="sethint">
      // toggle; injecting a second "?" beside it doubled the clutter the
      // redesign was asked to remove
      const row = el.closest(".setrow");
      if (row && row.querySelector("details.sethint")) return;
      // never attach to a hidden control: the compat checkbox
      // #chk-multiway is display:none and its "?" floated in space
      if (el.offsetParent === null) return;
      el.dataset.hasInfo = "1"; el.after(infoBtn(key));
    } catch (e) { /* control not present in this build */ }
  };
  put($("chk-notrash").closest("label"), "skip-trash");
  put($("chk-playable").closest("label"), "only-playable");
  put($("table-size"), "table-size");
  put($("game-mode"), "game-mode");
  put($("stack-depth"), "stack-depth");
  put($("pace"), "pace");
  put($("chk-autodeal").closest("label"), "auto-deal");
  put($("queue-badge"), "queue-badge");
  const statbar = $("statbar");
  if (statbar && !statbar.dataset.hasInfo) { statbar.dataset.hasInfo = "1"; statbar.appendChild(infoBtn("stats", "the header numbers")); }
  const tabs = document.querySelector(".side-tabs");
  if (tabs && !tabs.dataset.hasInfo) { tabs.dataset.hasInfo = "1"; tabs.appendChild(infoBtn("tabs", "the panels")); }
}

// severity chips in any grade card explain themselves on click
document.addEventListener("click", (e) => {
  if (e.target instanceof Element) {
    const sev = e.target.closest(".sev");
    if (sev) { openInfo("severity", sev); return; }
    if (!e.target.closest("#infopop") && !e.target.closest(".infobtn")) closeInfo();
  }
});
document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeInfo(); });

/* ---- modal focus management ---- */
// one observer covers every open/close path (buttons, Escape, backdrop
// click): focus moves into the dialog on open, back to the opener on close
(function modalFocus() {
  let opener = null;
  const obs = new MutationObserver((muts) => {
    for (const m of muts) {
      const el = m.target;
      const nowHidden = el.classList.contains("hidden");
      const wasHidden = (m.oldValue || "").split(/\s+/).includes("hidden");
      if (wasHidden && !nowHidden) {
        opener = document.activeElement;
        const dlg = el.querySelector(".modal");
        if (dlg) dlg.focus();
      } else if (!wasHidden && nowHidden) {
        if (opener && document.body.contains(opener)) opener.focus();
        opener = null;
      }
    }
  });
  document.querySelectorAll(".modal-backdrop").forEach((el) =>
    obs.observe(el, { attributes: true, attributeFilter: ["class"], attributeOldValue: true }));
})();

/* ---- boot extras ---- */
(function initExtras() {
  themeInit();
  const ad = $("chk-autodeal");
  // default ON (owner, 2026-09-15: "auto deal should be default"). It was
  // default OFF from 2026-08-19 because it surprised bot-table players;
  // anyone who switched it off keeps it off ("0" sticks).
  // ONE-TIME RESET to on (owner, 2026-09-15: auto-deal still did not deal
  // for him): a "0" saved under the old off-by-default kept it off. After
  // this, switching it off sticks again.
  try {
    if (localStorage.osAutoDealV !== "2") {
      localStorage.osAutoDeal = "1";
      localStorage.osAutoDealV = "2";
    }
  } catch (e) {}
  ad.checked = localStorage.osAutoDeal !== "0";
  ad.onchange = () => {
    localStorage.osAutoDeal = ad.checked ? "1" : "0";
    // arm on the CURRENT hand too: enabling it while the "Next hand"
    // button was already up used to do nothing until one manual deal,
    // because the timer only ever armed inside the finished render
    if (ad.checked && typeof state !== "undefined" && state && state.finished
        && typeof renderActions === "function") {
      renderActions();
    }
  };
  const wd = $("chk-whydetail");
  if (wd) {
    try { wd.checked = localStorage.osWhyDetail === "1"; } catch (e) {}
    wd.onchange = () => {
      try { localStorage.osWhyDetail = wd.checked ? "1" : "0"; } catch (e) {}
      if (typeof renderCoachList === "function") renderCoachList();
    };
  }
  const sn = $("chk-sound");
  sn.checked = localStorage.osSound === "1";
  sn.onchange = () => { localStorage.osSound = sn.checked ? "1" : "0"; if (sn.checked) sfx("ok"); };
  $("theme-btn").onclick = () => { buildThemeUI(); $("theme-modal").classList.remove("hidden"); };
  $("help-btn").onclick = () => $("help-modal").classList.remove("hidden");
  const setBtn = $("settings-btn");
  if (setBtn) setBtn.onclick = () => $("settings-modal").classList.remove("hidden");
  document.querySelectorAll(".modal-backdrop").forEach((m) => {
    m.addEventListener("click", (e) => { if (e.target === m) m.classList.add("hidden"); });
  });
  fetch("/api/stats").then((r) => r.json()).then((res) => {
    if (res.day_streak > 0) {
      $("st-streak-wrap").style.display = "";
      $("st-streak").textContent = "🔥 " + res.day_streak;
      $("st-streak-wrap").title = res.day_streak + "-day training streak, ten graded decisions a day keep it alive";
    }
  }).catch(() => {});
  // first visit: no modal ambush, the Coach panel's empty state carries
  // a small "how it works" button instead
  localStorage.osSeen = "1";
  attachInfoButtons();

  // feedback
  let fbContext = null;
  window.feedbackOpen = (context) => {
    fbContext = context || null;
    $("fb-status").textContent = context ? "the failing hand history is attached automatically" : "";
    $("feedback-modal").classList.remove("hidden");
    $("fb-text").focus();
  };
  $("feedback-btn").onclick = () => feedbackOpen();
  $("fb-send").onclick = async () => {
    const text = $("fb-text").value.trim();
    if (!text) { $("fb-status").textContent = "write something first"; return; }
    $("fb-send").disabled = true;
    try {
      const res = await fetch("/api/feedback", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text, context: fbContext }),
      });
      if (!res.ok) throw new Error((await res.json()).detail || res.status);
      $("fb-text").value = "";
      $("feedback-modal").classList.add("hidden");
      toast("feedback sent, cheers");
    } catch (e) {
      $("fb-status").textContent = "couldn't send: " +
        (typeof e.message === "string" && e.message !== "[object Object]"
          ? e.message : "the attachment was too large, trim the paste");
    } finally {
      $("fb-send").disabled = false;
    }
  };

  // Cache coverage for the selected stack depth. Operator-only: the stat
  // is hidden for players, and polling a sampled coverage scan every five
  // minutes for every visitor is real load on the serving box for a number
  // nobody is looking at.
  const covWrap = $("st-cov-wrap");
  const showsCov = () => covWrap && covWrap.style.display !== "none";
  const refreshCov = async () => {
    if (!showsCov()) return;
    try {
      const depth = $("stack-depth").value;
      const r = await fetch(`/api/cachecov?depth=${depth}`).then((x) => x.json());
      $("st-cov").textContent = r.sampled ? r.pct + "%" : "n/a";
    } catch (e) { /* cosmetic */ }
  };
  refreshCov();
  $("stack-depth").addEventListener("change", () => setTimeout(refreshCov, 100));
  setInterval(refreshCov, 300000);
})();


/* ---------------------------------------------------------------------
   Five-card and six-card preflop ranges: the in-app panel behind the
   Ranges pill, the fourth door, and /plo5-preflop-ranges /plo6-preflop-ranges.
   The tables come from /api/bigomaha/ranges (built offline on our own
   engine) and the checker from /api/bigomaha/check (the same engine, live).
   Nothing here is solver output and the panel says so in its method note. */
(function () {
  const el = (id) => document.getElementById(id);
  const WORD = { R: "Always", r: "Open", c: "Marginal", f: "Fold" };
  const CLS = { R: "g-always", r: "g-raise", c: "g-call", f: "g-fold" };
  const NAME = { 4: "four-card", 5: "five-card", 6: "six-card" };
  let data = null, game = "5", loading = null;

  // a hand shows as cards wherever the page can draw them (app.js)
  const cards = (h) => (typeof comboChips === "function"
    ? comboChips(h) : esc(h.replace(/(..)/g, "$1 ").trim()));
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

  function load() {
    if (data) return Promise.resolve(data);
    if (!loading) loading = fetch("/api/bigomaha/ranges").then((r) => {
      if (!r.ok) throw new Error("ranges " + r.status);
      return r.json();
    }).then((d) => (data = d));
    return loading;
  }

  function renderTable() {
    const box = el("bo-table");
    if (!box || !data) return;
    const g = data.games[game];
    const seats = data.seats.map((s) => s[0]);
    const w = NAME[game];
    const head = seats.map((s) => `<th>${s}</th>`).join("");
    const rows = g.rows.map((r) =>
      `<tr><th scope="row">${esc(r.label)}<br><span class="combo bo-cards">${cards(r.hand)}</span></th>` +
      `<td>${Math.round(r.hu)}%</td><td>${Math.round(r.four)}%</td><td>top ${r.top < 1 ? r.top.toFixed(1) : Math.round(r.top)}%</td>` +
      r.cells.map((c) => `<td class="${CLS[c]}" title="${WORD[c]}">${WORD[c]}</td>`).join("") + "</tr>").join("");
    const cv = g.curve.hu;
    const pts = [[99, "top 1%"], [95, "top 5%"], [90, "top 10%"], [80, "top 20%"], [70, "top 30%"], [50, "median"], [30, "bottom 30%"], [10, "bottom 10%"]];
    box.innerHTML =
      `<h3 class="bo-h">Opening ranges by seat, ${w} Omaha</h3>` +
      `<p class="bo-p">Heads-up is the family's equity against one random ${w} hand, 4-handed its share of the pot against three, ` +
      `and standing is where that falls among all ${w} hands (${g.hands.toLocaleString()} measured).</p>` +
      `<table class="rangegrid" data-game="${game}"><thead><tr><th>Hand family</th><th>Heads-up</th><th>4-handed</th><th>Standing</th>${head}</tr></thead><tbody>${rows}</tbody></table>` +
      `<h3 class="bo-h">What the standing means</h3>` +
      `<table class="curvetab"><thead><tr><th>Standing</th><th>Equity vs one random ${w} hand</th></tr></thead><tbody>` +
      pts.map(([p, lab]) => `<tr><td>${lab}</td><td>${cv[p].toFixed(1)}%</td></tr>`).join("") + "</tbody></table>";
    const m = el("bo-method");
    if (m) {
      const st = data.seats;
      m.innerHTML = `<p>Every equity here was measured with our own evaluator (${esc(data.method.engine)}) on ${esc(data.method.built)}: ` +
        `each listed hand dealt ${data.method.row_samples.toLocaleString()} times against random ${w} hands (+/-0.25 points), and its standing read off ` +
        `${g.hands.toLocaleString()} random ${w} hands measured the same way (${g.curve_samples.toLocaleString()} deals each). ` +
        `The seat cells map that standing onto the four-card opening frequencies per seat (${st.map((s) => s[0] + " " + s[1] + "%").join(", ")}) ` +
        `from the solved four-card set the trainer grades against: Always inside half the seat's share, Open inside it, Marginal inside 1.4 times it. ` +
        `That last step is an assumption carried across from four-card Omaha, because no solved five-card or six-card preflop set exists that we can cite. ` +
        `Treat a cell as a default to argue with, not as solver output.</p>`;
    }
    document.querySelectorAll(".bo-tab").forEach((b) => {
      const on = b.dataset.game === game;
      b.classList.toggle("active", on);
      b.setAttribute("aria-selected", on ? "true" : "false");
    });
    const t = el("bo-title");
    if (t) t.textContent = (game === "4" ? "Four-card equities" : (game === "5" ? "PLO5" : "PLO6") + " preflop ranges");
  }

  function setGame(g) {
    game = String(g);
    renderTable();
  }

  function showResult(html, bad) {
    const r = el("bo-result");
    if (!r) return;
    r.hidden = false;
    r.classList.toggle("bad", !!bad);
    r.innerHTML = html;
  }

  async function check(ev) {
    if (ev) ev.preventDefault();
    const inp = el("bo-hand");
    const hand = (inp && inp.value || "").trim();
    if (!hand) return;
    const go = el("bo-go");
    if (go) go.disabled = true;
    showResult("Dealing it out on the engine…");
    try {
      const r = await fetch("/api/bigomaha/check?hand=" + encodeURIComponent(hand));
      const j = await r.json();
      if (!r.ok) { showResult(esc(j.detail || "could not measure that hand"), true); return; }
      if (data && String(j.n) !== game && data.games[String(j.n)]) setGame(j.n);
      const seats = Object.keys(j.cells).map((s) =>
        `<span class="${CLS[j.cells[s]]}"><b>${s}</b> ${WORD[j.cells[s]]}</span>`).join("");
      const top = j.top < 1 ? j.top.toFixed(1) : Math.round(j.top);
      showResult(
        `<div class="bo-hand"><span class="combo">${cards(j.hand)}</span> <span class="bo-game">${esc(j.game)}</span></div>` +
        `<div class="bo-nums"><span><b class="eq">${j.hu.toFixed(1)}%</b> heads-up</span>` +
        `<span><b class="eq">${j.four.toFixed(1)}%</b> four-handed</span>` +
        `<span><b class="eq">top ${top}%</b> of ${NAME[j.n]} hands</span></div>` +
        `<div class="bo-seats">${seats}</div>` +
        `<div class="bo-fine">${j.samples.toLocaleString()} deals against random ${NAME[j.n]} hands, +/-${j.error_points} points. ` +
        `Seats are defaults carried across from the four-card opening frequencies, not solver output.</div>`);
    } catch (e) {
      showResult("The engine did not answer. Try again in a moment.", true);
    } finally {
      if (go) go.disabled = false;
    }
  }

  function open(g) {
    const m = el("bigomaha-modal");
    if (!m) return;
    if (g) game = String(g);
    m.classList.remove("hidden");
    load().then(renderTable).catch(() => {
      const box = el("bo-table");
      if (box) box.innerHTML = '<p class="note">The range tables are not available on this host.</p>';
    });
    const inp = el("bo-hand");
    if (inp && window.innerWidth > 700) setTimeout(() => inp.focus(), 50);
  }
  function close() {
    const m = el("bigomaha-modal");
    if (m) m.classList.add("hidden");
  }
  window.openBigOmaha = open;

  function wire() {
    const f = el("bo-form");
    if (f) f.addEventListener("submit", check);
    const x = el("bo-close");
    if (x) x.addEventListener("click", close);
    document.querySelectorAll(".bo-tab").forEach((b) => b.addEventListener("click", () => setGame(b.dataset.game)));
    const pill = el("ranges-link");
    if (pill) pill.addEventListener("click", (e) => { e.preventDefault(); open(game); });
    const door = el("modes-ranges");
    if (door) door.addEventListener("click", (e) => {
      e.preventDefault();
      const mm = el("modes-modal");
      if (mm) mm.classList.add("hidden");
      open("5");
    });
    document.addEventListener("keydown", (e) => {
      const m = el("bigomaha-modal");
      if (e.key === "Escape" && m && !m.classList.contains("hidden")) close();
    });
    // /plo5-preflop-ranges and /plo6-preflop-ranges open straight onto the panel
    const sec = document.body.dataset.section || "";
    const hit = /^plo([56])-preflop-ranges$/.exec(sec);
    if (hit) {
      try { localStorage.osModesSeen = "1"; } catch (e) {}
      const mm = el("modes-modal");
      if (mm) mm.classList.add("hidden");
      open(hit[1]);
    }
    // app.js holds the first deal on these pages until the panel is up;
    // from here the open panel holds it, and closing it deals
    if (typeof releaseDeal === "function") releaseDeal("ranges");
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", wire);
  else wire();
})();
