/* OmahaSolve frontend */

// anonymous device identity: no login, but your settings and stats
// are yours. Sent as X-Device on every API call.
// Reddit ad click id: dropped as ?rdt_cid= on an ad click, kept so the
// server can attribute a later sign-up/purchase back to the ad. Also
// honours Reddit's own rdt_cid cookie if the pixel ever sets one.
(function captureRedditCid() {
  try {
    const q = new URLSearchParams(location.search).get("rdt_cid");
    if (q) localStorage.osRdtCid = q;
  } catch (e) {}
})();
function redditClickId() {
  try {
    if (localStorage.osRdtCid) return localStorage.osRdtCid;
    const m = document.cookie.match(/(?:^|;\s*)_rdt_cid=([^;]+)/);
    return m ? decodeURIComponent(m[1]) : null;
  } catch (e) { return null; }
}

const DEVICE_ID = localStorage.osDevice ||
  (localStorage.osDevice = (crypto.randomUUID ? crypto.randomUUID() :
    "d" + Math.random().toString(36).slice(2) + Date.now().toString(36)));
// operator mode: local instances are always operator; on the public site
// visit /#admin=<token> once to unlock the builder toggles. The token rides
// in the fragment, which the browser never sends, so it reaches neither the
// server log nor a referrer; it is moved into localStorage on that first
// load and the fragment is cleared. (The old ?admin= query form is gone: a
// query string is written to the access log before any script can strip it.)
const _frag = new URLSearchParams((location.hash || "").replace(/^#/, ""));
if (_frag.get("admin")) {
  localStorage.osAdmin = _frag.get("admin");
  _frag.delete("admin");
  const _rest = _frag.toString();
  history.replaceState(null, "", location.pathname + location.search + (_rest ? "#" + _rest : ""));
}
const IS_OPERATOR = ["127.0.0.1", "localhost"].includes(location.hostname) || !!localStorage.osAdmin;

const _origFetch = window.fetch.bind(window);
window.fetch = (url, opts = {}) => {
  if (typeof url === "string" && url.startsWith("/api/")) {
    const extra = { "X-Device": DEVICE_ID };
    if (localStorage.osAdmin) extra["X-Admin"] = localStorage.osAdmin;
    opts.headers = Object.assign({}, opts.headers, extra);
  }
  return _origFetch(url, opts);
};

/* First touch, sent once ever per browser. document.referrer is only
   populated on the very first navigation into the site, so this has to run
   at boot and not on demand later. The server reduces it to one word from
   a fixed list; nothing here stores a URL. */
(function firstTouch() {
  try {
    if (localStorage.osSrc) return;
    localStorage.osSrc = "1";
    const utm = new URLSearchParams(location.search).get("utm_source") || "";
    fetch("/api/source", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ref: document.referrer || "", utm: utm.slice(0, 32) }),
    }).catch(() => {});
  } catch (e) { /* private mode: no storage, no measurement, no harm */ }
})();

const SUIT_GLYPH = { s: "♠", h: "♥", d: "♦", c: "♣" };
const POSITIONS = ["UTG", "HJ", "CO", "BTN", "SB", "BB"];
// seat slots around the oval (hero always bottom center = slot 0)
// hero's y is the TOP of the seat on a wide felt (style.css pins it by its
// top there, 2026-09-15): the felt scales cards and seats with its width,
// and a centred hero seat grew into the pot when its hand read wrapped
const SLOTS = [
  { x: 50, y: 57 }, { x: 13, y: 72 }, { x: 9, y: 32 },
  { x: 50, y: 13 }, { x: 91, y: 32 }, { x: 87, y: 72 },
];
// phones: the desktop ring is tuned for a wide oval. On a 390px portrait
// felt the side-bottom seats (y 72) sit right under hero's big cards
// (y 84) and the whole ring collides. Lift the sides, drop hero, and keep
// everything inside the clamp margins.
// side seats pushed out to 13/87%: at 15% the lower pair's cards and the
// upper pair's action tags sat on the first and last board cards (390px)
// 63 -> 55 on the lower pair (2026-08-31): measured, hero's card row still
// ran into the CO and SB pills by 7px at 390 and 17px at 360. Raising them
// clears it without shrinking the cards, which are the thing being studied,
// and leaves 36 points of gap to the upper pair at y 19.
const SLOTS_PHONE = [
  { x: 50, y: 84 }, { x: 13, y: 55 }, { x: 13, y: 19 },
  { x: 50, y: 12 }, { x: 87, y: 19 }, { x: 87, y: 55 },
];
const SCENARIOS = ["SRP BTN vs BB", "SRP CO vs BB", "SRP SB vs BB", "3BP CO vs BTN", "3BP BTN vs SB"];
const STREET_NAMES = ["Preflop", "Flop", "Turn", "River"];

let state = null;

const $ = (id) => document.getElementById(id);

const RANK_NAME = { A: "ace", K: "king", Q: "queen", J: "jack", T: "ten", 9: "nine",
  8: "eight", 7: "seven", 6: "six", 5: "five", 4: "four", 3: "three", 2: "two" };
const SUIT_NAME = { s: "spades", h: "hearts", d: "diamonds", c: "clubs" };

function cardName(str) {
  return `${RANK_NAME[str[0]] || str[0]} of ${SUIT_NAME[str[1]] || ""}`;
}

// screen-reader announcements: card deals, villain actions and results are
// otherwise invisible to assistive tech (the table is pure visuals)
function announce(msg) {
  const el = $("sr-live");
  if (el) el.textContent = msg;
}

function cardEl(str, small = false) {
  const d = document.createElement("div");
  if (str === "back") {
    d.className = "card back" + (small ? " small" : "");
    d.setAttribute("aria-hidden", "true");
    return d;
  }
  const rank = str[0], suit = str[1];
  d.className = `card suit-${suit}` + (small ? " small" : "");
  d.setAttribute("role", "img");
  d.setAttribute("aria-label", cardName(str));
  d.innerHTML = `<div class="w" aria-hidden="true">${SUIT_GLYPH[suit]}</div>`
    + `<div class="r">${rank}</div><div class="s">${SUIT_GLYPH[suit]}</div>`;
  return d;
}

function cardChip(str) {
  return `<span class="cardchip suit-${str[1]}" role="img" aria-label="${cardName(str)}">${str[0]}${SUIT_GLYPH[str[1]]}</span>`;
}

// a 4 to 6 card hand written as text ("7s7c4d2s") turned into card chips;
// takes and returns ESCAPED html
function cardsInText(html) {
  return String(html).replace(/\b((?:[2-9TJQKA][shdc]){4,6})\b/g, (m) => `<span class="combo">${comboChips(m)}</span>`);
}

// escape untrusted text before it lands in innerHTML, anything echoed
// back from pasted hand histories (player names, error lines) is
// attacker-controlled and could otherwise carry script
function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

// "No trained data for this exact hand" blamed the hand for what is
// usually a missing SPOT. On the live library, 30-74% of every 4-bet
// shove range is padding, so that whole scenario is unsolved rather than
// this one holding being unlucky. Name the real gap.
// the server strips a range file's provenance tag ("(solved)" etc.);
// hands graded before that still carry it in their saved grade
function rangeName(s) {
  return String(s || "").replace(/\s*\((?:SolvePLO[^)]*|solved)\)\s*$/, "");
}
// the chart a grade was judged against, in words: "HJ vs UTG vs_open" and
// "(CO rfi)" were file names on a grade card (audit D, 2026-09-27)
function plainRange(s) {
  const n = rangeName(s).trim();
  let m;
  if ((m = /^(\w+) rfi$/.exec(n))) return `${m[1]} opening, first in`;
  if ((m = /^(\w+) vs (\w+) vs_open$/.exec(n))) return `${m[1]} facing a ${m[2]} open`;
  if ((m = /^(\w+) vs (\w+) vs_3bet$/.exec(n))) return `${m[1]} facing a 3-bet from ${m[2]}`;
  if ((m = /^(\w+) vs_3bet vs (\w+)$/.exec(n))) return `${m[1]} facing a 3-bet from ${m[2]}`;
  if ((m = /^(\w+) vs ([34])-bet from (\w+)$/.exec(n))) return `${m[1]} facing a ${m[2]}-bet from ${m[3]}`;
  return n.replace(/_/g, " ");
}
function noDataReasonText(g) {
  const spot = g && g.range_file ? esc(plainRange(g.range_file)) : "this spot";
  if (g && g.no_data_reason === "data-gap") {
    return `The imported solution for ${spot} is missing one of its actions, `
      + `so nothing here can be scored against it`;
  }
  if (g && g.no_data_reason === "placeholder") {
    return `${spot} was never solved, so there is no strategy to grade against`;
  }
  // The 4-bet spots. Their numbers came from our own early solver run,
  // not the imported solution, and that run is not good enough to advise
  // from (it gave quad deuces a 3.3% 5-bet). Better to say so than to
  // print a confident frequency nobody should follow.
  if (g && g.no_data_reason === "untrusted-source") {
    return `${spot} is not covered by the imported solution, so it is not `
      + `scored: the numbers we had for it were not reliable enough to `
      + `grade against`;
  }
  return "The solver has no trained data for this exact hand here";
}

// A bare "call EV +14.89 bb" is an oracle. It cannot be checked, and it
// reads as "this hand is worth 15bb" when what it usually means is "the
// pot is big and you owe little" — reported 2026-07-31 as exactly that
// confusion. Print the arithmetic underneath so the number can be redone
// by hand: your equity, the equity you need, and the price.
function rescueMathNote(r) {
  if (!r) return "";
  const eq = r._eq_vs_range, need = r._breakeven_eq;
  const pot = r._pot_now, call = r._to_call;
  const bits = [];
  if (typeof eq === "number" && typeof need === "number") {
    const verb = eq >= need ? "more than the" : "less than the";
    bits.push(`You have <b>${(eq * 100).toFixed(0)}%</b> against his actual range `
      + `and need <b>${(need * 100).toFixed(0)}%</b> to call, ${verb} price.`);
  } else if (typeof eq === "number") {
    bits.push(`You have <b>${(eq * 100).toFixed(0)}%</b> against his actual range.`);
  }
  if (typeof pot === "number" && typeof call === "number" && call > 0) {
    bits.push(`${call.toFixed(1)}bb to call into ${pot.toFixed(1)}bb.`);
  }
  if (!bits.length) return "";
  bits.push("EV is measured against folding, so fold is 0 by definition: "
    + "chips already in the pot are gone whichever you pick.");
  return `<div class="note evmath">${bits.join(" ")}</div>`;
}

function comboChips(comboStr) {
  // normalise: accept '10h' for ten, drop anything that isn't a card char
  const s = String(comboStr || "").replace(/10/g, "T").replace(/[^2-9TJQKAhdcs]/g, "");
  let html = "";
  for (let i = 0; i < s.length; i += 2) html += cardChip(s.slice(i, i + 2));
  return html;
}

function instantMode() {
  const gm = document.getElementById("game-mode");
  return !!gm && gm.value === "free";
}

function modalOpen() {
  return !!document.querySelector(".modal-backdrop:not(.hidden)");
}

/* ---------------- when the table may deal ----------------
   Every POST /api/hand/new spends one of a visitor's sample hands, so the
   page deals only for somebody who is AT the table. Audit D (2026-09-27)
   caught it dealing behind the "Where do you want to start?" modal (a
   visitor who picked Lessons had paid a hand for nothing), behind the
   course wall's purchase sheet and behind the range pages' panel.

   A hold is a reason not to deal yet that exists before its dialog is on
   screen (the welcome modal appears 400ms after load, the purchase sheet
   only once /api/billing/me answers). Once the dialog is up, the dialog
   itself is the reason. The first hand is owed from boot and dealt the
   moment neither is true. */
const _dealHolds = new Set();
let _dealOwed = false;
function atTable() { return _dealHolds.size === 0 && !modalOpen(); }
function holdDeal(why) { _dealHolds.add(why); }
function releaseDeal(why) { _dealHolds.delete(why); dealIfOwed(); }
function dealWhenAtTable() { _dealOwed = true; dealIfOwed(); }
function dealIfOwed() {
  if (!_dealOwed || !atTable()) return;
  _dealOwed = false;
  newHand();
}
/* a settings change deals a fresh hand, but only for somebody at the table:
   before the first hand it just makes sure the owed hand uses them */
function redeal() {
  if (!state) { dealWhenAtTable(); return; }
  newHand({ force: true });
}
async function pushSettingsAndDeal() {
  holdDeal("settings");   // the table door hides the modal before the push lands
  try { await pushSettings(); } finally { _dealHolds.delete("settings"); }
  redeal();
}

/* One dialog at a time (audit D: the welcome modal under the sign-in sheet,
   the Premium sheet and the ranges panel, two stacked on a phone and
   neither readable). The one that opened last wins; the others close.
   Closing a dialog is also when an owed first hand gets dealt. */
(function oneDialogAtATime() {
  const obs = new MutationObserver((recs) => {
    let opened = null;
    for (const r of recs) {
      const el = r.target;
      const was = /\bhidden\b/.test(r.oldValue || "");
      if (was && !el.classList.contains("hidden")) opened = el;
      // a message toast() wrote into a dialog goes when the dialog does
      if (!was && el.classList.contains("hidden")) {
        el.querySelectorAll(".modal-toast").forEach((n) => n.remove());
      }
    }
    if (opened) {
      document.querySelectorAll(".modal-backdrop:not(.hidden)").forEach((m) => {
        if (m !== opened) m.classList.add("hidden");
      });
    }
    dealIfOwed();
  });
  const watch = () => document.querySelectorAll(".modal-backdrop").forEach((el) =>
    obs.observe(el, { attributes: true, attributeFilter: ["class"], attributeOldValue: true }));
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", watch);
  else watch();
})();

function seatSlot(pos, heroPos, table) {
  // hero pinned to the bottom slot; the rest spread around 6 slots for
  // any table size (2-6)
  const t = table || POSITIONS;
  const n = t.length;
  const rel = ((t.indexOf(pos) - t.indexOf(heroPos)) % n + n) % n;
  /* THE FELT'S WIDTH DECIDES THE RING, NOT THE WINDOW'S. At 1024px the
     window is wide but the table area is not, so the wide ring was used on
     a 584px felt and hero's cards ran 14px into the HJ and BB pills
     (measured 2026-08-31). */
  const _felt = document.getElementById("table");
  const _w = _felt ? _felt.getBoundingClientRect().width : 0;
  const ring = ((_w || window.innerWidth) <= 620) ? SLOTS_PHONE : SLOTS;
  return ring[Math.round(rel * 6 / n) % 6];
}

// diff-based narration of the hand for assistive tech
const _ann = { handId: null, logLen: 0, boardLen: 0, finished: false, toAct: null,
               actionNote: null };

function announceGameState() {
  const parts = [];
  if (state.id !== _ann.handId) {
    _ann.handId = state.id; _ann.logLen = 0; _ann.boardLen = 0; _ann.finished = false; _ann.toAct = null;
    parts.push(`New hand. You are ${state.hero_pos} with ${state.hero_cards.map(cardName).join(", ")}.`);
  }
  const log = (state.log || []).filter((e) => e.kind !== "scripted");
  for (const e of log.slice(_ann.logLen)) {
    if (e.kind === "wins") continue;
    if (e.pos === state.hero_pos) continue; // hero knows their own action
    parts.push(`${e.pos} ${e.kind}${e.amount != null ? " " + fmt(e.amount) : ""}.`);
  }
  _ann.logLen = log.length;
  if (state.board.length > _ann.boardLen) {
    const streetName = { 3: "Flop", 4: "Turn", 5: "River" }[state.board.length] || "Board";
    const fresh = state.board.slice(_ann.boardLen === 0 ? 0 : _ann.boardLen);
    parts.push(`${streetName}: ${fresh.map(cardName).join(", ")}. Pot ${fmt(state.pot)}.`);
    _ann.boardLen = state.board.length;
  }
  if (state.finished && !_ann.finished) {
    _ann.finished = true;
    const b = $("banner").textContent;
    if (b) parts.push(b + ".");
  } else if (!state.finished && state.to_act === state.hero_pos && _ann.toAct !== state.hero_pos && state.legal) {
    const acts = state.legal.map((a) =>
      a.kind === "call" ? `call ${fmt(a.amount)}` :
      a.kind === "raise" ? `raise to ${fmt(a.to)}` :
      a.kind === "bet" ? `bet ${fmt(a.amount)}` : a.kind).join(", ");
    parts.push(`Your turn. Pot ${fmt(state.pot)}. Actions: ${acts}.`);
  }
  _ann.toAct = state.to_act;
  if (parts.length) announce(parts.join(" "));
}

/* Library-edge runout detection. Instant mode ends a hand at the edge of
   the solved library by dealing the remaining board and showing down
   (engine._run_out_past_library). Everything after the last street with a
   real betting action was auto-dealt and ungraded, and the UI must say so
   on the cards themselves, not only in a side note: "user bet the flop and
   it zoomed away to the showdown" (reported 2026-08-02). */
function runoutInfo(s) {
  const ev = (s.events || []).find((e) => e.type === "info" && e.text &&
    e.text.startsWith("the pre-solved library ends here"));
  if (!ev) return null;
  let lastActStreet = 0;
  for (const e of s.log || []) {
    if (e.kind === "wins" || e.kind === "scripted" || e.kind === "void") continue;
    if (e.street > lastActStreet) lastActStreet = e.street;
  }
  // first auto-dealt board index: flop = 0-2 (street 1), turn = 3, river = 4
  const autoFromIdx = { 0: 0, 1: 3, 2: 4, 3: 5 }[Math.min(lastActStreet, 3)];
  return { text: ev.text, autoFromIdx };
}

// say WHY once per hand, at the moment the runout starts, in words at the
// point the player is looking (toast + screen reader), on top of the
// persistent spotline text
let runoutToldFor = null;
function maybeExplainRunout(s) {
  if (!s || runoutToldFor === s.id || !runoutInfo(s)) return;
  runoutToldFor = s.id;
  const msg = "This line reaches the edge of the solved library. " +
    "The rest of the board is dealt out without grading.";
  if (typeof toast === "function") toast(msg, 5200);
  announce(msg);
}

function render() {
  if (!state) return;
  // board
  const board = $("board");
  board.innerHTML = "";
  const ro = runoutInfo(state);
  // only cards this hand has not shown yet get the 3D flip; the rest
  // sit still instead of re-animating on every action
  if (!window._boardSeen || window._boardSeen.id !== state.id) {
    window._boardSeen = { id: state.id, n: 0 };
  }
  state.board.forEach((c, i) => {
    const el = cardEl(c);
    el.classList.add(i >= window._boardSeen.n ? "flip-in" : "settled");
    if (ro && i >= ro.autoFromIdx) {
      el.classList.add("auto");
      el.title = "auto-dealt: past the solved library, not graded";
    }
    board.appendChild(el);
  });
  window._boardSeen.n = state.board.length;
  if (ro && state.board.length > ro.autoFromIdx) {
    board.insertAdjacentHTML("beforeend",
      '<div class="autodeal-note">auto-dealt, not graded</div>');
  }
  maybeExplainRunout(state);
  // once the hand is over the pot has been paid out, and the result banner
  // takes its place: on a phone the two sat on top of each other and the
  // showdown result could not be read (audit D, 2026-09-27)
  $("pot").textContent = state.pot > 0 && !(state.finished && state.result) ? `Pot ${fmt(state.pot)}` : "";

  // seats
  const seats = $("seats");
  seats.innerHTML = "";
  // seat cards deal in once per hand, then hold still through re-renders
  const freshHand = window._dealtFor !== state.id;
  window._dealtFor = state.id;
  seats.classList.toggle("no-deal-anim", !freshHand);
  const reveal = (state.result && state.result.villain_cards) || {};
  // Showing cards that are not a real range without saying so teaches the
  // opposite of the truth: with "villain never folds" on, the hands the
  // solver folds are kept in, so villain turns over trash far more often
  // than they ever would. Say it next to the cards, not in a tooltip
  // three menus away.
  if (state.result && state.result.range_distorted && Object.keys(reveal).length
      && !coachItems.find((c) => c.handId === state.id && c.seq === "nofold")) {
    coachItems.unshift({ handId: state.id, seq: "nofold", ts: Date.now(), data: {
      type: "grade", street: 3, status: "skipped", severity: "info", action: "showdown",
      note: "\"Villain never folds\" is on, so these cards are not villain's real "
        + "range. Hands the solver folds were kept in, which makes villain look "
        + "much weaker at showdown than they would be. Your grades are unaffected, "
        + "but do not read these showdowns as a guide to what villain holds.",
    }});
  }
  const tablePositions = state.positions || POSITIONS;
  // each seat's most recent action this street, villains' moves were
  // easy to miss when only the bet chip changed
  const streetIdx = Math.max(0, ["preflop", "flop", "turn", "river", "done"].indexOf(state.street));
  // ...named the way players say it, and with the LEAD marked: the seat
  // whose bet or raise everyone else is now facing. Lowercase "raise 2.5"
  // tags beside 12px chips did not show who had raised what (owner,
  // 2026-09-15); "Open", "3-bet", "Bet", "Raise" on the seat and the lead's
  // chips lit up do.
  const lastAct = {};
  let leadPos = null, nBets = 0, maxTo = 0, limped = false, curSt = null;
  for (const e of state.log || []) {
    if (e.kind === "wins" || e.kind === "scripted") continue;
    if (!(e.street === streetIdx || (state.street === "done" && e.street >= 0))) continue;
    if (e.street !== curSt) {
      // preflop the big blind is the first bet: the first raise is an open
      curSt = e.street;
      nBets = e.street === 0 ? 1 : 0;
      maxTo = e.street === 0 ? 1 : 0;
      limped = false;
      leadPos = null;
    }
    const amt = e.amount || 0;
    let word, aggr = false;
    if (e.kind === "bet") {
      nBets = 1; maxTo = amt; aggr = true; word = "Bet";
    } else if (e.kind === "raise" || (e.kind === "allin" && amt > maxTo + 1e-9)) {
      nBets += 1; maxTo = Math.max(maxTo, amt); aggr = true;
      word = e.kind === "allin" ? "All-in"
        : nBets === 2 ? (e.street === 0 && !limped ? "Open" : "Raise")
        : `${nBets}-bet`;
    } else if (e.kind === "allin") {
      word = "All-in";
    } else if (e.kind === "call") {
      word = e.street === 0 && nBets === 1 ? "Limp" : "Call";
      if (e.street === 0 && nBets === 1) limped = true;
    } else {
      word = e.kind.charAt(0).toUpperCase() + e.kind.slice(1);
    }
    if (aggr) leadPos = e.pos;
    lastAct[e.pos] = { ...e, word, aggr };
  }
  if (state.street === "done") leadPos = null;
  for (const pos of tablePositions) {
    const slot = seatSlot(pos, state.hero_pos, tablePositions);
    const div = document.createElement("div");
    div.dataset.pos = pos;
    const folded = !state.active.includes(pos);
    const isHero = pos === state.hero_pos;
    div.className = "seat" + (folded ? " folded" : "") + (isHero ? " hero" : "") +
      (state.to_act === pos && !state.finished ? " to-act" : "");
    // NARROW SCREENS: seats are centred on percentage coordinates, so a
    // seat at x=92% hangs half off a 430px-wide table - the store
    // screenshots showed BTN and SB clipped mid-name on every phone.
    // Pull the extremes inward on small viewports; desktop unchanged.
    let sx = slot.x;
    if (window.innerWidth <= 560) sx = Math.min(86, Math.max(14, sx));
    div.style.left = sx + "%";
    div.style.top = slot.y + "%";
    const cardsDiv = document.createElement("div");
    cardsDiv.className = "cards";
    if (isHero) {
      for (const c of state.hero_cards) cardsDiv.appendChild(cardEl(c, true));
    } else if (reveal[pos]) {
      for (let i = 0; i < 8; i += 2) cardsDiv.appendChild(cardEl(reveal[pos].slice(i, i + 2), true));
    } else if (!folded) {
      for (let i = 0; i < 4; i++) cardsDiv.appendChild(cardEl("back", true));
    }
    const bet = state.contrib[pos] > 0 ?
      `<div class="bet${pos === leadPos ? " lead" : ""}"><span class="chip" aria-hidden="true"></span><b>${fmt(state.contrib[pos])}</b></div>` : "";
    div.innerHTML = "";
    div.appendChild(cardsDiv);
    div.insertAdjacentHTML("beforeend",
      `<div class="plate"><span class="name">${pos}${pos === "BTN" || (tablePositions.length === 2 && pos === "SB") ? '<span class="dealer-btn">D</span>' : ""}${isHero ? " · you" : ""}</span><span class="stack">${fmt(plateStack(pos))}bb</span></div>`);
    if (isHero && state.hero_hand_now) {
      div.insertAdjacentHTML("beforeend", `<div class="handnow">${state.hero_hand_now}</div>`);
    }
    const la = lastAct[pos];
    let tag = "";
    if (la && !isHero && !folded) {
      // the word only: the chips beside it carry the amount, and a call's
      // logged amount is the increment ("call 1.5" beside 2.5 in chips)
      const kindCls = la.aggr ? "aggr" : la.kind === "fold" ? "quit" : "pass";
      tag = `<div class="acttag ${kindCls}${pos === leadPos ? " lead" : ""}">${la.word}</div>`;
    } else if (la && la.kind === "fold") {
      tag = `<div class="acttag quit">Fold</div>`;
    }
    // ONE row, action then chips ("3-bet [10]"): two stacked rows made the
    // phone ring's right-hand seats run into each other
    // a seat on the rim grows its row INWARD, or the far-left word runs
    // off a phone screen
    const narrow = window.innerWidth <= 560;
    // wide felts too, for the outermost seats: their row is wider than the
    // seat and ran past the rail once bets were sized to the felt (2026-09-15)
    const edge = narrow ? (sx <= 22 ? " edge-l" : sx >= 78 ? " edge-r" : "")
      : sx <= 15 ? " edge-l" : sx >= 85 ? " edge-r" : "";
    if (tag || bet) div.insertAdjacentHTML("beforeend", `<div class="betrow${edge}">${tag}${bet}</div>`);
    seats.appendChild(div);
  }

  renderActions();
  renderBanner();
  renderSpotline();
  renderCoach();
  announceGameState();
}

/* Covered-mode context ("solved training spot: SRP CO vs BB at 100bb…",
   depth/pool fallback notes) is per-hand table context, not coaching: it
   lives on a persistent line above the action bar instead of stacking a
   fresh coach card every single hand. */
const SPOTLINE_PREFIXES = [
  "solved training spot:",
  "no fully-solved spots at",
  "no fully-solved matchup available",
  // Instant mode ending a hand at the edge of the library deals the rest
  // of the board and shows down. That is deliberate, but the explanation
  // only went to the coach feed, so at the table it looked like the hand
  // teleported: "I call a turn then it just shows a river card and
  // villain's cards, no betting street" (reported 2026-08-01). It is the
  // one info event that has to be visible where the player is looking.
  "the pre-solved library ends here",
];

function isSpotInfo(text) {
  return SPOTLINE_PREFIXES.some((p) => text.startsWith(p));
}

function renderSpotline() {
  const el = $("spotline");
  if (!el) return;
  const texts = (state.events || [])
    .filter((ev) => ev.type === "info" && ev.text && isSpotInfo(ev.text))
    .map((ev) => ev.text);
  // the correction (a move the solver never makes, stopped until the right
  // one is clicked) rides here too. This ran AFTER renderActions wrote it
  // and wiped it, so a stopped move showed a highlighted button and no
  // reason at all (live, 2026-09-15).
  if (state.correction && state.correction.text) texts.unshift("⚠ " + state.correction.text);
  // a hand written out as text ("Calling 7s7c4d2s is not in the chart")
  // shows as cards, like every other hand on the page (audit D, 2026-09-27)
  el.innerHTML = cardsInText(esc(texts.join(" · ")));
  el.classList.toggle("hidden", !texts.length);
  el.classList.toggle("correction", !!(state.correction && state.correction.text));
}

function fmt(x) { return (Math.round(x * 100) / 100).toString(); }

// a seat's plate: chips behind during the hand, and once it is over what
// the seat holds after the pot is paid (the winner's plate used to keep
// showing start minus what they had put in, audit D 2026-09-27)
function plateStack(pos) {
  if (state.finished && state.stacks_settled && state.stacks_settled[pos] != null) {
    return state.stacks_settled[pos];
  }
  return state.stacks[pos];
}

let adTimer = null;
let _dealing = false;  // a deal is on its way (see newHand)
let _walled = false;   // the last deal met the paywall: no auto-deal until a person deals

// how long a finished hand stays up before auto-deal replaces it
function autoDealDelay(st) {
  const r = st && st.result;
  return r && r.type === "showdown" ? 4000 : 2000;
}

// ONE step, not three. The first one sat on top of the hero's cards to
// explain that Omaha uses two of four - a rule the people who find a PLO
// solver already know - and the third described the coach panel, which now
// shows a worked example of itself. What is left is the only thing a
// stranger cannot work out by looking: that acting is what starts the
// grading, and that the keyboard works. (2026-08-31)
const TUTORIAL_STEPS = [
  { sel: "#actions", text: "Act, and the solver grades it. Numbers are big blinds; F, C and R work too." },
];
let _tut = null;

function tutorialStart() {
  _tut = { i: 0 };
  const ob = document.getElementById("onboard");
  if (ob) ob.classList.add("hidden");
  tutorialStep();
}

function tutorialStep() {
  const oldBox = document.getElementById("tut-box");
  if (oldBox) oldBox.remove();
  document.querySelectorAll(".tut-glow").forEach((e) => e.classList.remove("tut-glow"));
  if (!_tut || _tut.i >= TUTORIAL_STEPS.length) {
    _tut = null;
    try { localStorage.osTutorialDone = "1"; } catch (e) {}
    toast("That is the whole game: play, get graded, leak less. Good luck.", 6000);
    const ob = document.getElementById("onboard");
    if (ob) ob.classList.remove("hidden");
    return;
  }
  const step = TUTORIAL_STEPS[_tut.i];
  const target = document.querySelector(step.sel);
  if (!target) { _tut.i += 1; tutorialStep(); return; }
  target.classList.add("tut-glow");
  const box = document.createElement("div");
  box.id = "tut-box";
  box.className = "gradecard";
  // z-index 38: above the table, BELOW every modal backdrop (40) so a
  // dialog that opens mid-walkthrough is never covered by the tip
  box.style.cssText = "position:fixed;z-index:38;max-width:min(300px,calc(100vw - 20px));padding:12px;box-shadow:0 12px 40px rgba(0,0,0,.6)";
  box.innerHTML = `<div class="note" style="text-transform:none;letter-spacing:normal">${step.text}</div>
    <div style="margin-top:8px;display:flex;gap:8px">
      <button class="toggle" id="tut-next">${_tut.i === TUTORIAL_STEPS.length - 1 ? "Done" : "Next"}</button>
      <button class="toggle" id="tut-skip">Skip</button>
      <span class="note" style="align-self:center">${_tut.i + 1} of ${TUTORIAL_STEPS.length}</span>
    </div>`;
  document.body.appendChild(box);
  const r = target.getBoundingClientRect();
  const bw = Math.min(300, window.innerWidth - 20);
  const top = Math.max(10, Math.min(window.innerHeight - 160, r.top - 10 - 120 > 0 ? r.top - 130 : r.bottom + 10));
  const left = Math.max(10, Math.min(window.innerWidth - bw - 10, r.left));
  box.style.top = top + "px";
  box.style.left = left + "px";
  box.querySelector("#tut-next").onclick = () => { _tut.i += 1; tutorialStep(); };
  box.querySelector("#tut-skip").onclick = () => { _tut = null; tutorialStep(); };
}

function tutorialDue() {
  return localStorage.osTutorialDone !== "1" && !localStorage.osSettings;
}

function maybeTutorial() {
  if (_tut) return;
  // RETIRED 2026-08-31. Three popups met a first-time visitor: the welcome
  // choice, this walkthrough, and the four-tip corner tour. The action bar
  // is labelled, the keyboard hints live under the header (?), and the
  // coach panel now shows a worked example of itself, so none of what this
  // said was worth an interruption before the first hand. The step data,
  // the Escape handling and the positioning code stay put: they are still
  // reachable from the help modal and are covered by the a11y tests.
  try { localStorage.osTutorialDone = "1"; } catch (e) {}
  return;
  /* eslint-disable no-unreachable */
  // never start the walkthrough under an open dialog (the welcome card,
  // sign-in, upgrade): on a phone the two stacked and neither could be
  // read. Retry once the dialog is gone.
  if (document.querySelector(".modal-backdrop:not(.hidden)")) {
    clearTimeout(maybeTutorial._t);
    maybeTutorial._t = setTimeout(maybeTutorial, 1500);
    return;
  }
  if (tutorialDue() && state && !state.finished && !document.getElementById("tut-box")) {
    tutorialStart();
  }
  /* eslint-enable no-unreachable */
}

function renderActions() {
  const bar = $("actions");
  maybeTutorial();
  bar.innerHTML = "";
  clearTimeout(adTimer);
  if (state.finished) {
    const b = document.createElement("button");
    b.className = "abtn next";
    b.innerHTML = "Next hand ▶<kbd>space</kbd>";
    b.onclick = newHand;
    bar.appendChild(b);
    const r = document.createElement("button");
    r.className = "abtn";
    r.textContent = "Replay";
    r.onclick = () => openReplayer(state.id);
    bar.appendChild(r);
    if (state.postflop_players && state.postflop_players.length > 1) {
      const x = document.createElement("button");
      x.className = "abtn";
      x.textContent = "Bot ranges";
      x.title = "see the range model each bot decided with this hand";
      x.onclick = () => openRanges(state.id);
      bar.appendChild(x);
    }
    if ($("chk-autodeal") && $("chk-autodeal").checked && !_walled) {
      // re-check at FIRE time and RESCHEDULE rather than die: a timer that
      // fired once into a hidden tab used to kill auto-deal for the session.
      // Any open dialog holds it (audit D, 2026-09-27: it dealt behind the
      // sign-in sheet and the Premium sheet, spending sample hands nobody
      // saw), and the wall stops it outright (_walled, set by the 402).
      const retry = () => {
        if (!(state && state.finished) || _walled) return;
        if (document.hidden || modalOpen() || _dealing) { adTimer = setTimeout(retry, 1700); return; }
        newHand({ auto: true });
      };
      // a showdown needs reading time: whose cards, which hand won. 1.7s
      // was gone before the river card had finished turning over.
      adTimer = setTimeout(retry, autoDealDelay(state));
    }
    return;
  }
  if (!state.legal || state.legal.length === 0) return;
  if (state.action_note && typeof announce === "function"
      && state.action_note !== _ann.actionNote) {
    _ann.actionNote = state.action_note;
    announce(state.action_note);
  }
  if (state.action_note) {
    // Instant mode filtered hero's options to the solved library: say WHY
    // the usual buttons aren't all here, right where the buttons are
    const n = document.createElement("div");
    n.className = "note actnote";
    n.textContent = "ⓘ " + state.action_note;
    bar.appendChild(n);
  }
  let betIdx = 0;
  for (const a of state.legal) {
    const b = document.createElement("button");
    let label = a.kind, cls = a.kind, payload = { kind: a.kind }, hint = "";
    if (a.kind === "call") { label = `Call<small>${fmt(a.amount)}</small>`; hint = "C"; }
    else if (a.kind === "check") { label = "Check"; hint = "C"; }
    else if (a.kind === "fold") { label = "Fold"; hint = "F"; }
    else if (a.kind === "raise") { label = `Raise pot<small>to ${fmt(a.to)}</small>`; hint = "R"; }
    else if (a.kind === "bet") {
      betIdx += 1;
      // stack-capped sizes: three "Bet 33%/75%/Pot" buttons all costing
      // the full stack used to render as three identical small-looking
      // bets — label the shove honestly and collapse the duplicates
      const behind = state.stacks ? state.stacks[state.hero_pos] : null;
      const allin = behind != null && a.amount >= behind - 0.01;
      const dup = state.legal.some((o, j) => o.kind === "bet" &&
        j < state.legal.indexOf(a) && Math.abs(o.amount - a.amount) < 0.01);
      if (dup) { betIdx -= 1; continue; }  // keep hints 1..n contiguous
      label = allin
        ? `All-in<small>${fmt(a.amount)}</small>`
        : `${a.name === "pot" ? "Pot" : "Bet " + Math.round(a.frac * 100) + "%"}<small>${fmt(a.amount)}</small>`;
      cls = "bet"; payload = { kind: "bet", frac: a.frac }; hint = String(betIdx);
    } else label = a.kind[0].toUpperCase() + a.kind.slice(1);
    b.className = "abtn " + cls;
    b.innerHTML = label + (hint ? `<kbd>${hint}</kbd>` : "");
    b.onclick = () => { b.disabled = true; act(payload); };
    // CORRECTION MODE: hero picked an action the spot does not train. The
    // mistake is already graded; now show the answer instead of playing it
    // for them. Everything but the solver's action is greyed out and dead,
    // that one is highlighted, and they have to click it to continue - a
    // beat long enough to actually read, which auto-playing never gave.
    if (state.correction && state.correction.expected) {
      // postflop corrections can name a specific bet size: only that
      // size's button is the answer, the other bet buttons stay dead
      const fracOk = state.correction.frac == null || a.kind !== "bet"
        || Math.abs(a.frac - state.correction.frac) < 1e-6;
      if (a.kind === state.correction.expected && fracOk) {
        b.classList.add("correct-answer");
      } else {
        b.classList.add("wrong-answer");
        b.disabled = true;
        b.onclick = null;
      }
    }
    bar.appendChild(b);
  }
  // BOT TABLE FREE SIZING: a legal raise/bet carrying slider bounds
  // gets a size control next to the shortcut buttons. Server clamps to
  // the exact pot-limit bounds whatever this sends.
  const sizable = !state.correction && (
    state.legal.find((a) => a.kind === "raise" && a.min_to != null)
    || state.legal.find((a) => a.kind === "bet" && a.min_amount != null));
  const sizerOk = sizable && (sizable.kind === "raise"
    ? sizable.max_to > sizable.min_to + 0.009
    : sizable.max_amount > sizable.min_amount + 0.009);
  if (sizerOk) bar.appendChild(buildSizer(sizable));
  const note = $("spotline");
  if (note && state.correction && state.correction.text) {
    note.textContent = "⚠ " + state.correction.text;
    note.classList.remove("hidden");
  }
  // MOVE FOCUS TO THE ONE LIVE BUTTON. Correction mode disables every
  // action except the right one, including the button the player just
  // pressed, so keyboard focus fell to <body> and the only way onward
  // was to Tab back through the page hunting for the single control that
  // still worked. A screen reader was told nothing at all.
  // Once per correction: re-running on every poll would yank focus out
  // from under anyone reading the explanation.
  if (state.correction && state.correction.expected) {
    // the hand's own id is `id`, not hand_id (see Hand.public_state), and
    // the street is in the key so a second correction in the same hand
    // still moves focus
    const key = `${state.id || ""}:${state.street || ""}:${state.correction.expected}`;
    if (correctionFocused !== key) {
      correctionFocused = key;
      const btn = bar.querySelector(".correct-answer");
      if (btn) {
        btn.focus({ preventScroll: true });
        announce(`${state.correction.text || "That is not the trained line."} `
          + `Press ${btn.textContent.trim()} to continue.`);
      }
    }
  } else {
    correctionFocused = null;
  }
}

// Bot-table size control: slider + number box + one confirm button.
// Kept as one row inside the action bar; server-side clamping is the
// authority, this only makes honest values easy to pick.
function buildSizer(a) {
  const isRaise = a.kind === "raise";
  const min = isRaise ? a.min_to : a.min_amount;
  const max = isRaise ? a.max_to : a.max_amount;
  const wrap = document.createElement("div");
  wrap.className = "sizer";
  const range = document.createElement("input");
  range.type = "range";
  range.min = String(min);
  range.max = String(max);
  range.step = "0.5";
  range.value = String(max);
  range.setAttribute("aria-label", isRaise ? "raise size" : "bet size");
  const num = document.createElement("input");
  num.type = "number";
  num.min = String(min);
  num.max = String(max);
  num.step = "0.5";
  num.value = String(max);
  num.setAttribute("aria-label", isRaise ? "raise to amount in big blinds" : "bet amount in big blinds");
  const btn = document.createElement("button");
  btn.className = "abtn bet";
  const setLabel = (v) => {
    btn.innerHTML = (isRaise ? `Raise to<small>${fmt(v)}</small>` : `Bet<small>${fmt(v)}</small>`);
  };
  setLabel(max);
  const clamp = (v) => Math.min(max, Math.max(min, v));
  // the range input snaps to min + k*0.5, so a cap like 97.37 (the pot
  // or the stack) was unreachable by dragging: the right end bet 97 and
  // left a sliver behind. The last notch IS the cap.
  range.oninput = () => {
    let v = parseFloat(range.value);
    if (max - v < 0.5 - 1e-9) v = max;
    num.value = String(v);
    setLabel(v);
  };
  num.oninput = () => {
    const v = parseFloat(num.value);
    if (!isNaN(v)) { range.value = String(clamp(v)); setLabel(clamp(v)); }
  };
  btn.onclick = () => {
    const v = clamp(parseFloat(num.value) || max);
    btn.disabled = true;
    act(isRaise ? { kind: "raise", raise_to: v } : { kind: "bet", amount: v });
  };
  wrap.appendChild(range);
  wrap.appendChild(num);
  wrap.appendChild(btn);
  return wrap;
}

// which correction we have already moved focus for, so a re-render does
// not steal focus back mid-read
let correctionFocused = null;

/* What hero actually lost on a hand somebody else won: hero's own net,
   never the pot. The banner said "You lose 8.5" for the whole pot on every
   fold result hero did not win, including a Play hand hero folded preflop
   with nothing in while the bots played on (audit 2026-09-27). */
function lostText(r, head) {
  const net = r && r.net && state && state.hero_pos in r.net ? Number(r.net[state.hero_pos]) : NaN;
  if (!(net < -0.005)) return head;
  return `${head}, you lose ${fmt(-net)}`;
}

function renderBanner() {
  const el = $("banner");
  if (state.finished && state.result) {
    const r = state.result;
    let text = "";
    if (r.type === "uncontested") text = r.hero_won ? `You win ${fmt(r.pot)} uncontested` : `${r.winner} takes it`;
    else if (r.type === "void") text = "Hand voided: off the solved line (no chips)";
    else if (r.type === "hero_folded") text = "You folded";
    else if (r.type === "fold") text = r.hero_won ? `Villain folds, you win ${fmt(r.pot)}` : lostText(r, `${r.winner} wins ${fmt(r.pot)}`);
    else if (r.type === "showdown") text = r.split ? "Split pot" : (r.hero_won ? `You win ${fmt(r.pot)} at showdown` : `${r.winner} wins ${fmt(r.pot)}`);
    el.textContent = text;
    // a void is neutral (no chips moved) — style it that way, not like a loss
    el.classList.toggle("voided", r.type === "void");
    el.classList.add("show");
  } else {
    el.classList.remove("show");
  }
}

/* ---------------- coach feed ---------------- */

const coachItems = []; // {seq, street, data, decisionId}
const sessionMistakes = { 1: 0, 2: 0, 3: 0 }; // per-street mistake counts (leak nudges)

// Player-facing text for a decision the server could not grade. The stored
// note is written for us, not for them: "cannot solve this spot: range
// collapsed to 1 combo(s)" was going straight onto a live coaching card.
// Say what happened, and make clear it is not a mistake they made.
function gradeFailText(why) {
  const raw = String(why || "");
  if (/collapsed/.test(raw)) {
    return "Not graded: by this point villain's range had narrowed to almost "
      + "nothing, so there was no meaningful spot left to solve. This is a "
      + "rare line, not a mistake on your part.";
  }
  if (/off ?tree|left solved tree|not in tree/i.test(raw)) {
    return "Not graded: this line runs outside the solved bet-size tree, so "
      + "there is no solver answer to compare your action against.";
  }
  // A failed grade is final: nothing re-grades it. This used to promise
  // a background retry for every solver or grader
  // error, including grader crashes that no retry ever revisits.
  if (/upstream solve failed|solver|error/i.test(raw)) {
    return "Not graded: the solve for this spot did not complete, so there is "
      + "no solver answer to compare this decision against.";
  }
  return raw ? "Not graded: " + raw
             : "Not graded: this line runs outside the solved tree.";
}

// postflop grades resolve seconds AFTER the action (solver round-trip);
// without this poll they only ever surfaced in the Review tab
async function pollPendingGrades() {
  const pending = coachItems.filter((c) => c.data.status === "pending");
  if (!pending.length) return;
  // limit must exceed the decision backlog a slow solve can accumulate:
  // at 25, a pending row scrolled out of the window after ~a dozen hands
  // and its card span on "analysing…" forever
  const res = await fetch("/api/review?limit=200").then((r) => r.json()).catch(() => null);
  if (!res) return;
  let changed = false;
  for (const item of pending) {
    // match by seq, not action label: the engine event says "raise" but
    // the stored decision label is "raise 14.0" — a string match left
    // every check-raise spinning on "analysing…" forever
    const d = res.decisions.find((d) =>
      d.hand_id === item.handId && d.street === item.data.street &&
      d.seq === item.seq && (d.status === "done" || d.status === "failed"));
    if (!d) continue;
    changed = true;
    if (d.status === "failed") {
      // show the server's actual reason (off-tree line, solver error) so
      // "not graded" isn't a mystery, but say it in the player's language:
      // the raw note is solver-internal and reads like a crash. A live
      // card said "not graded: cannot solve this spot: range collapsed to
      // 1 combo(s)", which tells a poker player nothing about what
      // happened or whether it was their fault.
      const why = d.grade && d.grade.note ? d.grade.note :
        (d.grade && d.grade.grade && d.grade.grade.note) || "";
      item.data = { ...item.data, status: "failed", note: gradeFailText(why) };
      continue;
    }
    const g = d.grade.grade;
    item.data = {
      ...item.data, status: "done", severity: g.severity, full: g,
      explain: g.explain, why_short: g.why_short, best_action: g.best,
    };
    item.fresh = true;
    if (typeof announce === "function") {
      announce(`${STREET_NAMES[d.street]} decision graded: ${g.severity}` +
        (g.severity !== "ok" ? `. Best was ${g.best}, ${g.ev_loss_bb.toFixed(2)} big blinds lost.` : "."));
    }
    if (["mistake", "blunder"].includes(g.severity)) {
      sfx("bad");
      const n = (sessionMistakes[d.street] = (sessionMistakes[d.street] || 0) + 1);
      if (n >= 3) {
        item.leakNote = `${n} ${STREET_NAMES[d.street].toLowerCase()} mistakes this session, this street is leaking.`;
      }
    } else if (g.severity === "ok") sfx("ok");
  }
  if (changed) {
    // rebuild affected hand summaries: they were built while grades were
    // still pending and froze at "clean hand · N still analysing" even
    // after a blunder landed directly beneath them
    for (const sum of coachItems.filter((c) => c.seq === "summary")) {
      const graded = coachItems.filter((c) => c.handId === sum.handId &&
        c.data.type === "grade" && !String(c.seq).startsWith("note") && c.seq !== "summary");
      if (!graded.length) continue;
      const sevs = graded.map((c) => c.data.severity || c.data.status);
      const worst = ["blunder", "mistake", "inaccuracy"].find((s) => sevs.includes(s));
      sum.data.nFailed = sevs.filter((s) => s === "failed").length;
      sum.data.worst = worst || (sum.data.nFailed ? "ungraded" : "clean");
      sum.data.nPending = sevs.filter((s) => s === "pending").length;
      sum.data.nDecisions = graded.length;
    }
    if (state) renderCoachList();
  }
}
setInterval(() => { pollPendingGrades().catch(() => {}); }, 3000);

let playNoteShown = false;   // the Play "not graded" notice, once a session

/* A trainer-rule note from the hand log, as the coach card says it. The
   server writes whole sentences; a note in the old one-clause form ("last
   opponent stays in, folding you out preflop teaches nothing") is made into
   one rather than shown as a lowercase run-on (audit 2026-09-27). */
function trainerNoteText(note) {
  let t = String(note || "").replace(/^trainer:\s*/, "").trim();
  if (!t) return "";
  t = t.charAt(0).toUpperCase() + t.slice(1);
  if (!/[.!?]$/.test(t)) t += ". Your preflop action was still graded normally.";
  return t;
}

function renderCoach() {
  for (const ev of state.events || []) {
    // info events (persona notice, match restart, covered-line notes)
    // surface as info cards — they used to be silently dropped
    if (ev.type === "info" && ev.text) {
      if (isSpotInfo(ev.text)) continue; // shown on the spot line over the table
      const seq = "info:" + ev.text;
      if (!coachItems.find((c) => c.handId === state.id && c.seq === seq)) {
        // collapse repeats: if the top of the feed is already the identical
        // info text (e.g. a void note two hands running), don't stack another
        const top = coachItems[0];
        if (!(top && top.data.severity === "info" && top.data.note === ev.text)) {
          coachItems.unshift({ handId: state.id, seq, ts: Date.now(), data: {
            type: "grade", street: 0, status: "skipped", severity: "info",
            action: "", note: ev.text,
          }});
        }
      }
      continue;
    }
    if (ev.type !== "grade") continue;
    if (!coachItems.find((c) => c.handId === state.id && c.seq === ev.seq)) {
      coachItems.unshift({ handId: state.id, seq: ev.seq, ts: Date.now(), data: ev, fresh: true });
      if (window.onNewGrade) onNewGrade(ev);
    }
  }
  // trainer-rule notes (e.g. "last opponent stays in") surface as info cards
  (state.log || []).forEach((e, i) => {
    if (!e.note || !e.note.startsWith("trainer:")) return;
    const seq = `note${i}`;
    if (!coachItems.find((c) => c.handId === state.id && c.seq === seq)) {
      coachItems.unshift({ handId: state.id, seq, ts: Date.now(), data: {
        type: "grade", street: e.street, status: "skipped", severity: "info",
        action: `${e.pos} ${e.kind}`,
        note: trainerNoteText(e.note),
      }});
    }
  });
  // post-hand summary: one card that wraps the hand up in place
  if (state.finished && state.result && !coachItems.find((c) => c.handId === state.id && c.seq === "summary")) {
    const graded = coachItems.filter((c) => c.handId === state.id && c.data.type === "grade" && !String(c.seq).startsWith("note") && c.seq !== "summary");
    if (graded.length) {
      const sevs = graded.map((c) => c.data.severity || c.data.status);
      const worst = ["blunder", "mistake", "inaccuracy"].find((s) => sevs.includes(s));
      const nFailed = sevs.filter((s) => s === "failed").length;
      // ONE card per finished hand on top of its grades, not a stack of
      // notes: an all-in QQ five-bet's grade sat third under the summary,
      // the "last opponent stays in" note and a runout note, with its why
      // collapsed (owner, 2026-09-15). The notes ride inside the summary.
      const notes = [];
      for (let i = coachItems.length - 1; i >= 0; i--) {
        const c = coachItems[i];
        if (c.handId === state.id && c.data.severity === "info"
            && (String(c.seq).startsWith("info:") || String(c.seq).startsWith("note"))) {
          notes.unshift(c.data.note);
          coachItems.splice(i, 1);
        }
      }
      coachItems.unshift({ handId: state.id, seq: "summary", ts: Date.now(), data: {
        type: "summary", street: 0, notes,
        banner: $("banner").textContent,
        nDecisions: graded.length,
        nPending: sevs.filter((s) => s === "pending").length,
        nFailed,
        // an ungraded decision is NOT a clean hand: saying "clean" when
        // nothing was graded told users they played well on no evidence
        worst: worst || (nFailed ? "ungraded" : "clean"),
      }});
    } else if (($("game-mode") || {}).value === "bots") {
      // Play hands are not graded, so without this the feed kept showing
      // the previous TRAINING hand's "Hand done, CO wins 76.5" under a
      // Play hand the user had just won (seen 2026-08-23 on mobile)
      coachItems.unshift({ handId: state.id, seq: "summary", ts: Date.now(), data: {
        // handOver: the card is the hand's result, not a preflop decision
        // (audit D 2026-09-27: "PREFLOP ... at showdown" on every Play hand)
        type: "grade", street: 0, handOver: true, status: "skipped", severity: "info", action: "",
        // "You win 2.5 uncontested Play hands are not graded" ran the
        // banner into the notice, and the notice repeated on every hand
        // (2026-09-15): a full stop, and the explanation once a session
        note: (() => {
          let b = ($("banner").textContent || "Hand over.").trim();
          if (!/[.!?]$/.test(b)) b += ".";
          if (playNoteShown) return b;
          playNoteShown = true;
          return b + " Play hands are not graded; your profit and all-in EV lines are in Stats.";
        })(),
      }});
    }
  }
  // bound the feed: a long session otherwise accumulates cards forever
  // (they were only ever displayed 30 at a time but the array grew without
  // limit, and every poll/dedupe scan walked all of it)
  if (coachItems.length > 60) coachItems.length = 60;
  renderCoachList();
}

// A REAL graded decision, kept verbatim from the live corpus (turn
// KcQd7h8c, hero KdQhQs4s, called a bet holding a set of queens against a
// range that is 85% pair-or-worse). Nothing here is invented: the whys are
// the product's own, so the example cannot promise more than it delivers.
const DEMO_GRADE = {
  street: 2,
  hand: "KdQhQs4s",
  severity: "blunder",
  action: "call",
  status: "done",
  full: {
    explain: "The solver strongly prefers raise to 34.00 (86%): EV 13.51 vs 9.58 for your " +
      "call (-3.93 bb, 46.2% of the pot). At about 73% equity vs the range villain arrives " +
      "with, this is a value raise: worse hands still pay it. His bet is light on value: " +
      "only 2% of the hands he takes this line with actually beat you, and 85% is a pair " +
      "or worse that can only win by bluffing. That is why the solver gives the line no " +
      "respect.",
    actions: ["fold", "call", "raise to 34.00"],
    strategy: [0.01, 0.13, 0.86],
    chosen: "call",
    best: "raise to 34.00",
    ev_loss_bb: 3.93,
    loss_pct_pot: 46.2,
    notes: [],
  },
};

function demoPanel() {
  const wrap = document.createElement("div");
  wrap.className = "demowrap";
  const lead = document.createElement("div");
  lead.className = "demolead";
  lead.innerHTML = "<b>Act on the hand and this fills in.</b>" +
    "<span>Here is a real one, so you know what you are getting:</span>";
  wrap.appendChild(lead);
  const card = gradeCard(DEMO_GRADE, null, true);
  card.classList.add("demo");
  wrap.appendChild(card);
  const foot = document.createElement("div");
  foot.className = "demofoot";
  foot.innerHTML = "Every decision, every street, in plain English. " +
    "<button class=\"minibtn\" onclick=\"$('help-modal').classList.remove('hidden')\">" +
    "how it works &middot; 20 seconds</button>";
  wrap.appendChild(foot);
  return wrap;
}

function renderCoachList() {
  const panel = $("panel-coach");
  panel.innerHTML = "";
  if (!coachItems.length) {
    // an empty panel with a promise in it was the whole first screen; show
    // the product instead (2026-08-31)
    try { panel.appendChild(demoPanel()); } catch (e) {
      panel.innerHTML = `<div class="empty"><b>Play a hand.</b><br>` +
        `Every decision you make gets graded right here.</div>`;
    }
  }
  let prevHand = null;
  // the first REAL grade in the feed opens its why: a summary or an info
  // note sitting on top used to take the "top card is open" slot
  const firstGradeIdx = coachItems.slice(0, 30).findIndex((c) =>
    c.data.type === "grade" && c.data.severity !== "info");
  coachItems.slice(0, 30).forEach((item, idx) => {
    // subtle separator where the feed crosses into an earlier hand
    if (idx > 0 && item.handId !== prevHand) {
      const sep = document.createElement("div");
      sep.className = "handsep";
      sep.textContent = item.ts
        ? new Date(item.ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
        : "earlier hand";
      panel.appendChild(sep);
    }
    prevHand = item.handId;
    if (item.data.type === "summary") {
      const d = document.createElement("div");
      d.className = "gradecard summarycard";
      const s = item.data;
      const clean = s.worst === "clean";
      const ungraded = s.worst === "ungraded";
      const chip = clean ? (s.nPending ? "grading…" : "clean hand")
        : ungraded ? "not graded" : "worst: " + s.worst;
      d.innerHTML = `<div class="head"><span class="street">Hand done</span>
        <span class="sev ${clean ? "ok" : ungraded ? "pending" : s.worst}">${chip}</span>
        <span style="flex:1"></span><span class="note">${s.nDecisions} decision${s.nDecisions === 1 ? "" : "s"}</span></div>
        <div class="note">${esc(s.banner || "")}${s.nPending ? ` · ${s.nPending} still analysing` : ""}${s.nFailed ? ` · ${s.nFailed} outside the solved library` : ""}</div>`
        + (s.notes && s.notes.length
          ? `<ul class="sumnotes">${s.notes.map((n) => `<li>${esc(n)}</li>`).join("")}</ul>` : "");
      panel.appendChild(d);
      return;
    }
    // A mistake or blunder NEVER folds its Why away. Only the top card
    // used to render expanded, so an async-graded blunder lower in the
    // list collapsed its reasoning to one small word - reported twice on
    // 2026-08-01 as "says blunder but no explanation". Fresh cards open
    // too (the fresh flag is read before gradeCard clears it).
    const openWhy = idx === 0 || idx === firstGradeIdx || !!item.fresh ||
      ["mistake", "blunder"].includes(item.data.severity);
    panel.appendChild(gradeCard(item.data, item, openWhy));
  });
}

function gradeCard(g, item, expand = true) {
  const div = document.createElement("div");
  // info cards (trainer notes, void explanations) read as neutral context,
  // visually distinct from real grades
  const muted = g.severity === "info" || g.status === "failed";
  div.className = "gradecard" + (item && item.fresh && !muted ? " fresh" : "") +
    (muted ? " infocard" : "");
  if (item) item.fresh = false;
  const streetName = g.handOver ? "Hand done" : (STREET_NAMES[g.street] || "");
  let sev = g.severity || g.status;
  let sevLabel = sev;
  if (g.status === "pending") { sev = "pending"; sevLabel = "analysing"; }
  let head = `<div class="head"><span class="street">${streetName}</span>
    ${g.hand ? `<span class="combo">${comboChips(g.hand)}</span>` : ""}
    <span class="sev ${sev}">${g.status === "pending" ? '<span class="spinner"></span>' : ""}${sevLabel}</span>
    <span style="flex:1"></span><span class="chosen-act">${g.action || ""}</span></div>`;
  let body = "";
  if (g.status === "done" && g.full) {
    // resolved postflop grade delivered in place: verdict, why, then numbers
    const fg = g.full;
    if (fg.explain || fg.why_short) body += whyBlock(fg.why_short, fg.explain, expand);
    body += freqBars(fg.actions, fg.strategy.map((f) => ({ f })), fg.chosen, null);
    const ci = fg.actions.indexOf(fg.chosen);
    const mixNote = ci >= 0 && fg.strategy[ci] >= 0.10 && sev !== "ok"
      ? `<span class="mixchip" title="the solver itself takes your action this often, near-mixed spot">mix ${(fg.strategy[ci] * 100).toFixed(0)}%</span>` : "";
    body += `<div class="evloss">chose <b>${fg.chosen}</b> · best <b>${fg.best}</b> ·
      EV loss <b class="${fg.ev_loss_bb > 0.02 ? "pos" : "zero"}">${fg.ev_loss_bb.toFixed(2)} bb</b>
      (${(+fg.loss_pct_pot).toFixed(1)}% pot) ${mixNote}</div>`;
    // grading disclosures (nearest tree size, substituted combo, sampled
    // 3-way solver) — an approximated grade must not present as exact
    if (fg.notes && fg.notes.length) body += `<div class="note">${fg.notes.map(esc).join(" · ")}</div>`;
    if (item && item.leakNote) body += `<div class="note leaknote">💧 ${esc(item.leakNote)}</div>`;
  } else if (g.status === "done" && g.no_data) {
    // untrained placeholder row: no frequency bars, be explicit that the
    // solver does NOT know this spot instead of showing a fake 50/50
    body += `<div class="note" style="color:var(--amber,#f0b429)">⚠ ${noDataReasonText(g)}. `
      + `${g.rescue_evs ? "Graded by direct EV against villain's actual range instead."
                        : "Treat this as ungraded rather than approved."}</div>`;
    if (g.rescue_evs) {
      // the server computed real numbers — show them, don't just allude
      const evs = Object.entries(g.rescue_evs).filter(([k]) => !k.startsWith("_"));
      evs.sort((x, y) => y[1] - x[1]);
      // An action can be listed with the TOP EV and still not be "best":
      // a raise whose edge rests on fold equity, with under-50% equity when
      // called, is deliberately not counted against a passive choice. Say
      // so on the row itself. A live card read "raise +16.87 / call +1.16 /
      // best: call" with nothing explaining it, which just looks broken.
      const disc = g.rescue_evs._discounted;
      for (const [k, v] of evs) {
        const ch = g.action === k ? " chosen" : "";
        const off = disc === k ? " discounted" : "";
        const tag = disc === k ? ` <span class="tag">not counted</span>` : "";
        body += `<div class="freqrow${ch}${off}"><span class="lab">${esc(k)}${tag}</span>
          <span style="flex:1"></span><span class="val">EV ${v >= 0 ? "+" : ""}${v.toFixed(2)} bb</span></div>`;
      }
      if (disc && g.rescue_evs._discounted_why) {
        body += `<div class="note">${esc(disc)} is not counted as best: it `
          + `${esc(g.rescue_evs._discounted_why)}.</div>`;
      }
      body += rescueMathNote(g.rescue_evs);
      if (g.best_action) body += `<div class="evloss">best: <b>${esc(g.best_action)}</b> (direct EV)</div>`;
    }
    if (g.explain || g.why_short) body += whyBlock(g.why_short, g.explain, expand);
  } else if (g.status === "done" && g.dist) {
    body += freqBars(Object.keys(g.dist), Object.values(g.dist).map((p) => ({ f: p })),
      distChosenKey(g.dist, g.action), null);
    // in words: how often the chart makes YOUR move, and which chart. It
    // read "freq loss 1 (HJ vs UTG vs_open)" (audit D, 2026-09-27)
    const ck = distChosenKey(g.dist, g.action);
    const cf = ck != null && g.dist[ck] != null ? Math.round(g.dist[ck] * 100) : null;
    const howOften = cf == null ? ""
      : cf === 0 ? " · the chart never makes your move"
      : ` · the chart makes your move <b class="${g.loss_freq > 0.15 ? "pos" : "zero"}">${cf}%</b> of the time`;
    body += `<div class="evloss">best: <b>${esc(g.best_action)}</b>${howOften} <span class="note">(${g.range_file ? esc(plainRange(g.range_file)) : "solved range"})</span></div>`;
    if (g.explain || g.why_short) body += whyBlock(g.why_short, g.explain, expand);
  } else if (g.status === "done") {
    // any OTHER done shape (no full, no dist, no no_data): this branch
    // did not exist, so a grade event in an unexpected shape rendered as
    // a bare severity badge - "it says blunder but no explanation"
    // (reported live 2026-08-01). Whatever else is missing, show the
    // explanation if the server sent one, and never leave a bad verdict
    // standing with no why at all.
    if (g.explain || g.why_short) body += whyBlock(g.why_short, g.explain, expand);
    else if (sev === "mistake" || sev === "blunder") {
      body += `<div class="note">Marked ${esc(sevLabel)} against the solved range for this seat; the detailed note did not arrive with this card.</div>`;
    }
    if (g.best_action) body += `<div class="evloss">best: <b>${esc(g.best_action)}</b></div>`;
  } else if (g.status === "pending") {
    // Instant never solves live (hand.no_live_solves): its postflop grade is
    // read from the stored solution by the grading worker, and only waits
    // for that worker and the 3s poll. "Solving this spot" told an Instant
    // player the opposite of Instant's promise (audit D, 2026-09-27).
    body += instantMode()
      ? `<div class="note">Reading the stored solution for this spot… the grade lands right here in a moment.</div>`
      : `<div class="note">Solving this spot… a spot the library does not hold yet takes the solver several minutes, and up to half an hour for some heads-up flops. The grade lands right here when it is done; you can keep playing meanwhile.</div>`;
  } else if (g.note) {
    body += `<div class="note">${esc(g.note)}</div>`;
  }
  div.innerHTML = head + body;
  return div;
}

// The short plain answer first, the full reasoning one tap away (owner,
// 2026-09-15: "the whys are good but very long ... a lot shorter and
// beginner friendly"). A grade without a short why renders as before.
function whyBlock(short, full, open = true) {
  if (!short) return full ? explainBlock(full, open) : "";
  // Settings > "full explanation by default" opens the detail on every card
  let detail = false;
  try { detail = localStorage.osWhyDetail === "1"; } catch (e) {}
  return `<div class="whyshort">${cardsInText(esc(short))}</div>`
    + (full ? `<details class="coachtext more"${detail ? " open" : ""}><summary>More detail</summary><div>${full}</div></details>` : "");
}

function explainBlock(text, open = true) {
  return `<details class="coachtext"${open ? " open" : ""}><summary>Why</summary><div>${text}</div></details>`;
}

// the event's action is engine vocabulary ("raise"/"call") but preflop
// dist keys are range-file vocabulary ("3bet"/"limp") — translate so the
// row the user actually took gets highlighted
function distChosenKey(dist, action) {
  let k = action;
  if (k && dist && !(k in dist)) {
    const alts = { raise: ["3bet", "4bet", "5bet"], call: ["limp"] }[k] || [];
    k = alts.find((x) => x in dist) || k;
  }
  return k;
}

function freqBars(actions, rows, chosenLabel, evs) {
  let html = "";
  actions.forEach((a, i) => {
    // tolerate a strategy/dist array shorter than actions, or a non-numeric
    // entry: a malformed grade payload used to throw on rows[i].f here and
    // take the whole coach/review render down with it, leaving the panel
    // half-built. A missing frequency reads as 0%, not a crash.
    const raw = rows && rows[i] ? rows[i].f : 0;
    const f = Number.isFinite(raw) ? raw : 0;
    const cls = actionColor(a, i);
    // exact label match first; first-word fallback ONLY when unambiguous
    // (prefix matching used to light up every bet size as "chosen")
    let chosen = "";
    if (chosenLabel) {
      if (a === chosenLabel) chosen = " chosen";
      else if (!actions.includes(chosenLabel)) {
        const w = chosenLabel.split(" ")[0];
        if (a.split(" ")[0] === w && actions.filter((x) => x.split(" ")[0] === w).length === 1) chosen = " chosen";
      }
    }
    const evRaw = evs && Number.isFinite(evs[i]) ? evs[i] : null;
    const ev = evs ? `<span class="val">EV ${evRaw == null ? "n/a" : evRaw.toFixed(2)}</span>` : `<span class="val">${(f * 100).toFixed(0)}%</span>`;
    // The colour of the bar encodes the action family (call/fold/bet), but it
    // is never the ONLY signal: the action name is spelled out in .lab and the
    // number in .val. The bar itself is decoration, so hide it from screen
    // readers, which would otherwise announce an empty graphic between the two.
    html += `<div class="freqrow${chosen}"><span class="lab">${a}</span>
      <span class="bar" aria-hidden="true"><i class="${cls}" style="width:${Math.max(2, f * 100)}%"></i></span>${ev}</div>`;
  });
  return html;
}

function actionColor(label, i) {
  if (label.startsWith("check") || label.startsWith("call") || label.startsWith("limp")) return "act-check";
  if (label.startsWith("fold")) return "act-fold";
  const n = ["act-bet0", "act-bet1", "act-bet2"];
  return n[i % 3];
}

function stratRow(combo, strat, actions, extraCls = "") {
  let bars = "", acc = 0;
  actions.forEach((a, i) => {
    const w = strat[i] * 100;
    bars += `<i class="${actionColor(a, i)}" style="left:${acc}%;width:${w}%"></i>`;
    acc += w;
  });
  return `<div class="freqrow ${extraCls}"><span class="lab mono">${combo}</span><span class="bar">${bars}</span><span class="val"></span></div>`;
}


let rp = null; // {data, steps, idx}

async function openReplayer(handId) {
  const res = await fetch(`/api/hand/${handId}/replay`);
  if (!res.ok) return;
  openReplayerData(await res.json());
}

function openReplayerData(data) {
  const steps = data.log.filter((e) => e.kind !== "scripted");
  rp = { data, steps, idx: steps.length };
  $("replayer").classList.remove("hidden");
  $("rp-title").textContent = data.ghost_name
    ? `${data.ghost_name} (day leader): ${data.hero_pos}`
    : `you: ${data.hero_pos}`;
  renderReplayer();
}

function closeReplayer() { $("replayer").classList.add("hidden"); rp = null; }

function rpState(idx) {
  // recompute pot & per-player street contribs after `idx` steps
  const contrib = {}; POSITIONS.forEach((p) => contrib[p] = 0);
  contrib.SB = 0.5; contrib.BB = 1.0; // blinds are posted before the log starts
  let potPrev = 0, street = 0;
  const maxOther = (pos) => Math.max(...POSITIONS.filter((p) => p !== pos).map((p) => contrib[p]));
  for (let i = 0; i < idx; i++) {
    const e = rp.steps[i];
    if (e.kind === "wins") continue;
    if (e.street !== street) {
      potPrev += Object.values(contrib).reduce((a, b) => a + b, 0);
      POSITIONS.forEach((p) => contrib[p] = 0);
      street = e.street;
    }
    if (e.kind === "call") contrib[e.pos] += e.amount || 0;
    else if (e.kind === "bet") contrib[e.pos] += e.amount || 0;
    else if (e.kind === "raise") contrib[e.pos] = e.amount || 0;
    else if (e.kind === "allin") {
      if ((e.amount || 0) > maxOther(e.pos)) contrib[e.pos] = e.amount || 0;
      else contrib[e.pos] += e.amount || 0;
    }
  }
  // preflop blinds are part of contribs already? blinds are set before log, add if still street 0 and not yet counted
  const pot = potPrev + Object.values(contrib).reduce((a, b) => a + b, 0);
  return { pot, street };
}

function renderReplayer() {
  const d = rp.data;
  const cur = rpState(rp.idx);
  const body = $("rp-body");
  // board visible at current point (full runout once the hand is over)
  const visStreet = rp.idx >= rp.steps.length ? 3 : cur.street;
  let boardCards = [];
  for (const s of [1, 2, 3]) {
    if (d.boards[s] && s <= visStreet) boardCards = d.boards[s];
  }
  const showAll = rp.idx >= rp.steps.length && d.all_cards;
  let html = `<div class="rp-toprow">
    <div class="rp-block"><label>You · ${d.hero_pos}</label><div class="rp-cards">${d.hero_cards.map(cardChip).join("")}</div></div>
    <div class="rp-block"><label>Board</label><div class="rp-cards">${boardCards.length ? boardCards.map(cardChip).join("") : '<span class="note">no flop</span>'}</div></div>
  </div>`;
  if (showAll) {
    const others = Object.entries(d.all_cards).filter(([p]) => p !== d.hero_pos && ((d.postflop_players || []).includes(p)));
    if (others.length) {
      html += `<div class="rp-toprow">` + others.map(([p, cs]) => {
        let chips = ""; for (let i = 0; i < cs.length; i += 2) chips += cardChip(cs.slice(i, i + 2));
        return `<div class="rp-block"><label>${p}</label><div class="rp-cards">${chips}</div></div>`;
      }).join("") + `</div>`;
    }
  }
  // timeline
  let lastStreet = -1;
  html += `<div class="rp-timeline">`;
  rp.steps.forEach((e, i) => {
    if (e.street !== lastStreet) {
      lastStreet = e.street;
      const b = e.street >= 1 && d.boards[e.street] ? d.boards[e.street].slice(e.street === 1 ? 0 : e.street + 1).map(cardChip).join("") : "";
      html += `<div class="rp-street">${STREET_NAMES[e.street] || ""} ${b}</div>`;
    }
    const cls = i < rp.idx ? "done" : (i === rp.idx ? "current" : "future");
    const amt = e.amount != null ? ` ${fmt(e.amount)}` : "";
    html += `<div class="rp-act ${cls}${e.hero ? " hero" : ""}">
      <span class="rp-pos">${e.pos}</span><span class="rp-kind ${e.kind}">${e.kind}${amt}</span>
      ${e.note ? `<span class="note">${e.note}</span>` : ""}</div>`;
  });
  html += `</div>`;
  if (rp.idx >= rp.steps.length && d.result) {
    const r = d.result;
    let txt = r.type === "showdown" ? (r.split ? "Split pot" : `${r.winner} wins ${fmt(r.pot)}`) :
      r.type === "uncontested" ? `${r.winner} wins ${fmt(r.pot)} uncontested` :
      r.type === "void" ? "hand voided (off the solved line)" :
      r.type === "imported" ? (r.split
        ? `Split pot ${fmt(r.pot)}: ${r.winners.map((w) => `${w} ${fmt((r.won && r.won[w]) || 0)}`).join(" / ")}`
        : (r.winner
          ? `${r.winner} collected ${fmt(r.pot)} (imported hand)`
          : `imported hand, pot ${fmt(r.pot)}`)) :
      r.type === "fold" ? `${r.winner} wins ${fmt(r.pot)}` : "hero folded";
    // the pot line below counts the last bet nobody called; the winner gets
    // that back rather than winning it, so say so or "pot 6.65" beside
    // "BB wins 5" reads as a mistake
    const back = (r.type === "fold" || r.type === "uncontested") && r.pot != null
      ? cur.pot - r.pot : 0;
    if (back > 0.005) txt += `, and the uncalled ${fmt(back)} went back to ${r.winner}`;
    html += `<div class="rp-result${r.type === "void" ? " voided" : ""}">${txt}</div>`;
  }
  body.innerHTML = html;
  const curEl = body.querySelector(".rp-act.current");
  if (curEl) curEl.scrollIntoView({ block: "center" });
  $("rp-step").textContent = `${rp.idx}/${rp.steps.length}`;
  $("rp-pot").textContent = `pot ${fmt(cur.pot)}`;
}

$("rp-prev").onclick = () => { if (rp && rp.idx > 0) { rp.idx--; renderReplayer(); } };
$("rp-next").onclick = () => { if (rp && rp.idx < rp.steps.length) { rp.idx++; renderReplayer(); } };
$("replayer").onclick = (e) => { if (e.target === $("replayer")) closeReplayer(); };
document.addEventListener("keydown", (e) => {
  if (!rp) return;
  if (e.key === "ArrowLeft") $("rp-prev").onclick();
  if (e.key === "ArrowRight") $("rp-next").onclick();
  if (e.key === "Escape") closeReplayer();
});

/* ---------------- analyse tab ---------------- */

let an = null; // {stages: [{key, board, pot, stack, result, line}], heroCombo, perm, invPerm, ...}

/* Fast spot entry for live use: click a card or just type it. Everything
   is reachable from the keyboard so a spot can be entered between hands
   at a real table — type "ah kd 7c" and press Enter. */
const AN_RANKS = "AKQJT98765432";
const AN_SUITS = [["s", "♠"], ["h", "♥"], ["d", "♦"], ["c", "♣"]];
const AN_SUIT_NAME = { s: "spades", h: "hearts", d: "diamonds", c: "clubs" };
const AN_RANK_NAME = { A: "ace", K: "king", Q: "queen", J: "jack", T: "ten" };
let anEntry = { board: [], hero: [], focus: "board", scenario: null, role: "oop" };

/* ----- suit isomorphism mapping -----
   The server solves in CANONICAL suit space (shared cache keys), but the
   user must always SEE the suits they typed. /api/custom returns the
   real->canonical permutation; every displayed card maps back through the
   inverse, and every card sent to the API maps forward. Suit order 'cdhs'
   matches the backend's SUIT_CHARS. */
const AN_SUIT_ORDER = "cdhs";
function anInvPerm(perm) {
  const inv = [0, 0, 0, 0];
  perm.forEach((canon, real) => { inv[canon] = real; });
  return inv;
}
function anMapCard(c, m) {
  if (!m || !c || c.length < 2) return c;
  const i = AN_SUIT_ORDER.indexOf(c[1]);
  return i < 0 ? c : c[0] + AN_SUIT_ORDER[m[i]];
}
function anMapStr(s, m) {
  if (!m || !s) return s;
  let out = "";
  for (let i = 0; i < s.length; i += 2) out += anMapCard(s.slice(i, i + 2), m);
  return out;
}
// canonical -> real (display) and real -> canonical (API calls)
function anReal(c) { return anMapCard(c, an && an.invPerm); }
function anRealStr(s) { return anMapStr(s, an && an.invPerm); }
function anCanon(c) { return anMapCard(c, an && an.perm); }

/* ----- scenario list -----
   Served by /api/analyse/scenarios (generated from the range library +
   the covered 3-way pool) instead of the old hardcoded 5-entry list.
   SCENARIOS stays as the offline/old-server fallback. */
let anScens = null;      // [{label, kind, players, positions?, covered_boards?, ...}]
let anScensFailed = false;
let anPfMix = {};        // scenario label -> preflop mix steps (lazy, cached)

function anScenInfo(label) {
  return (anScens || []).find((s) => s.label === label) || null;
}

async function anLoadScenarios() {
  if (anScens || anScensFailed) return;
  try {
    const r = await fetch("/api/analyse/scenarios");
    if (!r.ok) throw new Error(String(r.status));
    const j = await r.json();
    if (j.scenarios && j.scenarios.length) anScens = j.scenarios;
    else anScensFailed = true;
  } catch (e) {
    anScensFailed = true; // fall back to the static core list
  }
  const tab = document.querySelector(".tab.active");
  if (tab && tab.dataset.tab === "analyse" && !an) renderAnalyseForm(true);
}

async function anLoadPfMix(label) {
  if (anPfMix[label] !== undefined) return;
  anPfMix[label] = null; // in flight
  try {
    const r = await fetch(`/api/analyse/preflop?scenario=${encodeURIComponent(label)}`);
    const j = await r.json();
    anPfMix[label] = r.ok && j.steps ? j.steps : false;
  } catch (e) {
    anPfMix[label] = false;
  }
  if (anEntry.scenario === label && !an) renderAnalyseForm(true);
}

function anPfMixHtml(label) {
  const mix = anPfMix[label];
  if (mix === undefined || mix === null) {
    return '<div class="note dim">loading preflop mix…</div>';
  }
  if (mix === false) return "";
  const parts = mix.map((s) =>
    `<b>${esc(s.pos)}</b> ${esc(s.verb)} ${s.freq_pct}%`).join(" · ");
  return `<div class="note" id="an-pfmix">Preflop mix: ${parts} <span class="dim">(of all starting hands, from the range files)</span></div>`;
}

function anCardsUsed() {
  return new Set([...anEntry.board, ...anEntry.hero]);
}

function anSetCard(card) {
  const used = anCardsUsed();
  if (used.has(card)) return;
  const slot = anEntry.focus;
  const cap = slot === "board" ? 3 : 4;
  if (anEntry[slot].length >= cap) {
    if (slot === "board") { anEntry.focus = "hero"; return anSetCard(card); }
    return;
  }
  anEntry[slot].push(card);
  if (anEntry.board.length === 3 && slot === "board") anEntry.focus = "hero";
  renderAnalyseForm(true);
}

function anBackspace() {
  const slot = anEntry[anEntry.focus].length ? anEntry.focus
             : (anEntry.focus === "hero" ? "board" : "hero");
  if (!anEntry[slot].length) return;
  anEntry[slot].pop();
  anEntry.focus = slot;
  renderAnalyseForm(true);
}

function anParseText(txt) {
  const found = (txt.toUpperCase().match(/[2-9TJQKA][SHDC]/g) || [])
    .map((c) => c[0] + c[1].toLowerCase());
  const out = [];
  for (const c of found) if (!out.includes(c)) out.push(c);
  anEntry.board = out.slice(0, 3);
  anEntry.hero = out.slice(3, 7);
  anEntry.focus = anEntry.board.length < 3 ? "board" : "hero";
}

function anSlotHtml(kind, cap) {
  const cards = anEntry[kind];
  let h = "";
  for (let i = 0; i < cap; i++) {
    const c = cards[i];
    const red = c && (c[1] === "h" || c[1] === "d") ? " red" : "";
    const active = anEntry.focus === kind && i === cards.length ? " active" : "";
    const sym = c ? c[0] + (AN_SUITS.find((s) => s[0] === c[1]) || ["", ""])[1] : "";
    const what = kind === "board" ? "flop" : "your hand";
    const label = c ? `${what} card ${i + 1}: ${c}` : `${what} card ${i + 1}, empty`;
    h += `<button type="button" class="an-slot${c ? " filled" : ""}${red}${active}"
            data-slot="${kind}" data-i="${i}" aria-label="${label}">${sym}</button>`;
  }
  return h;
}

function renderAnalyseForm(keepStatus) {
  const panel = $("panel-analyse");
  const prevStatus = keepStatus && $("an-status") ? $("an-status").innerHTML : "";
  anLoadScenarios(); // no-op once loaded (or once fallen back)
  const labels = anScens ? anScens.map((s) => s.label) : SCENARIOS;
  if (anEntry.scenario === null || !labels.includes(anEntry.scenario)) anEntry.scenario = labels[0];
  const info = anScenInfo(anEntry.scenario);
  const is3 = !!(info && info.players === 3);
  anLoadPfMix(anEntry.scenario);
  const used = anCardsUsed();
  const grid = AN_SUITS.map(([s, sym]) =>
    AN_RANKS.split("").map((r) => {
      const c = r + s;
      const name = `${AN_RANK_NAME[r] || r} of ${AN_SUIT_NAME[s]}`;
      return `<button type="button" class="an-card s-${s}${used.has(c) ? " used" : ""}"
                data-card="${c}" aria-label="${name}"${used.has(c) ? " disabled" : ""}>${r}${sym}</button>`;
    }).join("")).join("");
  const ready = anEntry.board.length === 3;
  // matchup dropdown grouped by pot type; generated server-side from the
  // range library, with the old core list as offline fallback
  const groups = [];
  for (const lab of labels) {
    const kind = lab.split(" ")[0];
    let g = groups.find((x) => x.kind === kind);
    if (!g) { g = { kind, labels: [] }; groups.push(g); }
    g.labels.push(lab);
  }
  const GROUP_NAME = { SRP: "Single-raised pots", "3BP": "3-bet pots", "4BP": "4-bet pots",
                       LIMP: "Limped pots", "3way": "3-way pots" };
  const scenSel = `<label class="note" for="an-scen">Matchup</label>
    <select id="an-scen" class="toggle" style="width:100%;margin:2px 0 6px">${groups.map((g) =>
      `<optgroup label="${esc(GROUP_NAME[g.kind] || g.kind)}">${g.labels.map((lab) =>
        `<option value="${esc(lab)}"${lab === anEntry.scenario ? " selected" : ""}>${esc(lab)}</option>`).join("")}</optgroup>`).join("")}
    </select>`;
  // hero seat choices: OOP/IP heads-up, the three seats in a 3-way pot
  const roleOpts = is3
    ? info.positions.map((p) => `<option value="${p}"${anEntry.role === p ? " selected" : ""}>${p}</option>`).join("")
    : `<option value="oop"${anEntry.role === "oop" ? " selected" : ""}>OOP</option>
       <option value="ip"${anEntry.role === "ip" ? " selected" : ""}>IP</option>`;
  // covered 3-way flops answer instantly; anything else is a minutes-long
  // sampled solve, said up front rather than after the click
  let covHtml = "";
  if (is3) {
    const cov = info.covered_boards || [];
    if (cov.length) {
      covHtml = `<div class="note" id="an-cov">Pre-solved 3-way flops (instant, any suit pattern that matches):
        <span>${cov.slice(0, 12).map((b) =>
          `<button type="button" class="minibtn" data-covflop="${esc(b)}">${esc(b.replace(/(..)/g, "$1 ").trim())}</button>`).join(" ")}</span>
        <span class="dim">Other flops need a sampled 3-way solve, which takes minutes.</span></div>`;
    } else {
      covHtml = `<div class="note" id="an-cov"><span class="dim">No pre-solved 3-way flops are available right now.
        A sampled 3-way solve takes several minutes per street.</span></div>`;
    }
  }
  panel.innerHTML = `
  <div class="an-wrap">
    <div>
      ${scenSel}
      ${anPfMixHtml(anEntry.scenario)}
      ${covHtml}
      <label class="note">Flop <span class="dim">(click, or just type)</span></label>
      <div class="an-slots" id="an-slots-board">${anSlotHtml("board", 3)}</div>
      <label class="note">Your hand <span class="dim">(optional)</span>
        <select id="an-role" class="toggle" style="margin-left:6px" aria-label="your seat">
          ${roleOpts}
        </select></label>
      <div class="an-slots" id="an-slots-hero">${anSlotHtml("hero", 4)}</div>
      <input id="an-board" class="tinput" style="width:100%" spellcheck="false" autocomplete="off"
             placeholder="or type: ah kd 7c  as ad 9h 8h"
             value="${esc([...anEntry.board, ...anEntry.hero].join(" "))}">
      <div class="an-grid">${grid}</div>
      <div style="display:flex;gap:6px;margin-top:10px">
        <button class="abtn next" id="an-solve" style="flex:1"${ready ? "" : " disabled"}>Analyse ⏎</button>
        <button class="minibtn" id="an-random">random</button>
        <button class="minibtn" id="an-clear">clear</button>
      </div>
      <div class="an-keys">
        <kbd>A</kbd>–<kbd>2</kbd> then <kbd>s</kbd>/<kbd>h</kbd>/<kbd>d</kbd>/<kbd>c</kbd> to place a card ·
        <kbd>Backspace</kbd> undo · <kbd>Enter</kbd> analyse · <kbd>Esc</kbd> clear ·
        <kbd>Tab</kbd> flop ⇄ hand
      </div>
      <div id="an-status"></div>
    </div>
    <div id="an-browser"></div>
  </div>`;
  if (prevStatus) $("an-status").innerHTML = prevStatus;

  panel.querySelectorAll("[data-card]").forEach((el) => {
    el.onclick = () => anSetCard(el.dataset.card);
  });
  panel.querySelectorAll("[data-slot]").forEach((el) => {
    el.onclick = () => { anEntry.focus = el.dataset.slot; renderAnalyseForm(true); };
  });
  $("an-scen").onchange = (e) => {
    anEntry.scenario = e.target.value;
    const ni = anScenInfo(anEntry.scenario);
    // keep the role valid for the newly selected matchup shape
    if (ni && ni.players === 3) {
      if (!ni.positions.includes(anEntry.role)) anEntry.role = ni.positions[ni.positions.length - 1];
    } else if (anEntry.role !== "oop" && anEntry.role !== "ip") {
      anEntry.role = "oop";
    }
    // RESET the stepper: `an` holds a solved tree for the PREVIOUS matchup
    // (its keys, seat names and hero role all belong to that spot). The
    // entry form and the browser render into the same panel, so a solved
    // tree stayed on screen — and any in-flight pollAnalyse kept writing
    // its old result back — after the matchup was changed underneath it.
    // Dropping `an` abandons the stale poll (pollAnalyse bails on !an) and
    // gives the new matchup a clean slate.
    an = null;
    renderAnalyseForm(true);
  };
  panel.querySelectorAll("[data-covflop]").forEach((el) => {
    el.onclick = () => {
      // covered boards are canonical strings; entering them as-is is valid
      // (any isomorphic suiting works too, this is just the quick pick)
      const b = el.dataset.covflop;
      anEntry.board = [];
      for (let i = 0; i < b.length; i += 2) anEntry.board.push(b.slice(i, i + 2));
      anEntry.focus = "hero";
      renderAnalyseForm(true);
    };
  });
  $("an-role").onchange = (e) => { anEntry.role = e.target.value; };
  // parse on CHANGE (blur/enter), not every keystroke: rebuilding the
  // panel per character destroyed the focused input and made the text
  // path impossible to type into
  $("an-board").onchange = (e) => { anParseText(e.target.value); renderAnalyseForm(true); };
  $("an-clear").onclick = () => { anEntry.board = []; anEntry.hero = []; anEntry.focus = "board"; renderAnalyseForm(); };
  $("an-random").onclick = () => {
    const deck = [];
    for (const r of AN_RANKS) for (const [s] of AN_SUITS) deck.push(r + s);
    const pick = [];
    while (pick.length < 3) { const c = deck[Math.floor(Math.random() * 52)]; if (!pick.includes(c)) pick.push(c); }
    anEntry.board = pick; anEntry.focus = "hero"; renderAnalyseForm();
  };
  // wrapped: the click event must not arrive as startAnalyse's
  // confirmSlow flag, or every click silently confirms a slow solve
  $("an-solve").onclick = () => startAnalyse();
}

/* Keyboard entry: a pending rank waits for its suit, so "a" then "h" is one
   card. Ignored while a text field other than the analyse box has focus. */
let anPendingRank = null;
function anKeyHandler(e) {
  const tab = document.querySelector(".tab.active");
  if (!tab || tab.dataset.tab !== "analyse") return;
  // a dialog owns the keyboard while it is open — Escape should close it,
  // not silently wipe the spot you were entering behind it
  if (modalOpen()) return;
  const t = e.target;
  const inBox = t && t.id === "an-board";
  if (t && (t.tagName === "INPUT" || t.tagName === "SELECT") && !inBox) return;
  const k = e.key;
  if (k === "Enter") { if (anEntry.board.length === 3) { e.preventDefault(); startAnalyse(); } return; }
  if (k === "Escape") { anEntry.board = []; anEntry.hero = []; anEntry.focus = "board"; anPendingRank = null; renderAnalyseForm(); return; }
  if (inBox) return;  // let the text box handle its own editing
  if (k === "Backspace") { e.preventDefault(); anBackspace(); return; }
  if (k === "Tab") { e.preventDefault(); anEntry.focus = anEntry.focus === "board" ? "hero" : "board"; renderAnalyseForm(true); return; }
  const up = k.toUpperCase();
  if (AN_RANKS.includes(up)) { anPendingRank = up; return; }
  if (anPendingRank && "shdc".includes(k.toLowerCase())) {
    anSetCard(anPendingRank + k.toLowerCase());
    anPendingRank = null;
  }
}
document.addEventListener("keydown", anKeyHandler);

async function startAnalyse(confirmSlow) {
  if (anEntry.board.length !== 3) {
    $("an-status").innerHTML = '<div class="note bad">pick three flop cards first</div>';
    return;
  }
  const info = anScenInfo(anEntry.scenario);
  const is3 = !!(info && info.players === 3);
  let role = anEntry.role;
  if (is3 && (!info.positions || !info.positions.includes(role))) role = "BB";
  if (!is3 && role !== "oop" && role !== "ip") role = "oop";
  const hero = anEntry.hero.length === 4 ? anEntry.hero.join(" ") : null;
  const body = {
    scenario: anEntry.scenario,
    board: anEntry.board.join(" "),
    hero: hero,
    hero_role: hero ? role : null,
    confirm_slow: !!confirmSlow,
  };
  const res = await fetch("/api/custom", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  const j = await res.json();
  if (res.status === 402) {
    $("an-status").innerHTML = `<div class="note">${esc((j.detail && j.detail.reason) || "sign in to continue")}</div>`;
    handlePaywallVerdict(j.detail);
    return;
  }
  if (!res.ok) { $("an-status").innerHTML = `<div class="note bad">${esc(j.detail)}</div>`; return; }
  if (j.needs_confirm) {
    // an uncovered 3-way flop: say what it costs BEFORE queueing anything
    $("an-status").innerHTML = `<div class="note bad">${esc(j.warning)}
      <div style="margin-top:6px"><button class="minibtn" id="an-slow-go">Solve it anyway (takes minutes)</button></div></div>`;
    $("an-slow-go").onclick = () => startAnalyse(true);
    return;
  }
  an = { stages: [{ key: j.key, board: j.board, pot: j.pot, stack: j.stack, result: null, line: [],
                    players: j.players || 2, positions: j.positions || null }],
         heroCombo: j.hero_combo, heroRole: j.hero_role, oopPos: j.oop_pos, ipPos: j.ip_pos,
         players: j.players || 2, positions: j.positions || null,
         perm: j.perm || null, invPerm: j.perm ? anInvPerm(j.perm) : null };
  $("an-status").innerHTML = `<div class="note"><span class="spinner"></span>solving ${esc(anRealStr(j.board))}… ${j.covered ? "(pre-solved, should be instant)" : "(queued with priority)"}</div>`;
  pollAnalyse();
}

/* Polling has to be able to GIVE UP. Previously anything that was not
   "done" or "error" scheduled another poll forever: a key the server had
   never heard of ("missing"), a solve that hit the 600s timeout, or a
   fetch that threw all left the spinner running with no way to tell that
   nothing was coming. */
const AN_POLL_MS = 1500;
const AN_MAX_MS = 12 * 60 * 1000;   // a cold deep solve can legitimately take minutes

async function pollAnalyse(startedAt) {
  if (!an) return;
  const t0 = startedAt || Date.now();
  const stage = an.stages[an.stages.length - 1];
  if (!stage || !stage.key) {
    $("an-status").innerHTML = '<div class="note bad">no solve was queued, try again</div>';
    return;
  }
  let res;
  try {
    const r = await fetch(`/api/solve/${stage.key}`);
    if (!r.ok) throw new Error(`server said ${r.status}`);
    res = await r.json();
  } catch (e) {
    $("an-status").innerHTML =
      `<div class="note bad">lost contact with the server (${esc(String(e.message || e))}).
       <button class="minibtn" onclick="pollAnalyse()">retry</button></div>`;
    return;
  }
  const waited = Date.now() - t0;
  if (res.status === "done") {
    stage.result = res.result;
    $("an-status").innerHTML = "";
    renderBrowser();
    return;
  }
  if (res.status === "error") {
    $("an-status").innerHTML = '<div class="note bad">solve failed, this spot could not be solved</div>';
    return;
  }
  if (res.status === "missing" && waited > 5000) {
    // the row is written before the key is returned, so after a few seconds
    // "missing" means it never got queued (or was cleared), not "not yet"
    $("an-status").innerHTML =
      '<div class="note bad">that solve is no longer queued, try again</div>';
    return;
  }
  if (waited > AN_MAX_MS) {
    $("an-status").innerHTML =
      `<div class="note bad">still solving after ${Math.round(waited / 60000)} min, giving up.
       <button class="minibtn" onclick="pollAnalyse()">keep waiting</button></div>`;
    return;
  }
  $("an-status").innerHTML =
    `<div class="note"><span class="spinner"></span>solving… ${Math.round(waited / 1000)}s
     <span class="dim">(${esc(res.status)})</span></div>`;
  setTimeout(() => pollAnalyse(t0), AN_POLL_MS);
}

function nodeAt(result, line) {
  const key = line.length ? line.join("/") : "root";
  return result.nodes.find((n) => n.line === key) || null;
}

function aggStrategy(result, node) {
  // reach-weighted average strategy + EV per action for the acting player
  // (3-way results carry ranges per seat instead of oop/ip)
  const combos = (result.players || 2) > 2
    ? result.ranges[node.player]
    : result[node.player === 0 ? "oop_range" : "ip_range"];
  const nA = node.actions.length;
  const freq = new Array(nA).fill(0), ev = new Array(nA).fill(0);
  let tot = 0;
  combos.forEach((c, i) => {
    const w = c[1] * (node.reach[i] || 0);
    if (w <= 0) return;
    tot += w;
    for (let a = 0; a < nA; a++) { freq[a] += w * node.strategy[i][a]; ev[a] += w * node.strategy[i][a] * node.evs[i][a]; }
  });
  for (let a = 0; a < nA; a++) {
    ev[a] = freq[a] > 1e-9 ? ev[a] / freq[a] : 0;
    freq[a] = tot > 1e-9 ? freq[a] / tot : 0;
  }
  return { freq, ev };
}

function renderBrowser() {
  const el = $("an-browser");
  const stage = an.stages[an.stages.length - 1];
  const result = stage.result;
  if (!result) { el.innerHTML = ""; return; }
  const multi = (result.players || 2) > 2;
  const stagePositions = stage.positions || an.positions || [];
  const node = nodeAt(result, stage.line);
  // EVERY displayed card goes through the inverse suit permutation: the
  // solver worked in canonical suit space, the user sees their own suits
  const boardChips = [];
  for (let i = 0; i < stage.board.length; i += 2) boardChips.push(cardChip(anReal(stage.board.slice(i, i + 2))));
  let html = `<div class="gradecard">
    <div class="head"><span class="street">${["", "", "", "Flop", "Turn", "River"][stage.board.length / 2]}</span>
      <span>${boardChips.join("")}</span>
      <span class="note">pot ${stage.pot} · stack ${stage.stack}</span>
      <span style="flex:1"></span>
      <span class="note">expl ${result.report.exploitability_pct_pot.toFixed(2)}%</span>
      <button class="minibtn" onclick="resetAnalyse()">new spot</button></div>`;
  // breadcrumb across stages + current line
  let crumb = "";
  an.stages.forEach((st, si) => {
    if (si > 0) crumb += `<span class="crumb card-crumb">${cardChip(anReal(st.board.slice(-2)))}</span>`;
    const lineArr = si === an.stages.length - 1 ? st.line : st.fullLine || [];
    lineArr.forEach((lab, li) => {
      crumb += `<span class="crumb" role="button" tabindex="0" onclick="crumbTo(${si},${li})">${lab}</span>`;
    });
  });
  html += `<div class="crumbs"><span class="crumb root" role="button" tabindex="0" onclick="crumbTo(-1,-1)">root</span>${crumb}</div>`;

  if (node) {
    // heads-up child of a 3-way pot: seat names come from the surviving
    // seats of THIS stage, not the original oop/ip pair
    const huPos = stagePositions.length === 2 ? stagePositions
                : [an.oopPos, an.ipPos];
    const actor = multi
      ? `${stagePositions[node.player] || "seat " + node.player}`
      : `${huPos[node.player]} (${node.player === 0 ? "OOP" : "IP"})`;
    const agg = aggStrategy(result, node);
    html += `<div class="note" style="margin:6px 0">${actor} to act, click an action to follow the line</div>`;
    node.actions.forEach((a, i) => {
      // heads-up a fold ends the hand; 3-way it can fold one seat and
      // play on, so there it stays clickable like any other action
      const isFold = !multi && a.startsWith("fold");
      html += `<div class="freqrow ${isFold ? "anact-end" : "anact"}"${isFold ? "" : ` role="button" tabindex="0" onclick="anStep('${a.replace(/'/g, "\\'")}')"`}
        title="${isFold ? "folding ends the hand" : "follow this line"}">
        <span class="lab">${a}</span>
        <span class="bar"><i class="${actionColor(a, i)}" style="width:${Math.max(2, agg.freq[i] * 100)}%"></i></span>
        <span class="val">${(agg.freq[i] * 100).toFixed(0)}% · EV ${agg.ev[i].toFixed(2)}</span></div>`;
    });
    // per-combo grid (combos render in the user's real suits)
    const combos = multi ? result.ranges[node.player]
                         : result[node.player === 0 ? "oop_range" : "ip_range"];
    let rows = combos.map((c, i) => ({ combo: c[0], w: c[1] * (node.reach[i] || 0), strat: node.strategy[i] }))
      .sort((a, b) => b.w - a.w).slice(0, 30);
    html += `<details class="combodetails"><summary class="note">per-combo strategy (top 30 by reach)</summary>`;
    // hero matching: heads-up matchups use "oop"/"ip" roles, 3-way (and
    // its heads-up children after a fold) use seat names
    const nodeRole = multi ? stagePositions[node.player]
                   : (an.positions ? huPos[node.player] : (node.player === 0 ? "oop" : "ip"));
    if (an.heroCombo && an.heroRole === nodeRole) {
      const hi = combos.findIndex((c) => c[0] === an.heroCombo);
      if (hi >= 0) {
        rows = [{ combo: an.heroCombo, w: 1, strat: node.strategy[hi], hero: true },
                ...rows.filter((r) => r.combo !== an.heroCombo)];
      }
    }
    for (const r of rows) html += stratRow(anRealStr(r.combo), r.strat, node.actions, r.hero ? "herorow" : "");
    html += `</details>`;
  } else {
    // line left the tree: street over (or the hand ended on a fold)
    const last = stage.line[stage.line.length - 1] || "";
    const folds = stage.line.filter((l) => l.startsWith("fold")).length;
    const aliveNow = (stage.players || result.players || 2) - folds;
    if (aliveNow < 2 || (!multi && last.startsWith("fold"))) {
      html += `<div class="note" style="margin:8px 0">Hand ends, ${last}.</div>`;
    } else if (stage.board.length >= 10) {
      html += `<div class="note" style="margin:8px 0">River betting complete, showdown. EVs shown one node up.</div>`;
    } else {
      html += `<div class="note" style="margin:8px 0">Street complete. Deal the ${stage.board.length === 6 ? "turn" : "river"}:</div>`;
      html += `<div class="cardgrid">`;
      // the picker shows REAL cards; anDeal maps the pick forward to the
      // canonical space the API works in
      const used = new Set();
      for (let i = 0; i < stage.board.length; i += 2) used.add(anReal(stage.board.slice(i, i + 2)));
      for (const r of "AKQJT98765432") for (const s of "cdhs") {
        const c = r + s;
        if (used.has(c)) continue;
        html += `<span class="cardchip pick suit-${s}" role="button" tabindex="0" aria-label="deal ${cardName(c)}" onclick="anDeal('${c}')">${r}${SUIT_GLYPH[s]}</span>`;
      }
      html += `</div>`;
    }
  }
  html += `</div>`;
  el.innerHTML = html;
}

function resetAnalyse() { an = null; renderAnalyseForm(); }

function anStep(label) {
  const stage = an.stages[an.stages.length - 1];
  stage.line.push(label);
  renderBrowser();
}

function crumbTo(si, li) {
  if (si === -1) { // root of current stage chain: cut back to first stage, empty line
    an.stages = an.stages.slice(0, 1);
    an.stages[0].line = [];
  } else {
    an.stages = an.stages.slice(0, si + 1);
    const st = an.stages[an.stages.length - 1];
    const full = si === an.stages.length - 1 ? st.line : st.fullLine;
    st.line = (full || st.line).slice(0, li + 1);
  }
  renderBrowser();
}

async function anDeal(card, confirmSlow) {
  const stage = an.stages[an.stages.length - 1];
  // the user picked a REAL card; the API speaks canonical suit space
  const res = await fetch("/api/custom/continue", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ key: stage.key, line: stage.line, card: anCanon(card),
                           confirm_slow: !!confirmSlow }),
  });
  const j = await res.json();
  if (!res.ok) { $("an-status").innerHTML = `<div class="note bad">${esc(j.detail)}</div>`; return; }
  if (j.needs_confirm) {
    // an uncached 3-way next street: warn before queueing minutes of solving
    $("an-status").innerHTML = `<div class="note bad">${esc(j.warning)}
      <div style="margin-top:6px"><button class="minibtn" id="an-slow-cont">Solve it anyway (takes minutes)</button></div></div>`;
    $("an-slow-cont").onclick = () => anDeal(card, true);
    return;
  }
  stage.fullLine = [...stage.line];
  // a fold on the way can shrink a 3-way pot to heads-up: seat names for
  // the child stage follow the surviving seats
  const parentPos = stage.positions || an.positions;
  const childPos = j.alive && parentPos ? j.alive.map((i) => parentPos[i]) : parentPos;
  an.stages.push({ key: j.key, board: j.board, pot: j.pot, stack: j.stack, result: null, line: [],
                   players: j.players || 2, positions: childPos });
  $("an-status").innerHTML = `<div class="note"><span class="spinner"></span>solving ${esc(anRealStr(j.board))}…</div>`;
  pollAnalyse();
}

/* ---------------- stats & status ---------------- */

async function refreshStats() {
  const s = await fetch("/api/stats").then((r) => r.json());
  // include grading_unavailable so failed grades don't silently vanish
  // from the count (accuracy still only covers graded decisions)
  const failed = s.grading_unavailable || 0;
  // A scoreboard reading "Graded 0 / Accuracy - / EV lost 0.0" is the first
  // thing beside the brand on a first visit: three empty numbers where the
  // pitch should be. Hold it back until there is a score to show.
  const _sb = $("statbar");
  if (_sb) _sb.style.display = (s.decisions_graded + s.pending + failed) > 0 ? "" : "none";
  // "Graded" is graded: the ones still being worked out are named in the
  // tooltip, not counted (the header read "Graded 9, Accuracy 66.7%" over
  // 6 grades, and the Stats panel said 3; journey audit 2026-09-29)
  $("st-hands").textContent = s.decisions_graded + failed;
  const _tip = [];
  if (failed) _tip.push(`${failed} decision${failed > 1 ? "s" : ""} couldn't be graded (spot not solvable)`);
  if (s.pending) _tip.push(`${s.pending} more still being graded`);
  $("st-hands").title = _tip.join("; ");
  $("st-acc").textContent = s.accuracy_pct != null ? s.accuracy_pct + "%" : "n/a";
  $("st-ev").textContent = s.postflop_ev_lost_bb.toFixed(1);
  const MILESTONES = [100, 500, 1000, 5000, 10000, 25000];
  const seen = parseInt(localStorage.osMilestone || "0", 10);
  const hit = MILESTONES.filter((m) => s.decisions_graded >= m && m > seen).pop();
  if (hit) {
    localStorage.osMilestone = String(hit);
    toast(`Milestone: ${hit.toLocaleString()} graded decisions. Most players never study one.`, 8000);
  }
  if (s.clean_streak !== undefined && $("st-flame-wrap")) {
    const hot = s.clean_streak >= 3;
    $("st-flame-wrap").style.display = hot ? "" : "none";
    if (hot) $("st-flame").textContent = "🔥 " + s.clean_streak;
  }
  $("st-cache").textContent = s.queue.cache_done;
  /* The badge is about YOUR hands: shown only while one of your decisions
     is still being graded. It used to show the whole server's solve queue
     ("solving 10", "idle") to every visitor, which says nothing to a player
     and made a busy box look like their table was stuck (audit D,
     2026-09-27). Operators keep the queue view. */
  const badge = $("queue-badge");
  if (IS_OPERATOR) {
    const busy = s.queue.pending + s.queue.running;
    badge.textContent = busy > 0 ? `solving ${busy}` : "idle";
    badge.className = "queue-badge" + (busy > 0 ? " busy" : "");
    badge.hidden = false;
  } else {
    const mine = s.pending || 0;
    badge.textContent = mine > 0 ? `grading ${mine}` : "";
    badge.className = "queue-badge" + (mine > 0 ? " busy" : "");
    badge.title = "your decisions still being graded";
    badge.hidden = !(mine > 0);
  }
}

async function refreshGrinder() {
  const s = await fetch("/api/status").then((r) => r.json());
  // builder toggles + queue badge are server-operator controls
  // Cache size and library coverage describe the shared solve corpus, not
  // the player's own progress — a first-time user reading "Cache 488,364"
  // learns nothing and the header is already dense.
  document.querySelectorAll(".op-only").forEach((el) => {
    el.style.display = IS_OPERATOR ? "" : "none";
  });
  /* IS_OPERATOR is localhost or a token in localStorage, so the owner could
     not reach their own controls from their own browser on the live site.
     The server now also recognises an owner by their signed-in email. */
  /* The controls themselves are not in the public page any more: they are
     fetched from the owner-gated /api/admin/console (loadOwnerConsole). */
  if (IS_OPERATOR) loadOwnerConsole();
  billingMe().then((me) => {
    if (me && me.owner) loadOwnerConsole();
  }).catch(() => {});
  _lastBuilderStatus = s;
  paintBuilders();
  // server restart detection: sessions are in-memory, so a server report
  // that disagrees with what this device last pushed means the session
  // was reset to defaults — RE-PUSH ours instead of silently adopting
  // the server's defaults into the widgets (the user's 25bb HU setup used
  // to flip back to 100bb 6-max within a minute of a restart)
  let savedSet = null;
  try { savedSet = JSON.parse(localStorage.osSettings || "null"); } catch (e) {}
  const df0 = s.deal_filter || {};
  const mismatch = savedSet && s.deal_filter && (
    (savedSet.stack_bb && s.stack_bb && savedSet.stack_bb !== s.stack_bb) ||
    (savedSet.table_size && df0.table_size && savedSet.table_size !== df0.table_size) ||
    (savedSet.game_mode && df0.game_mode && savedSet.game_mode !== df0.game_mode) ||
    (savedSet.bot_style && df0.bot_style && savedSet.bot_style !== df0.bot_style) ||
    !!savedSet.no_trash !== !!df0.no_trash ||
    !!savedSet.only_playable !== !!df0.only_playable ||
    !!savedSet.villain_never_folds !== !!df0.villain_never_folds ||
    (savedSet.multiway_postflop !== undefined &&
     !!savedSet.multiway_postflop !== !!df0.multiway_postflop));
  /* Outside the settings branches on purpose: it used to sit inside the
     no-mismatch branch, so a device whose saved settings disagreed with a
     fresh server session learned the client id only on the NEXT poll, a
     minute later, and the Sign in button stayed hidden that long. */
  if (s.google_client_id !== undefined) {
    _gcid = s.google_client_id || null;
    _gcidKnown = true;
    syncSigninButton();
  }
  if (mismatch) {
    restoreSettings();
  } else if (s.deal_filter) {
    $("chk-notrash").checked = !!s.deal_filter.no_trash;
    $("chk-playable").checked = !!s.deal_filter.only_playable;
    if ($("chk-nofold")) $("chk-nofold").checked = !!s.deal_filter.villain_never_folds;
    if (s.deal_filter.multiway_mode && $("multiway-mode")) {
      $("multiway-mode").value = s.deal_filter.multiway_mode;
    }
    if (s.deal_filter.multiway_postflop !== undefined) {
      $("chk-multiway").checked = !!s.deal_filter.multiway_postflop;
    }
    if (s.stack_bb) $("stack-depth").value = String(s.stack_bb);
    if (s.deal_filter.table_size) $("table-size").value = String(s.deal_filter.table_size);
    if (s.deal_filter.game_mode) {
      // sessions predating the Match retirement can still say "match"
      $("game-mode").value =
        s.deal_filter.game_mode === "match" ? "bots" : s.deal_filter.game_mode;
      syncSettingsSections();
    }
  }
}

// Simplified UI: only Instant (pre-solved) play is reachable. The controls
// for everything else are hidden by CSS but still in the DOM, so a value
// saved from before the simplification (or a server default) could still
// be pushed from a control the player can no longer see or correct. Pin
// the ones that decide what mode you are actually in.
// Lifting this is the same one-line switch as the CSS: drop `simple-ui`
// from <body> and these overrides stop applying.
function simpleUI() {
  return document.body.classList.contains("simple-ui");
}

async function pushSettings() {
  const payload = {
    no_trash: $("chk-notrash").checked,
    only_playable: $("chk-playable").checked,
    villain_never_folds: $("chk-nofold") ? $("chk-nofold").checked : false,
    stack_bb: parseInt($("stack-depth").value, 10),
    table_size: parseInt($("table-size").value, 10),
    game_mode: $("game-mode").value,
    multiway_postflop: ($("multiway-mode") ? $("multiway-mode").value !== "off" : $("chk-multiway").checked),
    multiway_mode: $("multiway-mode") ? $("multiway-mode").value : undefined,
    bot_bet_fracs: betFracs(),
    table_style: $("table-style") ? $("table-style").value : undefined,
    entry_bias: $("entry-bias") ? parseInt($("entry-bias").value, 10) : undefined,
    // build marker: lets the server tell a REAL Instant choice from a
    // stale cached client replaying the old forced value
    client_v: "2026-08-01a",
  };
  if (simpleUI()) {
    // game_mode is NOT forced any more. Forcing "free" (Instant spots)
    // meant never solving live, so any hand that left the pre-solved
    // library ran the board out - and with the selector hidden too there
    // was no way out of it. Reported 2026-08-01: "after flops its often
    // running out straight to showdown after my action".
    // villain_never_folds is NOT forced off any more. It used to be,
    // because it distorts the showdown ranges - but that made the
    // checkbox inert as well as hidden, so a player who wanted longer
    // hands had no way to get them and no way to find out why. The
    // warning lives on the label instead. Reported 2026-08-01.
    // 100bb 6-max is the only configuration with a pre-solved pool behind
    // it. A depth saved in localStorage from before this change would
    // otherwise silently put the player somewhere nothing is pre-solved.
    payload.stack_bb = 100;
    payload.table_size = 6;
    // game-mode is deliberately NOT forced here any more: forcing the
    // WIDGET to "free" fed payload.game_mode and silently re-locked
    // Instant even after the payload force was removed - which is why
    // "checked flop, straight to showdown" came back after the first
    // fix (2026-08-01). Since 2026-08-21 Instant is the DEFAULT option of
    // the selector (index.html) but it is still never forced from here.
    if ($("stack-depth")) $("stack-depth").value = "100";
    if ($("table-size")) $("table-size").value = "6";
  }
  // sessions are server-side in-memory: a restart resets them to defaults
  // and the status poll then rewrites the widgets. Keep the last-pushed
  // settings locally so restoreSettings() can re-assert them.
  try { localStorage.osSettings = JSON.stringify(payload); } catch (e) {}
  const resp = await fetch("/api/settings", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  // NEVER swallow a mode choice silently. The server's stale-client guard
  // can refuse a switch to Instant (it drops "free" pushes without a
  // client_v marker), and the sentinel's first live run proved a refusal
  // is invisible: the response echoes the settings that actually apply,
  // and nothing compared them. If what came back is not what was pushed,
  // say so and re-sync the widget so the UI stops lying.
  try {
    const applied = await resp.json();
    if (payload.game_mode && applied.game_mode &&
        applied.game_mode !== payload.game_mode) {
      if ($("game-mode")) $("game-mode").value = applied.game_mode;
      if (typeof toast === "function") {
        toast("The server kept the game mode on '" +
              (applied.game_mode === "explore" ? "Part-solved" : applied.game_mode) +
              "'. If you picked Instant, reload the page (an old cached " +
              "version of the site can be ignored for safety) and pick it again.", 6000);
      }
    }
  } catch (e) { /* response body is advisory; the push itself succeeded */ }
}

// the bot table's quick bet buttons, read from the settings inputs as
// pot fractions; invalid/empty boxes just drop out
function betFracs() {
  const vals = ["bet-frac-1", "bet-frac-2", "bet-frac-3"]
    .map((id) => ($(id) ? parseFloat($(id).value) : NaN))
    .filter((v) => !isNaN(v) && v >= 5 && v <= 100)
    .map((v) => Math.round(v) / 100);
  return vals.length ? vals : undefined;
}

function restoreSettings() {
  let saved = null;
  try { saved = JSON.parse(localStorage.osSettings || "null"); } catch (e) {}
  if (!saved) return Promise.resolve();
  // Match mode retired 2026-08-19 (the bot table replaces it): migrate
  // any stored choice so the selector never lands on a missing option
  if (saved.game_mode === "match") saved.game_mode = "bots";
  if (saved.table_style && $("table-style")) {
    $("table-style").value = saved.table_style;
  }
  if (saved.entry_bias !== undefined && $("entry-bias")
      && saved.table_style === "custom") {
    $("entry-bias").value = String(saved.entry_bias);
  }
  syncBiasRow();
  if (saved.bot_bet_fracs && Array.isArray(saved.bot_bet_fracs)) {
    saved.bot_bet_fracs.slice(0, 3).forEach((f, i) => {
      const el = $("bet-frac-" + (i + 1));
      if (el && f >= 0.05 && f <= 1.0) el.value = String(Math.round(f * 100));
    });
  }
  // reflect into the widgets first so the UI matches what we push
  $("chk-notrash").checked = !!saved.no_trash;
  $("chk-playable").checked = !!saved.only_playable;
  if ($("chk-nofold")) $("chk-nofold").checked = !!saved.villain_never_folds;
  if (saved.multiway_mode && $("multiway-mode")) {
    $("multiway-mode").value = saved.multiway_mode;
  } else if (saved.multiway_postflop !== undefined && $("multiway-mode")) {
    // pre-2026-08-01 saves only had the boolean
    $("multiway-mode").value = saved.multiway_postflop ? "mixed" : "off";
  }
  if (saved.multiway_postflop !== undefined) $("chk-multiway").checked = !!saved.multiway_postflop;
  if (saved.stack_bb) $("stack-depth").value = String(saved.stack_bb);
  if (saved.table_size) $("table-size").value = String(saved.table_size);
  if (saved.game_mode) {
    // DEFAULT FLIP 2026-08-21: Instant spots ("free") is the default
    // again, now that Instant deals only river-closed boards and grades
    // land immediately. A saved "explore" that the player never chose
    // (osModeChosen unset) is just the old default echoed back by
    // pushSettings, so move it to the new default. Anything the player
    // actually picked (osModeChosen === "1") is honoured as saved.
    if (saved.game_mode === "explore" && localStorage.osModeChosen !== "1") {
      saved.game_mode = "free";
    }
    $("game-mode").value = saved.game_mode;
  }
  /* /play, /trainer and /analyse are real pages, so arriving on one opens
     the app in that mode. The URL is a deliberate choice by the visitor and
     outranks the saved default, but it is not written back as a preference:
     going to "/" afterwards restores whatever they had picked. */
  const sectionMode = document.body.dataset.sectionMode;
  if (sectionMode && $("game-mode")) {
    $("game-mode").value = sectionMode;
    saved.game_mode = sectionMode;
  }
  syncSettingsSections();
  return fetch("/api/settings", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify(saved),
  }).catch(() => {});
}
$("chk-notrash").onchange = pushSettings;
// nofold had NO handler: ticking it and closing the modal saved nothing
if ($("chk-nofold")) $("chk-nofold").onchange = pushSettings;
// takes effect from the next hand, so deal one rather than leaving the
// current hand playing under the old cap
$("chk-multiway").onchange = () => pushSettingsAndDeal();
if ($("multiway-mode")) $("multiway-mode").onchange = () => pushSettingsAndDeal();
$("chk-playable").onchange = pushSettings;
$("stack-depth").onchange = pushSettings;
["bet-frac-1", "bet-frac-2", "bet-frac-3"].forEach((id) => {
  if ($(id)) $(id).onchange = pushSettings;
});
/* ---------------- sign in (corner button, never a forced popup) --- */

let _gcid = null;   // google client id from /api/status
let _gcidKnown = false;   // /api/status has answered at least once
let _gsiReady = false;
let _gsiLoad = null;      // the one in-flight load of Google's script
let _gsiInit = false;
let _gcidFetch = null;

/* Our own Android app, as opposed to somebody else's in-app browser. The
   distinction matters for sign-in and NOT for billing (IN_ANDROID_APP,
   below, deliberately lumps them together): Google refuses its web sign-in
   inside any embedded WebView, and only our app has a native way round it.
   Android only: the iOS shell has no GoogleAuth plugin, so it keeps the web
   button rather than being told to update from Google Play. */
const IN_OUR_APP = /Android/i.test(navigator.userAgent)
  && (/OmahaSolveApp/.test(navigator.userAgent) || typeof window.Capacitor !== "undefined");

function nativeGoogle() {
  try {
    const cap = window.Capacitor;
    return (cap && cap.Plugins && cap.Plugins.GoogleAuth) || null;
  } catch (e) {
    return null;
  }
}

function nativeSignOut() {
  // clears Credential Manager's memory of the account, so the next sign-in
  // offers the account picker instead of silently reusing the last one
  const g = nativeGoogle();
  if (g && g.signOut) { try { g.signOut().catch(() => {}); } catch (e) {} }
}

function accountInfo() {
  try { return JSON.parse(localStorage.osAccount || "null"); } catch (e) { return null; }
}

function syncSigninButton() {
  const btn = $("signin-btn");
  if (!btn) return;
  const acct = accountInfo();
  if (acct) {
    btn.style.display = "";
    btn.textContent = acct.name ? acct.name.split(" ")[0] : "Account";
    btn.title = (acct.email || "") + " - click to sign out on this device";
  } else if (_gcid) {
    btn.style.display = "";
    btn.textContent = "Sign in";
    btn.title = "sign in to keep your stats and streaks on every device";
  } else {
    btn.style.display = "none";
  }
}

function _signinStatus(text) {
  const el = $("signin-status");
  if (el) el.textContent = text || "";
}

/* The client id rides on /api/status, which the page asks for at boot.
   /?signin=1 (the course wall's and the meter's "Sign in") ran before that
   answer landed, found no id and returned without a word, so the link did
   nothing at all for exactly the people it was written for. Wait for the
   id instead, and ask for it directly if the boot request has not answered. */
function ensureGcid() {
  if (_gcidKnown) return Promise.resolve(_gcid);
  if (!_gcidFetch) {
    _gcidFetch = fetch("/api/status")
      .then((r) => r.json())
      .then((s) => {
        if (s && s.google_client_id !== undefined) {
          _gcid = s.google_client_id || null;
          _gcidKnown = true;
          syncSigninButton();
        }
        return _gcid;
      })
      .catch(() => _gcid)
      .finally(() => { _gcidFetch = null; });
  }
  return _gcidFetch;
}

function loadGsi() {
  if (_gsiReady) return Promise.resolve();
  if (!_gsiLoad) {
    _gsiLoad = new Promise((resolve, reject) => {
      const sc = document.createElement("script");
      sc.src = "https://accounts.google.com/gsi/client";
      sc.async = true;
      sc.onload = () => { _gsiReady = true; resolve(); };
      sc.onerror = () => { _gsiLoad = null; sc.remove(); reject(new Error("gsi")); };
      document.head.appendChild(sc);
    });
  }
  return _gsiLoad;
}

async function openSignin() {
  const acct = accountInfo();
  if (acct) {
    if (!window.confirm("Sign out on this device? Your account keeps everything; this device starts fresh.")) return;
    try {
      localStorage.removeItem("osAccount");
      localStorage.osDevice = "dev-" + Math.random().toString(36).slice(2) + Date.now().toString(36);
    } catch (e) {}
    nativeSignOut();
    location.reload();
    return;
  }
  // open straight away: on a slow connection the click must visibly do
  // something while the id and Google's script are still on their way
  $("signin-modal").classList.remove("hidden");
  const useNative = IN_OUR_APP || !!nativeGoogle();
  if (!_gcidKnown || (!useNative && !_gsiReady)) _signinStatus("Loading Google sign-in…");
  const cid = await ensureGcid();
  if (!cid) {
    _signinStatus(_gcidKnown
      ? "Sign-in is not available on this server right now."
      : "Could not reach the server. Check your connection and try again.");
    return;
  }
  if (useNative) { renderNativeSignin(); return; }
  try {
    await loadGsi();
  } catch (e) {
    _signinStatus("Could not reach Google sign-in. Check your connection and try again.");
    return;
  }
  _signinStatus(/; wv\)/.test(navigator.userAgent)
    // somebody else's in-app browser (a link opened inside another app):
    // Google may refuse to sign in here, and saying so beats a dead end
    ? "If Google will not sign you in here, open omahasolve.com in Chrome."
    : "");
  renderGsi();
}

function renderGsi() {
  try {
    if (!_gsiInit) {
      google.accounts.id.initialize({ client_id: _gcid, callback: onGoogleCredential });
      _gsiInit = true;
    }
    google.accounts.id.renderButton($("gsi-button-host"),
      { theme: "filled_black", size: "large", width: 300 });
  } catch (e) {
    _signinStatus("Google sign-in failed to load. Try again.");
  }
}

/* Inside our Android app. Google blocks its web sign-in in an embedded
   WebView (disallowed_useragent), and a Play purchase needs an account, so
   the web button there was a locked door in front of the only way to pay.
   The app's GoogleAuth plugin asks Android's Credential Manager instead and
   hands back an ID token issued to the site's WEB client id, which
   /api/auth/google verifies exactly as it verifies the web button's. */
function renderNativeSignin() {
  const host = $("gsi-button-host");
  if (!host) return;
  host.innerHTML = "";
  if (!nativeGoogle()) {
    // 1.3.2 has no GoogleAuth plugin; 1.4.0 does. On 2026-11-06 a 1.3.2
    // user was told to update while 1.4.0 sat on the internal track, so
    // they had nothing to update to and could not redeem a code either.
    // Promoted to production 2026-11-07; Play rolls updates out unevenly,
    // so the message keeps a way in that works without the update.
    _signinStatus("Signing in from inside the app needs version 1.4.0. "
      + "Update OmahaSolve in Google Play. If no update shows yet, open "
      + "omahasolve.com in Chrome on this phone to sign in or use a code.");
    return;
  }
  _signinStatus("");
  const b = document.createElement("button");
  b.className = "abtn next signin-native";
  b.textContent = "Continue with Google";
  b.onclick = () => nativeSignin(b);
  host.appendChild(b);
}

function nativeSigninError(e) {
  const code = String((e && e.code) || "");
  if (/NoCredential/.test(code)) {
    return "No Google account was offered. Add one in your phone's settings, then try again.";
  }
  const why = String((e && e.message) || "").slice(0, 160);
  return "Google sign-in did not go through" + (why ? " (" + why + ")" : "") + ". Try again.";
}

async function nativeSignin(btn) {
  const g = nativeGoogle();
  if (!g || !_gcid) return;
  if (btn) btn.disabled = true;
  _signinStatus("Opening Google…");
  let res = null;
  try {
    res = await g.signIn({ serverClientId: _gcid });
  } catch (e) {
    if (btn) btn.disabled = false;
    _signinStatus(nativeSigninError(e));
    return;
  }
  if (btn) btn.disabled = false;
  if (!res || res.cancelled) { _signinStatus(""); return; }
  if (!res.idToken) { _signinStatus("Google did not return a sign-in. Try again."); return; }
  _signinStatus("Signing you in…");
  await onGoogleCredential({ credential: res.idToken });
}

async function onGoogleCredential(resp) {
  try {
    const r = await fetch("/api/auth/google", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ credential: resp.credential, rdt_cid: redditClickId() }),
    });
    if (!r.ok) {
      let d = null; try { d = (await r.json()).detail; } catch (e) {}
      const msg = typeof d === "string" ? d : "sign-in did not go through, try again";
      toast(msg);
      _signinStatus(msg);
      return;
    }
    const out = await r.json();
    localStorage.osDevice = out.device_alias;
    localStorage.osAccount = JSON.stringify({ name: out.name, email: out.email });
    toast("signed in - this device now carries your account");
    setTimeout(() => location.reload(), 600);
  } catch (e) {
    toast("sign-in did not go through, try again");
    _signinStatus("Sign-in did not go through. Try again.");
  }
}

/* ---------------- billing (paywall client side) ----------------
   The server decides everything; this code only renders 402 verdicts
   and hands the browser to Stripe's hosted pages. */

// first-visit modes explainer: shown once, teaches the three modes and
// the profit angle before the first hand
(function modesIntro() {
  try {
    if (localStorage.osModesSeen === "1") return;
    // no hand is dealt behind the choice: somebody who picks Lessons has
    // not spent a sample hand (audit D, 2026-09-27)
    holdDeal("welcome");
    const show = () => {
      const m = $("modes-modal");
      // a page that already opened its own dialog (a range page's panel,
      // the course wall's sheet, sign-in) is not interrupted by this one
      let seen = false;
      try { seen = localStorage.osModesSeen === "1"; } catch (e) {}
      if (!m || seen || modalOpen() || _dealHolds.has("intent")) { releaseDeal("welcome"); return; }
      m.classList.remove("hidden");
      _dealHolds.delete("welcome");   // the modal itself holds the deal now
      try { localStorage.osModesSeen = "1"; } catch (e) {}
      const go = $("modes-start");
      if (go) go.onclick = () => m.classList.add("hidden");
      // the third door: drop straight into the six-max game. Setting the
      // select is not enough - onchange does the settings push and the
      // re-deal - so dispatch it the way a click would.
      const bots = $("modes-bots");
      if (bots) bots.onclick = () => {
        m.classList.add("hidden");
        const sel = $("game-mode");
        if (!sel) return;
        sel.value = "bots";
        sel.dispatchEvent(new Event("change"));
      };
    };
    if (document.readyState === "loading")
      document.addEventListener("DOMContentLoaded", () => setTimeout(show, 400));
    else setTimeout(show, 400);
  } catch (e) { releaseDeal("welcome"); }
})();

let _billingMe = null;

// Google Play policy: digital subscriptions may not be sold (or even
// steered to an outside checkout) inside the Android app. The wrapper
// appends "OmahaSolveApp" to its user agent; a bare Android WebView
// marker or an injected Capacitor bridge also counts, so older wrapper
// builds behave too. In-app, the upgrade card states availability and
// shows no purchase controls at all.
// the Google Play badge is only useful on Android phones; an iPhone
// user was being offered a store they cannot use, in the header's most
// valuable spot
try { if (/Android/i.test(navigator.userAgent)) document.body.classList.add("is-android"); } catch (e) {}

const IN_ANDROID_APP = /OmahaSolveApp/.test(navigator.userAgent)
  || /; wv\)/.test(navigator.userAgent)
  || typeof window.Capacitor !== "undefined";

async function billingMe(force = false) {
  if (_billingMe && !force) return _billingMe;
  try {
    _billingMe = await (await fetch("/api/billing/me")).json();
  } catch (e) {
    _billingMe = null;
  }
  return _billingMe;
}

/* ---- upgrade card state: plan choice + promo, all display-only. The
   server re-validates the code and owns the price ids. ---- */
let _upPlan = "yearly";
let _upPromo = null;     // {code, percent_off, amount_off, duration} once validated

function _money(txt) {
  // "$25" -> 25, "$16.58" -> 16.58 (display math only; never sent to the server)
  const n = parseFloat(String(txt || "").replace(/[^0-9.]/g, ""));
  return isFinite(n) ? n : null;
}
function _fmtMoney(n) {
  if (n === null || n === undefined) return "";
  const r = Math.round(n * 100) / 100;
  return "$" + (Number.isInteger(r) ? r : r.toFixed(2));
}
function _promoFactor() {
  if (!_upPromo) return 1;
  if (_upPromo.percent_off) return 1 - _upPromo.percent_off / 100;
  return 1;
}

function renderUpgradePrices() {
  const me = _billingMe || {};
  const pr = me.prices || {};
  const mo = _money(pr.monthly), yr = _money(pr.yearly);
  const f = _promoFactor();
  const set = (id, v) => { const el = $(id); if (el) el.textContent = v; };
  set("up-price-m", mo !== null ? _fmtMoney(mo * f) : "");
  set("up-price-y", yr !== null ? _fmtMoney(yr * f) : "");
  /* No "was" prices. The sheet used to strike through an anchor price
     under an early-adopter urgency ribbon, and nothing was ever sold at
     those prices, which is exactly what price-comparison guidance
     (CMA) rules out. The only comparison left is between two real prices:
     the year against twelve months. */
  const title = $("up-title");
  if (title) title.textContent = "Train without limits";
  // per-plan notes
  if (yr !== null) {
    const perMo = (yr * f) / 12;
    const vsMo = mo !== null && mo > 0 ? Math.round((1 - (yr * f) / (mo * f * 12)) * 100) : null;
    let note = _fmtMoney(perMo) + " a month";
    if (vsMo && vsMo > 0) note += ", save " + vsMo + "%";
    set("up-note-y", note);
  }
  if (mo !== null) set("up-note-m", "Billed monthly");
  // With a trial the CTA names the trial; without one it names the amount
  // charged today. Either way the fine print carries the date, the amount
  // and how to stop it: a trial that charges on day 8 has to say so where
  // the decision is made.
  const trialDays = +(pr.trial_days || 0);
  const cta = $("up-cta");
  if (_upCourse) {
    /* the one-off sheet: one price, paid once, and the main button buys it */
    const ct = (pr.course || "").trim();
    if (title) title.textContent = "The PLO course, yours for good";
    if (cta) cta.textContent = ct ? "Buy the course · " + ct + " once" : "Buy the course";
    const fl = $("up-fine-lead");
    if (fl) fl.textContent = (ct ? "One payment of " + ct + ". " : "One payment. ")
      + "No subscription and nothing renews.";
    const pill0 = $("premium-btn-price");
    if (pill0) pill0.textContent = pr.monthly ? pr.monthly + "/mo" : "";
    return;
  }
  if (cta) {
    const amt = _upPlan === "yearly" ? yr : mo;
    const money = amt !== null
      ? _fmtMoney(amt * f) + (_upPlan === "yearly" ? " a year" : " a month")
      : null;
    cta.textContent = trialDays
      ? "Start my " + trialDays + " days"
      : (money ? "Get Premium · " + money : "Get Premium");
  }
  const fineLead = $("up-fine-lead");
  if (fineLead) {
    const amt2 = _upPlan === "yearly" ? yr : mo;
    const money2 = amt2 !== null
      ? _fmtMoney(amt2 * f) + (_upPlan === "yearly" ? " a year" : " a month")
      : "the plan price";
    fineLead.textContent = trialDays
      ? "Nothing to pay for " + trialDays + " days. Your card is taken now and "
        + money2 + " is charged on day " + (trialDays + 1)
        + " unless you cancel first."
      : "Renews automatically at the price you lock in today until you cancel.";
  }
  if (title && trialDays) {
    title.textContent = "Try everything for " + trialDays + " days, no charge";
  }
  /* The one-off, for somebody whose alternative is closing the tab. Hidden
     unless a price is configured, and never shown to an account that
     already has it. */
  const cw = $("up-course");
  if (cw) {
    const courseTxt = (pr.course || "").trim();
    const owns = _billingMe && (_billingMe.tier === "premium" || _billingMe.course);
    /* IN_ANDROID_APP matters as much as owning it. Every other purchase
       control on this sheet is hidden inside the Play build, because Play
       requires its own billing for digital goods; a Stripe "Buy the course"
       button surviving there is a policy breach, not a missed sale. */
    cw.hidden = !courseTxt || !!owns || IN_ANDROID_APP;
    const cs = $("up-course-sub");
    if (cs && courseTxt) {
      /* the server writes the course's size onto <html>: no count in here
         to go stale when a module is added */
      const nl = (document.documentElement.dataset.courseLessons || "").trim();
      cs.textContent = "Only want the "
        + (/^\d+$/.test(nl) ? nl + " lessons" : "lessons") + "? " + courseTxt + " once.";
    }
  }
  const pill = $("premium-btn-price");
  if (pill) pill.textContent = pr.monthly ? pr.monthly + "/mo" : "";
}

function selectPlan(plan) {
  _upPlan = plan === "monthly" ? "monthly" : "yearly";
  for (const p of ["yearly", "monthly"]) {
    const el = $("up-plan-" + p);
    if (!el) continue;
    el.classList.toggle("on", p === _upPlan);
    el.setAttribute("aria-checked", p === _upPlan ? "true" : "false");
  }
  renderUpgradePrices();
}

function _promoMsg(text, cls) {
  const el = $("up-promo-msg");
  if (!el) return;
  el.textContent = text || "";
  el.className = "up-promo-msg" + (cls ? " " + cls : "");
}

/* The sheet has ONE code box. A code is tried as a Stripe discount first,
   and anything Stripe does not know as an owner-issued access code. */
async function applyPromo(code, quiet) {
  code = String(code || "").trim().toUpperCase();
  const inp = $("up-promo");
  if (inp && inp.value !== code) inp.value = code;
  if (!code) { _upPromo = null; _promoMsg(""); renderUpgradePrices(); return; }
  if (!quiet) _promoMsg("checking…");
  // no Stripe checkout inside the Play build, so nothing to discount there
  if (IN_ANDROID_APP) { if (!quiet) await _tryAccessCode(code); return; }
  try {
    const r = await fetch("/api/billing/promo", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code }),
    });
    if (!r.ok) {
      _upPromo = null;
      renderUpgradePrices();
      // never on the quiet pre-fill, only when a person pressed Apply
      if (r.status === 404 && !quiet) { await _tryAccessCode(code); return; }
      let d = null; try { d = (await r.json()).detail; } catch (e) {}
      _promoMsg(typeof d === "string" ? d : "that code is not valid", "bad");
      return;
    }
    _upPromo = await r.json();
    const off = _upPromo.percent_off ? _upPromo.percent_off + "% off" : "discount";
    const dur = _upPromo.duration === "forever" ? ", for as long as you stay subscribed"
      : _upPromo.duration === "once" ? " your first payment"
      : _upPromo.duration === "repeating" && _upPromo.duration_in_months
        ? " for " + _upPromo.duration_in_months + " months" : "";
    _promoMsg(code + " applied: " + off + dur + ".", "ok");
  } catch (e) {
    _upPromo = null;
    _promoMsg("could not check that code, try again", "bad");
  }
  renderUpgradePrices();
}

async function _tryAccessCode(code) {
  if (typeof osRedeemCode !== "function") { _promoMsg("that code is not valid", "bad"); return; }
  const a = await osRedeemCode(code, _promoMsg);
  if (a && a.unknown) {
    _promoMsg("That code was not recognised. Check for a typo and try again.", "bad");
  } else if (a && a.signin) {
    // signed out, the server has not looked the code up at all, so this
    // must not claim it is real; the code rides through the sign-in reload
    _promoMsg("Sign in with Google and the code is applied straight after.", "bad");
  }
}

function showCodeRow(focus) {
  const row = $("up-promo-row"), t = $("up-code-toggle");
  if (!row) return;
  row.classList.remove("hidden");
  if (t) t.setAttribute("aria-expanded", "true");
  // after extras.js's modal observer, which focuses the dialog on open
  if (focus) setTimeout(() => { const inp = $("up-promo"); if (inp) inp.focus(); }, 0);
}


/* ---------------- Google Play purchase (Android app only) ----------------
   The website's price is not shown here on purpose: Play bills in the
   buyer's own currency and Google's formatted price is the only honest
   number to put in front of them. */
async function renderPlayPurchase() {
  const status = $("up-status");
  if (!status) return;
  let host = $("up-play");
  if (!host) {
    host = document.createElement("div");
    host.id = "up-play";
    host.style.margin = "10px 0 0";
    status.parentNode.insertBefore(host, status.nextSibling);
  }
  host.innerHTML = "";

  if (!window.osPlay || !osPlay.ready()) {
    status.textContent = "Premium is not available for purchase in this app.";
    return;
  }
  if (!osPlay.signedIn()) {
    // entitlement attaches to the account, not the handset, so that a
    // subscription survives a reinstall and follows them to other devices
    status.textContent = "Sign in first, then Premium can be purchased here.";
    /* a sentence with no way to act on it was the whole of this branch;
       sign-in reloads the page, so leave the intent for resumeIntent() */
    const sb = document.createElement("button");
    sb.className = "abtn next";
    sb.style.cssText = "display:block;width:100%;margin:8px 0";
    sb.textContent = "Sign in with Google";
    sb.onclick = () => {
      try { localStorage.osWant = "play"; } catch (e) {}
      $("upgrade-modal").classList.add("hidden");
      openSignin();
    };
    host.appendChild(sb);
    return;
  }

  status.textContent = "Loading plans…";
  const plans = await osPlay.plans();
  if (!plans.length) {
    // No plans comes back for a real reason, not a transient one: billing
    // is unavailable on the device, or the subscription is not live yet.
    // "Try again shortly" would be a promise we cannot keep.
    status.textContent = "Premium is not available for purchase in this app.";
    return;
  }
  status.textContent = "";
  for (const plan of plans) {
    const b = document.createElement("button");
    b.className = "abtn next";
    b.style.cssText = "display:block;width:100%;margin:8px 0";
    const per = plan.period === "P1Y" ? "a year" : "a month";
    b.textContent = plan.price + " " + per;
    b.onclick = async () => {
      b.disabled = true;
      status.textContent = "Opening Google Play…";
      const r = await osPlay.buy(plan.basePlanId);
      b.disabled = false;
      if (r && r.ok) {
        status.textContent = "Thank you. Premium is active on your account.";
        await billingMe(true);
        setTimeout(() => location.reload(), 1200);
      } else if (r && r.cancelled) {
        status.textContent = "";
      } else {
        status.textContent = (r && r.reason) || "That did not go through.";
      }
    };
    host.appendChild(b);
  }
}

/* One count per sheet open, tagged with what opened it. The server folds
   the source onto a fixed list (metrics.UPGRADE_SOURCES); the owner reads
   it in Settings > "Where people come from". Sent before anything that can
   fail, so a sheet that errors on the way up is still counted as seen. */
function countUpgradeOpen(source) {
  try {
    fetch("/api/funnel/upgrade-open", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ source: source || "other" }),
      keepalive: true,
    }).catch(() => {});
  } catch (e) { /* measurement must never break the sheet */ }
}

/* true while the sheet is selling the one-off course rather than Premium */
let _upCourse = false;

function _courseSellable(me) {
  const courseTxt = ((me && me.prices && me.prices.course) || "").trim();
  const owns = me && (me.tier === "premium" || me.course);
  return !!courseTxt && !owns && !IN_ANDROID_APP;
}

/* Switch the open sheet between the one-off course and Premium. */
function setUpgradeCourseMode(on) {
  _upCourse = !!on;
  const sub = [".up-plans", ".up-points:not(.up-cpoints)"];
  for (const sel of sub) {
    const el = document.querySelector(sel);
    if (el) el.classList.toggle("hidden", _upCourse);
  }
  const cp = $("up-cpoints");
  if (cp) cp.classList.toggle("hidden", !_upCourse);
  const sp = $("up-see-premium");
  if (sp) sp.classList.toggle("hidden", !_upCourse);
  const tc = $("up-trust-cancel");
  if (tc) tc.hidden = _upCourse;          // nothing to cancel on a one-off
  const cw = $("up-course");
  if (cw && _upCourse) cw.hidden = true;  // the small link IS the sheet now
  const card = document.querySelector("#upgrade-modal .modal");
  if (card) card.setAttribute("aria-label", _upCourse ? "Buy the PLO course" : "OmahaSolve Premium");
  renderUpgradePrices();
}

async function openUpgrade(reason, source, opts) {
  const me = await billingMe(true);
  /* the owner's "See what buyers see" shows the buyer's sheet to an account
     that already has Premium; checkout from it would only say so */
  const preview = !!(opts && opts.preview);
  const subbed = !preview && me && (me.plan === "sub" || me.plan === "comp");
  _upPreview = preview;
  // a member looking at their own plan is not somebody considering a purchase
  if (!subbed && !preview) countUpgradeOpen(source);
  /* the caller builds this with <b> tags (see the upgrade branch of the
     402 handler), and textContent rendered them as literal characters. The
     content is server-built from a fixed vocabulary of verbs plus numbers. */
  $("up-reason").innerHTML = reason || "";
  $("up-status").textContent = "";
  const showBuy = !IN_ANDROID_APP && !subbed;
  for (const sel of [".up-plans", ".up-points", ".up-ctawrap", ".up-trust", "#up-fine"]) {
    const el = document.querySelector(sel);
    if (el) el.classList.toggle("hidden", !showBuy);
  }
  // the code box stays reachable in the Play build (access codes only)
  $("up-more").classList.toggle("hidden", subbed);
  const keepCodeOpen = !subbed && (source === "code" || !!_upPromo);
  $("up-promo-row").classList.toggle("hidden", !keepCodeOpen);
  $("up-code-toggle").setAttribute("aria-expanded", keepCodeOpen ? "true" : "false");
  if (!subbed) $("up-title").textContent = "Train without limits";
  renderMemberCard(me, subbed);
  if (IN_ANDROID_APP) {
    // Stripe stays hidden here whatever happens: Google requires Play
    // Billing for anything bought in the app. If the Play plugin is
    // present we offer Play checkout; if it is not (an older build, or a
    // webview that is not ours) we say plainly that it cannot be bought.
    $("up-portal").classList.add("hidden");
    if (!subbed) renderPlayPurchase();
  }
  _upCourse = false;
  if (!showBuy) {
    for (const id of ["up-cpoints", "up-see-premium"]) { const el = $(id); if (el) el.classList.add("hidden"); }
  }
  if (showBuy) {
    // the course wall's "Just the course" and a resumed course purchase:
    // the one-off is the sheet, not a link under the subscription
    const wantCourse = !!(opts && opts.course) && _courseSellable(me);
    selectPlan(_upPlan);
    setUpgradeCourseMode(wantCourse);
    const def = (me && me.prices && me.prices.promo_default) || "";
    const inp = $("up-promo");
    if (def && inp && !inp.value && !_upPromo) applyPromo(def, true);
    else renderUpgradePrices();
  }
  $("upgrade-modal").classList.remove("hidden");
  const card = document.querySelector("#upgrade-modal .modal");
  if (card) card.scrollTop = 0;
  if (source === "code" && !subbed) showCodeRow(true);
}

/* What an account that already has Premium sees when it opens the sheet:
   the plan in one sentence, and for a subscriber the one button that
   changes the card or cancels. */
function renderMemberCard(me, subbed) {
  $("up-member").classList.toggle("hidden", !subbed);
  $("up-owner").classList.toggle("hidden", !(subbed && me && me.owner));
  if (!subbed) return;
  $("up-title").textContent = "You have Premium";
  const sub = me.plan === "sub";
  const until = sub && me.period_end
    ? new Date(me.period_end * 1000).toLocaleDateString(undefined,
        { day: "numeric", month: "long", year: "numeric" })
    : "";
  /* A cancelled subscription still runs to period_end but does not renew,
     and a Google Play subscription is managed in Play, not in Stripe's
     portal (which answers "no subscription to manage"). Bug hunt
     2026-09-29: the card told both "renews on <date>". */
  const play = me.billed_by === "play";
  let line;
  if (sub && me.past_due) {
    /* a failed renewal: Premium runs two days past the first failure,
       then stops until the card works (billing.PAST_DUE_GRACE_SECS) */
    const stops = me.past_due_until
      ? new Date(me.past_due_until * 1000).toLocaleString(undefined,
          { day: "numeric", month: "long", hour: "numeric", minute: "2-digit" })
      : "";
    const on = me.tier === "premium";
    $("up-title").textContent = on ? "Your last payment did not go through" : "Premium is paused";
    line = (on
      ? "Your last payment did not go through. Premium stays on" + (stops ? " until " + stops : " for now") + ". "
      : "Your last payment did not go through, so Premium is paused. ")
      + "Update your card from here and it comes straight back. Stripe also retries the payment by itself.";
  } else if (!sub) {
    line = "Your access was granted, so there is nothing to pay, renew or cancel.";
  } else if (me.cancels) {
    line = (until ? "Your subscription is cancelled and ends on " + until + ". "
                  : "Your subscription is cancelled and will not renew. ")
      + "Premium stays on until then. You can restart it from here before that date.";
  } else if (play) {
    line = (until ? "Your subscription renews on " + until + ". " : "")
      + "It is billed through Google Play: change or cancel it in the Play Store app, under Payments and subscriptions.";
  } else {
    line = (until ? "Your subscription renews on " + until + ". " : "")
      + "Change your card or cancel from here; cancelling keeps Premium until the end of the paid period.";
  }
  $("up-member-plan").textContent = line;
  $("up-portal").classList.toggle("hidden", !sub || play || IN_ANDROID_APP);
}

let _upPreview = false;

async function startCheckout(plan) {
  /* The second guard. Every Stripe control is hidden inside the app shell,
     but hiding is CSS and CSS failed once: a display rule beat the hidden
     attribute and "Buy the course" stayed live in the Play build, a Google
     Play billing breach (audit 2026-09-27). Whatever calls this, the app
     never reaches Stripe. */
  if (IN_ANDROID_APP) {
    const st = $("up-status");
    if (st) st.textContent = "Premium is not available for purchase in this app.";
    return;
  }
  if (_upPreview) {
    $("up-status").textContent = "This is a preview of the buyer's sheet; your account already has Premium.";
    return;
  }
  /* disable the button that was actually pressed. It used to always be the
     subscription CTA, so buying the course greyed out the wrong control and
     left the one being clicked live for a second checkout. */
  const cta = plan === "course" && !_upCourse ? $("up-course-cta") : $("up-cta");
  if (cta) cta.disabled = true;
  $("up-status").textContent = "opening secure checkout\u2026";
  try {
    const r = await fetch("/api/billing/checkout", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ plan, promo: _upPromo ? _upPromo.code : "" }),
    });
    if (r.status === 401) {
      /* Sign-in reloads the page, so without this the intent is lost:
         somebody who came from the course wall to buy the course signs in
         and lands on the trainer with no sheet and no idea where it went. */
      try { localStorage.osWant = plan; } catch (e) {}
      // the sheet is closed, but "opening secure checkout…" must not be
      // what it says when it is next opened (audit D, 2026-09-27)
      $("up-status").textContent = "";
      $("upgrade-modal").classList.add("hidden");
      openSignin();
      toast("Sign in with Google first. The purchase attaches to your account.");
      return;
    }
    if (!r.ok) {
      let d = null; try { d = (await r.json()).detail; } catch (e) {}
      $("up-status").textContent = typeof d === "string" ? d : "could not start checkout, try again";
      return;
    }
    const out = await r.json();
    location.href = out.url; // Stripe's hosted page; card details never touch our server
  } catch (e) {
    $("up-status").textContent = "could not start checkout, try again";
  } finally {
    if (cta) cta.disabled = false;
  }
}

async function goPortal() {
  try {
    const r = await fetch("/api/billing/portal", { method: "POST" });
    if (r.ok) location.href = (await r.json()).url;
    else toast("no subscription to manage on this account");
  } catch (e) { toast("could not open the billing portal"); }
}

if ($("up-monthly")) $("up-monthly").onclick = () => startCheckout("monthly");
if ($("up-yearly")) $("up-yearly").onclick = () => startCheckout("yearly");
if ($("up-portal")) $("up-portal").onclick = goPortal;
if ($("up-plan-yearly")) $("up-plan-yearly").onclick = () => selectPlan("yearly");
if ($("up-plan-monthly")) $("up-plan-monthly").onclick = () => selectPlan("monthly");
if ($("up-cta")) $("up-cta").onclick = () => startCheckout(_upCourse ? "course" : _upPlan);
if ($("up-see-premium")) $("up-see-premium").onclick = () => {
  setUpgradeCourseMode(false);
  const r = $("up-reason"); if (r) r.innerHTML = "";
};
if ($("up-course-cta")) $("up-course-cta").onclick = () => startCheckout("course");
if ($("up-promo-apply")) $("up-promo-apply").onclick = () => applyPromo($("up-promo").value);
if ($("up-promo")) $("up-promo").addEventListener("keydown", (e) => {
  if (e.key === "Enter") { e.preventDefault(); applyPromo(e.target.value); }
});
if ($("premium-btn")) $("premium-btn").onclick = () => openUpgrade("", "pill");
/* one click from the header to the plan and the way out of it */
if ($("account-pill")) $("account-pill").onclick = () => openUpgrade("", "member");
if ($("up-code-toggle")) $("up-code-toggle").onclick = () => showCodeRow(true);
if ($("up-owner-preview")) $("up-owner-preview").onclick = () => openUpgrade("", "pill", { preview: true });
/* the owner's controls live in Settings (fetched from the owner-gated
   console); this is the short way there from the Premium chip */
if ($("up-owner-console")) $("up-owner-console").onclick = () => {
  $("upgrade-modal").classList.add("hidden");
  $("settings-modal").classList.remove("hidden");
  renderAccountSection();
  setTimeout(() => {
    const sec = $("settings-admin");
    if (sec) sec.scrollIntoView({ behavior: "smooth", block: "start" });
  }, 80);
};

// the header pill: visible to anyone who could buy (paywall on, not a
// subscriber, not inside the Android app), carrying the live monthly price
async function renderPremiumPill() {
  const el = $("premium-btn");
  if (!el) return;
  const me = await billingMe();
  const show = !!(me && me.paywall && !IN_ANDROID_APP
    && me.plan !== "sub" && me.plan !== "comp");
  el.style.display = show ? "" : "none";
  if (show) renderUpgradePrices();
  /* A subscriber used to get NO header affordance at all, because the pill
     simply disappeared once you paid. Cancelling then meant knowing to look
     in Settings > Account, which nobody does — including the owner, who
     could not find it either. A subscription you cannot obviously leave is
     a chargeback and, in the UK, a consumer-rights problem. So a paying
     account keeps a quiet chip that goes straight to the account row. */
  const mine = $("account-pill");
  if (mine) {
    const paying = !!(me && (me.plan === "sub" || me.plan === "comp"));
    mine.style.display = paying && !IN_ANDROID_APP ? "" : "none";
    mine.textContent = me && me.plan === "comp" ? "✓ Premium" : "Premium · manage";
    mine.title = me && me.plan === "comp"
      ? "your plan: granted access"
      : "your plan: change your card or cancel";
  }
}
renderPremiumPill();

// Settings > Account: the one place a subscriber can always find their
// plan and the way OUT of it. Cancellation must never require hitting a
// paywall limit to become visible.
async function renderAccountSection() {
  const sec = $("set-account-section"), row = $("set-account-row");
  if (!sec || !row) return;
  const acct = accountInfo();
  if (!acct) { sec.style.display = "none"; return; }
  sec.style.display = "";
  row.innerHTML = '<span class="note">loading account…</span>';
  const me = await billingMe(true);
  let plan = "Included access";
  if (me && me.plan === "comp") plan = "Premium (granted)";
  else if (me && me.tier === "premium" && me.period_end) {
    plan = "Premium until " + new Date(me.period_end * 1000).toLocaleDateString();
  } else if (me && me.plan === "sub") plan = "Premium";
  row.innerHTML = "";
  const who = document.createElement("span");
  who.className = "note";
  who.style.cssText = "text-transform:none;letter-spacing:normal";
  who.textContent = `${acct.email} · ${plan}`;
  row.appendChild(who);
  if (me && me.plan === "sub") {
    const b = document.createElement("button");
    b.className = "toggle";
    b.textContent = "Manage or cancel subscription";
    b.title = "opens Stripe's secure billing page: cancel, change plan or update your card";
    b.onclick = goPortal;
    row.appendChild(b);
  } else if (me && me.paywall && me.tier !== "premium") {
    const b = document.createElement("button");
    b.className = "toggle";
    b.textContent = "Go premium";
    b.onclick = () => { $("settings-modal").classList.add("hidden"); openUpgrade("", "settings"); };
    row.appendChild(b);
  }
  const out = document.createElement("button");
  out.className = "minibtn";
  out.textContent = "sign out on this device";
  out.onclick = () => {
    try {
      delete localStorage.osAccount;
      localStorage.osDevice = (crypto.randomUUID ? crypto.randomUUID() :
        "d" + Math.random().toString(36).slice(2) + Date.now().toString(36));
    } catch (e) {}
    nativeSignOut();
    location.reload();
  };
  row.appendChild(out);
}
if ($("settings-btn")) $("settings-btn").addEventListener("click", renderAccountSection);

// owner-only comp controls (visible with the admin token): grant or
// revoke unlimited access by email, no server shell needed
async function compCall(on) {
  const email = ($("comp-email").value || "").trim();
  const st = $("comp-status");
  if (!email) { st.textContent = "enter their Google email first"; return; }
  try {
    const r = await fetch("/api/admin/comp", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, on }),
    });
    const d = await r.json();
    if (!r.ok) { st.textContent = d.detail || "did not work"; return; }
    st.textContent = `${d.email}: unlimited access ${d.comp ? "ON" : "OFF"}`;
  } catch (e) { st.textContent = "could not reach the server"; }
}
/* The owner console (comps, access codes, the funnel, cache builders) used
   to be markup in the public index.html, hidden with display:none, so every
   visitor and crawler was served "Access codes (hand these out)". It is now
   fetched from /api/admin/console, which answers only the owner, and the
   handlers are bound once it lands. */
let _ownerConsole = null;
let _lastBuilderStatus = null;
function loadOwnerConsole() {
  if (_ownerConsole) return _ownerConsole;
  _ownerConsole = fetch("/api/admin/console").then((r) => {
    if (!r.ok) throw new Error("console " + r.status);
    return r.json();
  }).then((d) => {
    const host = $("settings-admin");
    if (!host || !d || !d.html) return;
    host.innerHTML = d.html;
    host.style.display = "";
    bindOwnerConsole();
    if (typeof window.osBindOwnerCodes === "function") window.osBindOwnerCodes();
    paintBuilders();
  }).catch(() => { _ownerConsole = null; });
  return _ownerConsole;
}
function paintBuilders() {
  const s = _lastBuilderStatus;
  const b = $("grinder-btn"), sp = $("selfplay-btn");
  if (!b || !sp) return;
  b.style.display = IS_OPERATOR ? "" : "none";
  sp.style.display = IS_OPERATOR ? "" : "none";
  if (!s) return;
  b.textContent = "Grinder: " + (s.grinder ? `ON · ${s.grinder_generated + s.linecov_generated} spots` : "OFF");
  b.className = "toggle" + (s.grinder ? " on" : "");
  b.dataset.on = s.grinder ? "1" : "";
  sp.textContent = "Self-play: " + (s.selfplay ? `ON · ${s.selfplay_hands} hands` : "OFF");
  sp.className = "toggle" + (s.selfplay ? " on" : "");
  sp.dataset.on = s.selfplay ? "1" : "";
}
function bindOwnerConsole() {
  if ($("comp-grant")) $("comp-grant").onclick = () => compCall(true);
  if ($("comp-revoke")) $("comp-revoke").onclick = () => compCall(false);
  if ($("comp-list")) $("comp-list").onclick = async () => {
    const st = $("comp-status");
    try {
      const r = await fetch("/api/admin/comp");
      const d = await r.json();
      if (!r.ok) { st.textContent = d.detail || "did not work"; return; }
      st.textContent = d.comps.length
        ? "unlimited: " + d.comps.map((c) => c.email).join(", ")
        : "nobody has granted access yet";
    } catch (e) { st.textContent = "could not reach the server"; }
  };
  if ($("selfplay-btn")) $("selfplay-btn").onclick = async () => {
    const on = !$("selfplay-btn").dataset.on;
    await fetch("/api/selfplay", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ on }),
    });
    refreshGrinder();
  };
  if ($("grinder-btn")) $("grinder-btn").onclick = async () => {
    const on = !$("grinder-btn").dataset.on;
    await fetch("/api/grinder", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ on }),
    });
    refreshGrinder();
  };
}

// a 402 verdict from any gated endpoint lands here
function handlePaywallVerdict(d) {
  if (!d || typeof d !== "object") return false;
  if (d.code === "signin") {
    openSignin();
    /* The first wall anybody meets, and the ask is free. If their play has
       already shown a pattern, say it: "here is something we found in your
       hands, keep it" beats "you have run out". The ask here is an
       ACCOUNT, so this must not talk about Premium. */
    let msg = d.reason || "sign in with Google to continue";
    if (d.leak && d.leak.headline) {
      const bb = Math.round((d.leak.lost_bb || 0) * 10) / 10;
      const cost = (d.leak.priced === false || !bb)
        ? "" : ", costing " + bb + "bb";
      msg = d.leak.headline + " " + d.leak.count + " times so far" + cost
        + ". Sign in to keep that history and carry on.";
    }
    toast(msg, 9000);
    announce(msg);
    return true;
  }
  if (d.code === "upgrade") {
    /* Lead with what they are getting wrong, not with what the cap is. A
       player stopped at a limit is far more moved by "you have done this
       six times and it cost you 9bb" than by a list of features. */
    let reason = d.reason || "";
    if (d.leak && d.leak.headline) {
      const bb = Math.round((d.leak.lost_bb || 0) * 10) / 10;
      const cost = (d.leak.priced === false || !bb)
        ? "" : ` and it has cost <b>${bb}bb</b>`;
      reason = `${d.leak.headline}. You have done it <b>${d.leak.count} times</b>`
        + `${cost}. Premium is unlimited reps on exactly`
        + ` that, plus the history to watch it close. ` + reason;
    }
    openUpgrade(reason, "limit");
    announce(d.reason || "daily allowance reached");
    return true;
  }
  return false;
}

// back from Stripe: say what happened, then clean the URL.
// This is also where the course meter's wall lands. The whole billing flow
// lives on this page, redeem box included, so the wall hands off here rather
// than growing a second checkout path inside the course for us to keep
// correct in two places.
/* toast() lives in extras.js, which index.html loads AFTER this file, and
   checkoutReturn below runs while this file is still executing. Calling
   toast there threw "toast is not a function", which stopped the rest of
   app.js: back from Stripe (paid or cancelled) the table never loaded and
   the sign-in and stats buttons were dead (bug hunt 2026-09-29). */
function toastWhenReady(msg, ms) {
  if (typeof toast === "function") { toast(msg, ms); return; }
  document.addEventListener("DOMContentLoaded", () => {
    if (typeof toast === "function") toast(msg, ms);
  }, { once: true });
}

(function checkoutReturn() {
  const q = new URLSearchParams(location.search);
  const st = q.get("upgrade");
  const wantsCode = q.get("code") === "1";
  const wantsSignin = q.get("signin") === "1";
  // which course link sent them: the meter above a lesson, or the wall
  const from = q.get("from") || "";
  /* the course wall's button quotes the monthly price ("See Premium, $25 a
     month"), and the sheet opened on the yearly plan, so the first price the
     buyer saw on it was $199 (journey audit 2026-09-29) */
  const wantPlan = q.get("plan");
  if (wantPlan === "monthly" || wantPlan === "yearly") _upPlan = wantPlan;
  if (!st && !wantsCode && !wantsSignin) return;
  history.replaceState(null, "", location.pathname);
  /* A link from the course (Premium, the one-off, a code, sign in) is here
     for a sheet, not a hand: nothing is dealt behind it, and closing it is
     what takes them to the table (audit D, 2026-09-27). The hold covers the
     moment before the sheet is on screen. */
  const sheet = st === "courseonly" || st === "course" || wantsCode
    || (wantsSignin && !accountInfo());
  if (sheet) holdDeal("intent");
  const shown = () => releaseDeal("intent");
  if (st === "success") {
    toastWhenReady("Payment received. Your account unlocks the moment Stripe confirms it, usually within seconds.", 9000);
    setTimeout(() => billingMe(true), 4000);
  } else if (st === "cancelled") {
    toastWhenReady("Checkout closed, nothing was charged.");
  } else if (st === "courseonly") {
    /* Somebody who took the one-off link at the course wall has already
       chosen. Open the sheet on the offer rather than making them find it
       again under the subscription. */
    openUpgrade("", "course_oneoff", { course: true }).finally(shown);
  } else if (st === "course" || wantsCode) {
    openUpgrade(wantsCode ? "" : "Unlock the rest of the course",
      wantsCode ? "code" : (from === "meter" ? "course_meter" : "course_wall")).finally(shown);
  } else if (wantsSignin) {
    // openSignin() signs you OUT when you already have an account, which is
    // the opposite of what somebody following "already subscribed?" wants
    if (accountInfo()) toastWhenReady("You are already signed in on this device.");
    else { openSignin(); shown(); }
  }
})();

/* Somebody who was sent to sign in mid-purchase comes back here after the
   reload. Pick the sheet up where they left it rather than making them
   find it again. */
(function resumeIntent() {
  let want = null;
  try { want = localStorage.osWant; localStorage.removeItem("osWant"); } catch (e) {}
  if (!want || !accountInfo()) return;
  // they picked a plan before the sign-in; the sheet comes back on it, not
  // on the yearly default (a monthly buyer was put back on $199)
  if (want === "monthly" || want === "yearly") _upPlan = want;
  holdDeal("resume");   // the sheet comes back up in 900ms: no hand behind it
  if (want.startsWith("code:")) {
    // they pressed Redeem while signed out; finish what they asked for
    const code = want.slice(5);
    setTimeout(() => {
      openUpgrade("", "code").then(() => {
        const inp = $("up-promo");
        if (inp) inp.value = code;
        // Stripe already said no before the sign-in, so straight to redeem
        if (code) _tryAccessCode(code);
      }).catch(() => {}).finally(() => releaseDeal("resume"));
    }, 900);
    return;
  }
  setTimeout(() => {
    (want === "course"
      ? openUpgrade("Signed in. The course is yours for good once you buy it.", "resume", { course: true })
      : openUpgrade("Signed in. Pick up where you left off.", "resume"))
      .catch(() => {}).finally(() => releaseDeal("resume"));
  }, 900);
})();

/* ---------------- stats panel ---------------- */

let _seriesCache = null;

function drawCurve(cv, seriesList) {
  // seriesList: [{deltas, color, width}] sharing one scale; the first
  // entry is the headline (its total is labelled)
  const ctx = cv.getContext("2d");
  const w = (cv.width = cv.clientWidth || 600);
  const h = cv.height;
  ctx.clearRect(0, 0, w, h);
  const lines = seriesList
    .map((s) => {
      let cum = 0;
      return { ...s, ys: s.deltas.map((v) => (cum += v)) };
    })
    .filter((s) => s.ys.length);
  if (!lines.length) {
    ctx.fillStyle = "#888";
    ctx.font = "12px sans-serif";
    ctx.fillText("no hands yet", 10, 22);
    return;
  }
  const all = lines.flatMap((s) => s.ys);
  const min = Math.min(0, ...all), max = Math.max(0, ...all);
  const span = max - min || 1;
  const n = Math.max(...lines.map((s) => s.ys.length));
  const X = (i) => 4 + (w - 8) * (n === 1 ? 1 : i / (n - 1));
  const Y = (v) => h - 16 - (h - 30) * ((v - min) / span);
  ctx.strokeStyle = "rgba(128,128,128,.35)";
  ctx.beginPath(); ctx.moveTo(0, Y(0)); ctx.lineTo(w, Y(0)); ctx.stroke();
  for (const s of [...lines].reverse()) {
    ctx.strokeStyle = s.color;
    ctx.lineWidth = s.width || 2;
    ctx.beginPath();
    s.ys.forEach((v, i) => (i ? ctx.lineTo(X(i), Y(v)) : ctx.moveTo(X(i), Y(v))));
    ctx.stroke();
  }
  const head = lines[0];
  const last = head.ys[head.ys.length - 1];
  ctx.fillStyle = "#888"; ctx.font = "11px sans-serif";
  ctx.fillText((max > 0 ? "+" : "") + max.toFixed(1), 4, 11);
  ctx.fillText(min.toFixed(1), 4, h - 4);
  ctx.fillStyle = head.color;
  ctx.fillText((last >= 0 ? "+" : "") + last.toFixed(1) + " bb over " + head.ys.length, w - 110, 11);
}

function statsSince() {
  // the larger of the reset point and the selected date range
  const reset = parseFloat(localStorage.osStatsSince || "0") || 0;
  const days = parseFloat($("stats-range") ? $("stats-range").value : "0") || 0;
  const range = days > 0 ? Date.now() / 1000 - days * 86400 : 0;
  return Math.max(reset, range);
}

async function renderStatsPanel() {
  try {
    _seriesCache = await (await fetch(
      `/api/stats/series?since=${statsSince()}`)).json();
  } catch (e) {
    _seriesCache = { hands: [], decisions: [] };
  }
  // ONE graph, one meaning: profit in Play mode, real completed
  // hands only - plus the thin all-in EV line (same hands with each
  // stack-off scored at its equity instead of the runout). Training
  // hands (voids, corrections, abandoned spots) are not poker results.
  const bots = _seriesCache.hands.filter((r) => r[2] === 1);
  drawCurve($("graph-net"), [
    { deltas: bots.map((r) => r[1]), color: "#4aa981", width: 2.5 },
    { deltas: bots.map((r) => r[3] != null ? r[3] : r[1]), color: "#c9a86a", width: 1.25 },
  ]);
  const profit = bots.reduce((a, r) => a + r[1], 0);
  const evp = bots.reduce((a, r) => a + (r[3] != null ? r[3] : r[1]), 0);
  const per100 = bots.length ? (100 * profit / bots.length) : 0;
  const rows = [
    ["Hands", bots.length],
    ["Profit", (profit >= 0 ? "+" : "") + profit.toFixed(1) + " bb"],
    ["bb/100", (per100 >= 0 ? "+" : "") + per100.toFixed(1)],
    ["All-in EV", (evp >= 0 ? "+" : "") + evp.toFixed(1) + " bb"],
  ];
  const grid = $("stats-grid");
  grid.innerHTML = "";
  for (const [label, val] of rows) {
    const d = document.createElement("div");
    d.className = "stat";
    d.innerHTML = `<label>${label}</label><b>${val}</b>`;
    grid.appendChild(d);
  }
  // training summary for the same window, computed from the series
  const dec = _seriesCache.decisions;
  const sk = $("stats-streak");
  if (sk) {
    let stats2 = {};
    try { stats2 = await (await fetch("/api/stats")).json(); } catch (e) {}
    const bits = [];
    if (stats2.day_streak >= 1) bits.push(`Day streak: ${stats2.day_streak} 🔥`);
    const need = 10 - (stats2.today_decisions || 0);
    if (need > 0) bits.push(need === 1 ? "1 more graded decision keeps today alive"
                                       : `${need} more graded decisions keep today alive`);
    sk.textContent = bits.join(" · ");
  }
  const t = $("stats-training");
  if (t) {
    if (!dec.length) {
      t.textContent = "Training after the flop: nothing graded in this period.";
    } else {
      const evLost = dec.reduce((a, r) => a + r[1], 0);
      const scored = dec.filter((r) => r[2] && !["unknown", "off-tree"].includes(r[2]));
      const ok = scored.filter((r) => r[2] === "ok").length;
      const acc = scored.length ? Math.round(100 * ok / scored.length) : null;
      // only decisions priced in big blinds are in the series, which is
      // every graded decision after the flop and none before it; the header
      // counts both, so this line says which ones it means
      t.textContent = `Training after the flop: ${dec.length} graded decision${dec.length === 1 ? "" : "s"}`
        + (acc != null ? `, ${acc}% accuracy` : "")
        + `, ${evLost.toFixed(1)} bb EV lost to mistakes.`;
    }
  }
}

async function openRanges(id) {
  let r = null;
  try {
    const resp = await fetch(`/api/hand/${id}/ranges`);
    if (resp.ok) r = await resp.json();
  } catch (e) {}
  const body = $("ranges-body");
  /* A seat whose range failed to materialise is NOT shown: its placeholder is
     built from that player's real cards, so drawing it would both lie about
     the model and reveal a hand that may never have gone to showdown. */
  const gap = (r && r.degraded && r.degraded.length)
    ? `<div class="note" style="text-transform:none;margin-top:10px">No range model was built for ${r.degraded.join(", ")} on this hand, so there is nothing honest to show for ${r.degraded.length > 1 ? "those seats" : "that seat"}.</div>`
    : "";
  if (!r || !Object.keys(r.by_pos || {}).length) {
    body.innerHTML = '<div class="note" style="text-transform:none">No postflop range model exists for this hand.</div>' + gap;
  } else {
    /* A column of twenty-four card strings is the raw model, not a read.
       What a player wants to know is what KIND of hands he could have, so
       lead with the shape of the range and keep the combo list underneath
       for anybody who wants to check the working. */
    const readOf = (pos) => {
      const rd = (r.reads || {})[pos];
      if (!rd || !rd.buckets || !rd.buckets.length) return "";
      const top = Math.max(...rd.buckets.map((b) => b.pct)) || 1;
      return `<div class="xread">` + rd.buckets.map((b) => {
        const eg = (b.examples || []).slice(0, 2).map((c) =>
          `<span class="xeg">${c.replace(/(..)/g, "$1 ").trim()}</span>`).join("");
        return `<div class="xrow">
          <div class="xlab">${b.label}</div>
          <div class="xtrack"><i class="x-${b.key}" style="width:${Math.round(100 * b.pct / top)}%"></i></div>
          <div class="xpct">${b.pct}%</div>
          <div class="xegs">${eg}</div></div>`;
      }).join("") + `</div>`;
    };
    /* The list is the strongest few of a SAMPLE of the range, so name both
       numbers. Without them a reader counts 24 holdings and concludes the
       bot was playing 24 hands. */
    const sizeNote = (pos, nShown) => {
      const z = (r.sizes || {})[pos] || {};
      const model = z.model || nShown;
      const full = z.full;
      const n = (v) => Number(v).toLocaleString();
      if (full && full > model)
        return `the strongest ${n(nShown)} of the ${n(model)} holdings this bot's model held, themselves sampled from ${n(full)} in the range`;
      if (model > nShown)
        return `the strongest ${n(nShown)} of the ${n(model)} holdings this bot's model held`;
      return `the ${n(nShown)} holdings this bot's model held`;
    };
    body.innerHTML = Object.entries(r.by_pos).map(([pos, combos]) => {
      // materialised ranges are usually a UNIFORM sample of combos, so
      // per-combo percentages are noise ("everything says 0.5%") -
      // show weights only when they genuinely vary
      const ws = combos.map(([, w]) => w);
      const varies = ws.length && Math.max(...ws) > Math.min(...ws) * 1.5;
      return `<div class="rankhead" style="margin-top:14px">${pos}</div>`
        + readOf(pos)
        + `<details class="xraw"><summary>${sizeNote(pos, combos.length)}</summary>`
        + `<div class="note" style="text-transform:none;column-width:130px">`
        + combos.map(([k, w]) =>
          k.replace(/(..)/g, "$1 ").trim()
          + (varies ? ` <span style="color:var(--muted)">${(w * 100).toFixed(1)}%</span>` : ""))
          .join("<br>")
        + "</div></details>";
    }).join("") + gap;
  }
  $("ranges-modal").classList.remove("hidden");
}

async function openStats() {
  $("stats-modal").classList.remove("hidden");
  await renderStatsPanel();
}

// one looseness dial: presets position it, dragging it goes custom.
// The label speaks poker (approximate VPIP), interpolated from the
// measured preset points, never the raw internal number.
const BIAS_OF_STYLE = { nit: -70, tight: -35, gto: 0, loose: 45, maniac: 80 };
const VPIP_POINTS = [[-100, 11], [-70, 13], [-35, 18], [0, 21], [45, 27], [80, 42], [100, 48]];
function vpipOf(bias) {
  for (let i = 1; i < VPIP_POINTS.length; i++) {
    const [x0, y0] = VPIP_POINTS[i - 1], [x1, y1] = VPIP_POINTS[i];
    if (bias <= x1) return Math.round(y0 + (y1 - y0) * (bias - x0) / (x1 - x0));
  }
  return 48;
}
function syncBiasRow() {
  const sel = $("table-style"), sl = $("entry-bias");
  if (!sel || !sl) return;
  if (sel.value !== "custom" && sel.value in BIAS_OF_STYLE) {
    sl.value = String(BIAS_OF_STYLE[sel.value]);
  }
  if ($("entry-bias-val")) {
    $("entry-bias-val").textContent = "~" + vpipOf(parseInt(sl.value, 10)) + "% VPIP";
  }
}
if ($("table-style")) $("table-style").onchange = () => { syncBiasRow(); pushSettings(); };
if ($("entry-bias")) {
  $("entry-bias").oninput = () => {
    if ($("table-style")) $("table-style").value = "custom";
    if ($("entry-bias-val")) {
      $("entry-bias-val").textContent = "~" + vpipOf(parseInt($("entry-bias").value, 10)) + "% VPIP";
    }
  };
  $("entry-bias").onchange = pushSettings;
}
syncBiasRow();
if ($("stats-btn")) $("stats-btn").onclick = openStats;
if ($("signin-btn")) $("signin-btn").onclick = openSignin;
syncSigninButton();
if ($("stats-range")) $("stats-range").onchange = renderStatsPanel;
if ($("stats-reset")) $("stats-reset").onclick = () => {
  try { localStorage.osStatsSince = String(Date.now() / 1000); } catch (e) {}
  if ($("stats-range")) $("stats-range").value = "0";
  renderStatsPanel();
  if (typeof toast === "function") {
    toast("stats start from now; old hands stay in your review history");
  }
};
// mode-aware settings: the bot-table controls live in their own
// section, training controls in theirs, pace and auto-deal are shared.
// Nodes are MOVED (not cloned) so every id and handler stays live.
(function arrangeSettings() {
  const bots = $("set-bots-row"), pace = $("set-pace-row");
  if (bots) {
    for (const id of ["table-style", "entry-bias-row", "bet-fracs-row"]) {
      if ($(id)) bots.appendChild($(id));
    }
  }
  if (pace) {
    if ($("pace")) pace.appendChild($("pace"));
    const ad = $("chk-autodeal");
    if (ad && ad.closest("label")) pace.appendChild(ad.closest("label"));
    const wd = $("chk-whydetail");
    if (wd && wd.closest("label")) pace.appendChild(wd.closest("label"));
  }
})();
function syncSettingsSections() {
  const mode = $("game-mode") ? $("game-mode").value : "explore";
  if ($("set-bots-section")) {
    $("set-bots-section").style.display = mode === "bots" ? "" : "none";
  }
  if ($("set-training-section")) {
    $("set-training-section").style.display = mode === "bots" ? "none" : "";
  }
}
syncSettingsSections();
$("table-size").onchange = () => pushSettingsAndDeal();
$("game-mode").onchange = async () => {
  // the player made a real choice: from here on their saved mode is
  // honoured verbatim, including "free"
  try { localStorage.osModeChosen = "1"; } catch (e) {}
  syncSettingsSections();
  await pushSettingsAndDeal();
};

/* ---------------- actions ---------------- */

let handSeq = 0;

/* first-load progress: staged milestones plus a slow asymptotic crawl
   while the deal request is in flight, snapping to 100% on success. On
   failure the overlay says so and retries, a broken server must never
   look like a silently blank table. */
let _loadPct = 0, _loadTimer = null, _loadErr = false;

function setLoad(pct, msg) {
  const wrap = $("loadwrap");
  if (!wrap || wrap.classList.contains("hidden")) return;
  const behind = pct < _loadPct; // a late-resolving stage must not regress the message
  _loadPct = Math.max(_loadPct, pct);
  $("loadbar-fill").style.width = _loadPct + "%";
  if (msg && !behind && !_loadErr) $("loadmsg").textContent = msg;
}

function loadCrawl() {
  // creep toward 90% while waiting so the bar always shows life
  clearInterval(_loadTimer);
  _loadTimer = setInterval(() => {
    if (_loadPct < 90) setLoad(_loadPct + Math.max(0.4, (90 - _loadPct) * 0.06));
  }, 350);
}

function loadDone() {
  clearInterval(_loadTimer);
  _loadErr = false;
  const wrap = $("loadwrap");
  if (!wrap || wrap.classList.contains("hidden")) return;
  setLoad(100, "");
  wrap.classList.add("done");
  setTimeout(() => wrap.classList.add("hidden"), 400);
}

function loadError(msg) {
  clearInterval(_loadTimer);
  const wrap = $("loadwrap");
  if (!wrap || wrap.classList.contains("hidden")) return;
  _loadErr = true; // stop later "loading…" messages from papering over the error
  $("loadmsg").innerHTML = `${esc(msg)}<br><span class="note">retrying automatically…</span>`;
}

// same overlay, but for answers that will NOT be retried (the paywall's
// sign-in and daily-allowance verdicts): promising a retry there is a lie.
// The overlay carries its own button: telling someone to sign in without
// showing them WHERE was a real complaint on launch day.
function loadStop(msg, code) {
  clearInterval(_loadTimer);
  const wrap = $("loadwrap");
  if (!wrap || wrap.classList.contains("hidden")) return;
  _loadErr = true;
  const btn = code === "signin"
    ? '<br><button class="abtn next" style="margin-top:14px;min-width:220px" onclick="openSignin()">Sign in with Google</button>'
    : code === "upgrade"
      ? '<br><button class="abtn next" style="margin-top:14px;min-width:220px" onclick="openUpgrade(&quot;&quot;, &quot;limit_button&quot;)">See Premium</button>'
      : "";
  $("loadmsg").innerHTML = esc(msg) + btn;
}

/* Single flight. Two taps 120ms apart on Next hand, plus the auto-deal
   timer that was still armed from the finished hand, dealt THREE hands
   (audit D, 2026-09-27), each one a sample hand spent. A deal asked for
   while one is already on its way is dropped, and any deal cancels the
   auto-deal timer. `{force: true}` is for a settings change, which must
   supersede a deal made under the old settings. */
async function newHand(opts) {
  const force = !!(opts && opts.force === true);
  if (_dealing && !force) return;
  clearTimeout(adTimer);
  // a person pressed Next hand (or changed a setting): they may deal again
  // after the wall, and the wall answers them; auto-deal never does
  if (!(opts && opts.auto)) _walled = false;
  _dealing = true;
  const my = ++handSeq;
  // the finished hand's banner goes now, not as the new hand lands: its
  // result used to sit over the new hand's live buttons
  const bn = $("banner");
  if (bn && state && state.finished) bn.classList.remove("show");
  try {
    await _dealHand(my);
  } finally {
    if (my === handSeq) _dealing = false;
  }
}

async function _dealHand(my) {
  // a fresh hand starts with a clean action guard: any act() still in
  // flight for the PREVIOUS hand is already invalidated by the handSeq
  // bump (it will see seq !== handSeq and discard its reply), so its
  // lingering actPending=true must not lock the new hand. Without this a
  // slow act followed by a mid-hand deal (settings/drill change) left the
  // new hand frozen — buttons dead, no feedback — until the old request
  // finally resolved.
  actPending = false;
  const url = "/api/hand/new";
  setLoad(45, "dealing your first hand…");
  loadCrawl();
  let res, s;
  try {
    res = await fetch(url, { method: "POST" });
    s = res.ok ? await res.json() : null;
  } catch (e) {
    res = null;
  }
  if (my !== handSeq) return; // superseded by a newer deal (mode switch)
  // cancel any in-flight paced reveal of the PREVIOUS hand: its orphaned
  // timer chain used to finish later and overwrite state with the old
  // hand's final view on top of the freshly dealt one
  if (reveal) { clearTimeout(reveal.timer); reveal = null; }
  if (!res || !res.ok || !s || !s.id) {
    const busy = res && (res.status === 500 || res.status === 503);
    const limited = res && res.status === 429;
    // 409 = Instant has nothing FULLY solved to deal. That is a real
    // answer, not a failure: Instant's whole promise is that every hand it
    // deals is solved end to end, so when none is available it must say so
    // rather than quietly deal an unsolved hand. Never auto-retry it -
    // the corpus will not have changed four seconds later.
    const nothingSolved = res && res.status === 409;
    // 402 = the paywall said no (sign in, or daily allowance spent).
    // A real answer, never retried; the modal it opens is the next step.
    if (res && res.status === 402) {
      // the wall is an answer, and auto-deal must never ask again: it used
      // to re-deal into the 402 every 1.7s (14 walls in 25s, each one
      // re-opening sign-in and a toast)
      _walled = true;
      clearTimeout(adTimer);
      let d = null; try { d = (await res.json()).detail; } catch (e) {}
      if (state) { render(); } else { loadStop((d && d.reason) || "Sign in to continue.", d && d.code); }
      handlePaywallVerdict(d);
      return;
    }
    let detail = null;
    if (limited || nothingSolved) { try { detail = (await res.json()).detail; } catch (e) {} }
    if (nothingSolved) {
      const msg = detail || "No fully-solved hand is available for these "
        + "settings yet. Switch the game mode to Part-solved to play now.";
      if (state) { toast(msg, 9000); } else { loadError(msg); }
      announce(msg);
      return;
    }
    if (state) {
      toast(limited ? (detail || "rate limited, pausing a moment") : "deal failed, retrying…");
    } else {
      loadError(limited ? (detail || "rate limited, pausing a moment") :
        busy ? "The server is busy right now (heavy background work)." :
        "Can't reach the server.");
      announce("Still loading, the server is busy. Retrying.");
    }
    // a 429 means we're dealing too fast — retrying at 4s would just
    // keep tripping the limiter and extend the lockout
    setTimeout(() => { if (my === handSeq) newHand(); }, limited ? 20000 : 4000);
    return;
  }
  state = s;
  loadDone();
  render();
  onboardMaybeStart(); // no-op once seen; never blocks the table
}

/* ---------------- opponent action pacing ----------------
   The server fast-forwards every bot action in one response; at any pace
   other than instant we hold the previous view and replay the new
   actions one at a time (or on click/space in step-by-step mode). */
let pace = "instant"; // default flipped from "fast" 2026-08-21
const PACE_MS = { fast: 550, normal: 1100, slow: 2100 };
let reveal = null; // {final, steps, idx, street, timer}

function initPace() {
  const sel = $("pace");
  if (["instant", "fast", "normal", "slow", "manual"].includes(localStorage.osPace)) {
    pace = localStorage.osPace;
  }
  sel.value = pace;
  sel.onchange = () => { pace = sel.value; localStorage.osPace = pace; if (reveal) finishReveal(); };
}

function startReveal(prev, final) {
  const prevN = (prev.log || []).filter((e) => e.kind !== "scripted").length;
  const steps = (final.log || []).filter((e) => e.kind !== "scripted").slice(prevN)
    .filter((e) => e.kind !== "wins" && e.kind !== "void");
  // hero's own action shows immediately; villains get paced
  while (steps.length && steps[0].pos === final.hero_pos) {
    applyRevealStep(steps.shift(), final, prev);
  }
  // Streets dealt with NO betting on them (library-edge runout, all-in
  // runout) leave no log steps, so the board used to jump from the flop
  // straight to the final showdown view in one frame, the reported
  // "zoomed away to the showdown". Synthesise one reveal step per newly
  // dealt street so the runout plays out card by card at table pace.
  const prevCards = (prev.board || []).length;
  const finalCards = (final.board || []).length;
  for (const [n, st] of [[3, 1], [4, 2], [5, 3]]) {
    if (finalCards >= n && prevCards < n && !steps.some((e) => e.street >= st)) {
      steps.push({ kind: "board", street: st, pos: null });
    }
  }
  steps.sort((a, b) => a.street - b.street); // stable: log order kept within a street
  if (!steps.length) { state = final; render(); return; }
  maybeExplainRunout(final); // say WHY before the runout starts, not after
  reveal = {
    final, steps, idx: 0,
    street: Math.max(0, ["preflop", "flop", "turn", "river", "done"].indexOf(prev.street)),
  };
  $("actions").innerHTML = pace === "manual"
    ? '<div class="note" style="align-self:center">click the table (or press space) for the next action</div>' : "";
  if (pace !== "manual") reveal.timer = setTimeout(revealStep, PACE_MS[pace] || 550);
}

function applyRevealStep(e, final, base) {
  const seat = document.querySelector(`.seat[data-pos="${e.pos}"]`);
  if (!seat) return;
  seat.querySelectorAll(".acttag").forEach((x) => x.remove());
  const kindCls = ["bet", "raise", "allin"].includes(e.kind) ? "aggr" : e.kind === "fold" ? "quit" : "pass";
  const amt = e.amount != null ? " " + fmt(e.amount) : "";
  seat.insertAdjacentHTML("beforeend", `<div class="acttag ${kindCls}">${e.kind}${amt}</div>`);
  if (e.kind === "fold") seat.classList.add("folded");
  announce(`${e.pos} ${e.kind}${e.amount != null ? " " + fmt(e.amount) : ""}.`);
}

function revealBoardTo(streetIdx, final) {
  const n = { 1: 3, 2: 4, 3: 5 }[streetIdx];
  if (!n) return;
  const board = $("board");
  const already = board.querySelectorAll(".card").length;
  board.innerHTML = "";
  const ro = runoutInfo(final);
  final.board.slice(0, n).forEach((c, i) => {
    const el = cardEl(c);
    el.classList.add(i >= already ? "flip-in" : "settled");
    if (ro && i >= ro.autoFromIdx) {
      el.classList.add("auto");
      el.title = "auto-dealt: past the solved library, not graded";
    }
    board.appendChild(el);
  });
  if (ro && n > ro.autoFromIdx) {
    board.insertAdjacentHTML("beforeend",
      '<div class="autodeal-note">auto-dealt, not graded</div>');
  }
  document.querySelectorAll(".seat .acttag").forEach((x) => x.remove());
  const streetName = { 1: "Flop", 2: "Turn", 3: "River" }[streetIdx];
  const autoNote = ro && n - 1 >= ro.autoFromIdx ? " Auto-dealt, not graded." : "";
  announce(`${streetName}: ${final.board.slice(streetIdx === 1 ? 0 : n - 1, n).map(cardName).join(", ")}.${autoNote}`);
}

function revealStep() {
  if (!reveal) return;
  const e = reveal.steps[reveal.idx];
  if (!e) {
    // let the last action sit on screen for a beat before the final state
    if (pace !== "manual") reveal.timer = setTimeout(finishReveal, PACE_MS[pace] || 550);
    else finishReveal();
    return;
  }
  if (e.street > reveal.street) {
    reveal.street = e.street;
    revealBoardTo(e.street, reveal.final);
  } else {
    applyRevealStep(e, reveal.final, state);
    reveal.idx += 1;
  }
  if (pace !== "manual") reveal.timer = setTimeout(revealStep, PACE_MS[pace] || 550);
}

function finishReveal() {
  if (!reveal) return;
  clearTimeout(reveal.timer);
  state = reveal.final;
  reveal = null;
  render();
}

document.addEventListener("click", (e) => {
  if (reveal && pace === "manual" && e.target instanceof Element && e.target.closest(".table-felt")) {
    revealStep();
  }
});
document.addEventListener("keydown", (e) => {
  if (reveal && pace === "manual" && (e.key === " " || e.key === "Enter")) {
    e.preventDefault();
    revealStep();
  }
});

let actPending = false;

async function act(payload) {
  if (!state || state.finished || actPending || reveal) return; // one action in flight
  actPending = true;
  const seq = handSeq; // if a new hand deals while we wait, drop the reply
  // a slow server reply (heavy background merge, live solve) greys the
  // buttons with zero feedback — users read that as "frozen". After
  // 400ms in flight, show that the click registered and we're waiting.
  const slowTimer = setTimeout(() => {
    const bar = $("actions");
    if (bar && !bar.querySelector(".actwait")) {
      const el = document.createElement("div");
      el.className = "note actwait";
      el.style.alignSelf = "center";
      // nothing is solved while an action is in flight in ANY mode (grades
      // are worked out after the reply); a slow reply is a busy server
      el.innerHTML = '<span class="spinner"></span> action sent, waiting for the server…';
      bar.appendChild(el);
    }
  }, 400);
  try {
    let res;
    try {
      res = await fetch(`/api/hand/${state.id}/act`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
    } catch (e) {
      res = null;
    }
    if (seq !== handSeq) return;
    if (!res || !res.ok) {
      // NEVER die silently: a dead hand (server restarted mid-play) deals
      // fresh; any other failure re-enables the action buttons to retry
      if (res && res.status === 404) {
        toast("that hand was lost in a server restart, dealing a new one");
        // the restart also wiped the in-memory session: re-push settings
        // so the fresh hand isn't dealt at server defaults
        restoreSettings().then(() => newHand({ force: true }));
      } else if (res && res.status === 429) {
        let d = null;
        try { d = (await res.json()).detail; } catch (e) {}
        toast(d || "rate limited, give it a few seconds");
        render();
      } else {
        let detail = null;
        try { detail = (await res.json()).detail; } catch (e) {}
        if (res && res.status === 400 && typeof detail === "string") {
          // e.g. an off-library bet size in Instant mode: name the solved
          // options instead of "didn't go through"
          toast(detail);
        } else {
          console.error(detail || "network error");
          toast("action didn't go through, try again");
        }
        render();
      }
      return;
    }
    let s;
    try {
      s = await res.json();
    } catch (e) {
      // a 200 with a broken/empty body must not strand the action buttons
      toast("bad reply from the server, try again");
      render();
      return;
    }
    if (seq !== handSeq) return;
    if (pace !== "instant" && state && state.id === s.id) {
      startReveal(state, s);
    } else {
      state = s;
      render();
    }
    // hand just settled: refresh the header stats now instead of
    // leaving them to the 20s/60s polls
    if (s.finished) {
      refreshStats().catch(() => {});
      refreshGrinder().catch(() => {});
    }
  } finally {
    clearTimeout(slowTimer);
    // only release the guard (and clear the waiting indicator) if THIS act
    // still owns the current hand. If a new hand dealt while we were in
    // flight (seq !== handSeq) newHand() already reset actPending and
    // cleared the action bar; a late-resolving stale act must not then
    // clear a guard that now belongs to a fresh action, nor rip out the
    // new hand's "waiting for the server…" indicator.
    if (seq === handSeq) {
      document.querySelectorAll(".actwait").forEach((el) => el.remove());
      actPending = false;
    }
  }
}

/* ---------------- first-launch onboarding ----------------
   One-time tips shown as a small corner card on first visit: sequential,
   skippable, and never blocking the table (no backdrop, fixed corner,
   modals render above it). Keying: one localStorage flag per tip
   (resumes a half-finished tour) plus a master version key osOnboardV.
   Bump ONBOARD_VERSION when the tips change materially and the whole
   tour shows again. */
const ONBOARD_VERSION = "1";
const ONBOARD_TIPS = [
  {
    key: "osTipGrading",
    title: "Grades you can trust",
    body: "Hands are graded against canonical solved spots. When your exact " +
      "four cards are not in the solved range, the grade uses the nearest " +
      "solved combo judged on the actual board, and the card's notes say " +
      "so, including how close the substitute is. Grading stays accurate " +
      "even for rare holdings.",
  },
  {
    key: "osTip3way",
    title: "3-way pots are estimates",
    body: "Three-way spots use a sampled solver, so those grades are strong " +
      "estimates rather than exact answers: about 5% of the pot exploitable " +
      "versus about 0.3% for heads-up solves. Treat close EV margins in " +
      "3-way pots with extra caution.",
  },
  {
    key: "osTip3waySlow",
    title: "Unsolved spots can be slow",
    body: "A spot outside the solved pool takes the solver several minutes, " +
      "up to half an hour for some heads-up flops, and occasionally stalls. " +
      "Both are normal: wait and the " +
      "grade lands on its coach card when ready, or just deal the next " +
      "hand and keep playing.",
  },
  {
    key: "osTipSettings",
    title: "Make it yours",
    body: "Open ⚙ Settings (top right) to choose how often you get " +
      "3-way pots, which hands you are dealt, whether villains ever fold, " +
      "action speed and auto-deal. The game mode selector in the header " +
      "switches between Part-solved training, Instant spots and Play.",
  },
];

let onboardStarted = false;

function onboardMaybeStart() {
  if (onboardStarted) return;
  let seenV = null;
  try { seenV = localStorage.osOnboardV; } catch (e) { return; }
  if (seenV === ONBOARD_VERSION) return;
  // RETIRED 2026-08-31, on every width. The phone case below had already
  // established that the tips are discoverable elsewhere - under the header
  // (?) and in the settings hints - which is an argument about the tips,
  // not about the screen size. A stranger gets one interruption, the
  // welcome choice, and then the product.
  onboardDone();
  return;
  /* One teacher at a time, part two. The welcome modal and this tour both
     fired on a first visit, so a stranger met a 90-word modal, a four-step
     corner tour and a live table in the same five seconds. Wait for the
     modal to go before starting. */
  const welcome = document.getElementById("modes-modal");
  if (welcome && !welcome.classList.contains("hidden")) {
    setTimeout(onboardMaybeStart, 600);
    return;
  }
  if (seenV && seenV !== ONBOARD_VERSION) {
    // the tour changed since this device last saw it: show it all again
    for (const t of ONBOARD_TIPS) { try { localStorage.removeItem(t.key); } catch (e) {} }
  }
  onboardStarted = true;
  onboardShow();
}

function onboardShow() {
  // one teacher at a time: while the tutorial is walking the table,
  // hold the tips card back and try again after it ends
  if (typeof _tut !== "undefined" && (_tut || document.getElementById("tut-box"))) {
    setTimeout(onboardShow, 4000);
    return;
  }
  let idx = -1;
  try { idx = ONBOARD_TIPS.findIndex((t) => localStorage[t.key] !== "1"); } catch (e) {}
  if (idx < 0) { onboardDone(); return; }
  const tip = ONBOARD_TIPS[idx];
  let el = $("onboard");
  if (!el) {
    el = document.createElement("div");
    el.id = "onboard";
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-modal", "false"); // the table stays fully usable
    el.setAttribute("aria-label", "Getting started tips");
    document.body.appendChild(el);
  }
  const dots = ONBOARD_TIPS.map((t, i) => `<i class="${i === idx ? "on" : ""}"></i>`).join("");
  const last = idx === ONBOARD_TIPS.length - 1;
  el.innerHTML = `
    <div class="ob-head"><b>${tip.title}</b><span class="ob-step">${idx + 1} of ${ONBOARD_TIPS.length}</span></div>
    <div class="ob-body">${tip.body}</div>
    <div class="ob-foot">
      <span class="ob-dots">${dots}</span>
      <span style="flex:1"></span>
      ${last ? "" : '<button class="minibtn" id="ob-skip">Skip all</button>'}
      <button class="abtn next" id="ob-next">${last ? "Done" : "Got it"}</button>
    </div>`;
  $("ob-next").onclick = () => {
    try { localStorage[tip.key] = "1"; } catch (e) {}
    onboardShow();
  };
  const sk = $("ob-skip");
  if (sk) sk.onclick = () => {
    for (const t of ONBOARD_TIPS) { try { localStorage[t.key] = "1"; } catch (e) {} }
    onboardDone();
  };
  announce(`Tip ${idx + 1} of ${ONBOARD_TIPS.length}: ${tip.title}. ${tip.body}`);
}

function onboardDone() {
  try { localStorage.osOnboardV = ONBOARD_VERSION; } catch (e) {}
  const el = $("onboard");
  if (el) el.remove();
}

// Escape dismisses the corner cards for keyboard users. They are non-modal
// (aria-modal="false") so they never trap focus or steal it from the table,
// but a keyboard-only player still needs a key to close them without
// hunting for the small dismiss button. Escape on the onboarding tour skips
// the rest of it (marks every tip seen); on the one-time notice it closes
// and remembers, matching each card's own button.
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  if ($("onboard")) {
    for (const t of ONBOARD_TIPS) { try { localStorage[t.key] = "1"; } catch (err) {} }
    onboardDone();
  }
});

/* ---------------- wiring ---------------- */

document.querySelectorAll(".tab").forEach((t) => {
  t.onclick = () => {
    document.querySelectorAll(".tab").forEach((x) => {
      x.classList.remove("active");
      x.setAttribute("aria-selected", "false");
      x.setAttribute("tabindex", "-1");
    });
    t.classList.add("active");
    t.setAttribute("aria-selected", "true");
    t.setAttribute("tabindex", "0");
    for (const name of ["coach", "analyse"]) {
      $(`panel-${name}`).classList.toggle("hidden", t.dataset.tab !== name);
    }
    if (t.dataset.tab === "analyse" && !an) renderAnalyseForm();
    // Analyse takes the whole window: entering a spot at a live table needs
    // the card grid and the solved tree visible at once, which does not fit
    // in the sidebar.
    document.body.classList.toggle("analyse-full", t.dataset.tab === "analyse");
  };
});
// roving tabindex: arrow keys move between tabs per the ARIA tabs pattern.
// Only VISIBLE tabs count: arrowing onto a hidden tab used to focus() it (a
// no-op that dropped focus to <body>) and then click() it, activating an
// empty hidden panel with no visible active tab. Skip anything not rendered.
document.querySelector(".side-tabs").addEventListener("keydown", (e) => {
  if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return;
  const tabs = [...document.querySelectorAll(".tab")]
    .filter((t) => t.offsetParent !== null);
  let i = tabs.indexOf(document.activeElement);
  if (i < 0) return;
  e.preventDefault();
  if (e.key === "ArrowLeft") i = (i - 1 + tabs.length) % tabs.length;
  else if (e.key === "ArrowRight") i = (i + 1) % tabs.length;
  else i = e.key === "Home" ? 0 : tabs.length - 1;
  tabs[i].focus();
  tabs[i].click();
});

// skip a poll tick if the previous request hasn't returned, on a slow
// server, stacking intervals otherwise pile up requests without bound
function guarded(fn) {
  let busy = false;
  return async () => {
    if (busy) return;
    busy = true;
    try { await fn(); } catch (e) { console.error(e); } finally { busy = false; }
  };
}
const _gStats = guarded(refreshStats), _gGrinder = guarded(refreshGrinder);

/* Poll budget. These run for EVERY open tab, so the intervals are a
   per-user load multiplier on a small serving box: at 1000 users a 3s
   loop is ~330 requests/second on its own.

   - stats  (/api/stats)  is user-facing but only moves when you act, and
     act() refreshes it directly, so the timer is a safety net.
   - status (/api/status) exists to drive the operator builder toggles and
     to re-sync the settings widgets. Players never need it at 4s — and
     re-writing every control from the server that often can stomp a
     selection the user is part-way through changing.
   Operators keep the fast cadence because they are watching the queue. */
const POLL_STATS_MS = IS_OPERATOR ? 5000 : 20000;
const POLL_STATUS_MS = IS_OPERATOR ? 4000 : 60000;
setInterval(_gStats, POLL_STATS_MS);
setInterval(_gGrinder, POLL_STATUS_MS);

setLoad(15, "connecting…");
initPace();
// re-assert saved settings BEFORE the first deal: after a server restart
// the in-memory session is back at defaults (100bb / 6-max / gto)
// the range pages open onto their panel (extras.js), not onto a hand
if (/^plo[56]-preflop-ranges$/.test(document.body.dataset.section || "")) holdDeal("ranges");
restoreSettings().then(async () => {
  dealWhenAtTable();
});
refreshStats().then(() => setLoad(35, "loading your table…")).catch(() => {});
refreshGrinder();

/* The home page and the section pages (/play, /trainer, /analyse, the range
   pages) carry their own words in #seo, below the app. It USED to be removed
   here on load, which left Google rendering every section page as a copy of
   the home page and the range pages' FAQ markup describing text nobody could
   see. It now stays, for readers and crawlers alike: one scroll below the
   table (style.css, "the page's own words").

   That makes the body a scroller, and a page's scroll keys must still not
   move the table: Space pressed mid-hand did nothing before and would now
   shove the table off the screen. A scroll key is left alone only where it
   has its own job: typing, a control that uses it, a dialog, the words
   themselves, or a panel that can still scroll that way. The wheel and touch
   scroll as on any page, which is how a reader reaches the words. */
(function () {
  const KEYS = { " ": 1, PageDown: 1, End: 1, ArrowDown: 1, PageUp: -1, Home: -1, ArrowUp: -1 };
  const OWN = "#seo, input, textarea, select, button, summary, [contenteditable], " +
    "[role=button], [role=tab], [role=slider], [role=radio], .modal-backdrop, #infopop";
  document.addEventListener("keydown", (e) => {
    const dir = KEYS[e.key];
    if (!dir || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
    const t = e.target instanceof Element ? e.target : null;
    if (t && t.closest(OWN)) return;
    for (let n = t; n && n !== document.body; n = n.parentElement) {
      const oy = getComputedStyle(n).overflowY;
      if ((oy === "auto" || oy === "scroll") && n.scrollHeight > n.clientHeight + 1) {
        const room = dir > 0 ? n.scrollHeight - n.clientHeight - n.scrollTop : n.scrollTop;
        if (room > 1) return;
      }
    }
    if (document.body.scrollTop < 2) e.preventDefault();
  });
})();
