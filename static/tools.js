/* The two tool pages: the starting-hand checker on /plo-starting-hands and
   the equity calculator on /plo-equity-calculator. The pages are complete
   without this file; it adds the card picker and talks to
   /api/starting-hands/check (a table lookup) and /api/equity (the engine). */
"use strict";
(function () {
  const RANKS = "AKQJT98765432";
  const SUITS = "shdc";
  const PIP = { s: "♠", h: "♥", d: "♦", c: "♣" };
  const RW = { A: "Ace", K: "King", Q: "Queen", J: "Jack", T: "Ten", 9: "Nine", 8: "Eight",
    7: "Seven", 6: "Six", 5: "Five", 4: "Four", 3: "Three", 2: "Two" };
  const SW = { s: "spades", h: "hearts", d: "diamonds", c: "clubs" };
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const split = (h) => (h.match(/../g) || []);
  const cardHTML = (c, cls) =>
    `<span class="pc ${c[1]}${cls ? " " + cls : ""}" data-rank="${c[0]}" data-pip="${PIP[c[1]]}" ` +
    `role="img" aria-label="${RW[c[0]]} of ${SW[c[1]]}"></span>`;
  const handHTML = (h, cls) => `<span class="hand">${split(h).map((c) => cardHTML(c, cls === undefined ? "sm" : cls)).join("")}</span>`;
  const pretty = (cards) => cards.join(" ");
  const fmt = (x, d) => Number(x).toLocaleString("en-GB", { minimumFractionDigits: d, maximumFractionDigits: d });

  /* "As ah, 10d" -> {cards:["As","Ah","Td"]} or {err}. Tolerant of case,
     spaces, commas and a typed 10. */
  function parse(text) {
    let s = String(text || "").replace(/[\s,]+/g, "").replace(/10/g, "T");
    if (!s) return { cards: [] };
    if (/^(random|rnd|any|\?)$/i.test(s)) return { cards: [], random: true };
    if (s.length % 2) return { err: "each card is two characters, like As or Td" };
    const out = [];
    for (let i = 0; i < s.length; i += 2) {
      const r = s[i].toUpperCase(), su = s[i + 1].toLowerCase();
      if (RANKS.indexOf(r) < 0 || SUITS.indexOf(su) < 0)
        return { err: `${s.slice(i, i + 2)} is not a card` };
      const c = r + su;
      if (out.indexOf(c) >= 0) return { err: `${c} is there twice` };
      out.push(c);
    }
    return { cards: out };
  }

  /* ------------------------------------------------ theme, as the course */
  (function theme() {
    const btn = $("theme-toggle");
    if (!btn) return;
    const root = document.documentElement;
    const ORDER = ["light", "dark", "auto"];
    const ICON = { light: "&#9789;", dark: "&#9788;", auto: "&#9681;" };
    const saved = () => {
      try { const v = localStorage.getItem("osCourseTheme"); return (v === "dark" || v === "light") ? v : "auto"; }
      catch (e) { return "auto"; }
    };
    const paint = () => { btn.innerHTML = ICON[saved()]; };
    btn.onclick = () => {
      const next = ORDER[(ORDER.indexOf(saved()) + 1) % ORDER.length];
      try {
        if (next === "auto") localStorage.removeItem("osCourseTheme");
        else localStorage.setItem("osCourseTheme", next);
      } catch (e) {}
      if (next === "auto") root.removeAttribute("data-theme");
      else root.setAttribute("data-theme", next);
      paint();
    };
    paint();
  })();

  /* ------------------------------------------------ the card picker */
  function buildPicker(el, onPick) {
    if (!el) return null;
    let h = "";
    for (const s of SUITS) for (const r of RANKS)
      h += `<button type="button" class="${s}" data-card="${r + s}" aria-label="${RW[r]} of ${SW[s]}">${r === "T" ? "10" : r}${PIP[s]}</button>`;
    el.innerHTML = h;
    el.addEventListener("click", (e) => {
      const b = e.target.closest("button[data-card]");
      if (b && !b.disabled) onPick(b.dataset.card);
    });
    return (used, full) => {
      el.querySelectorAll("button").forEach((b) => {
        b.disabled = full || used.has(b.dataset.card);
      });
    };
  }

  function dealRandom(k, exclude) {
    const deck = [];
    for (const r of RANKS) for (const s of SUITS) if (!exclude.has(r + s)) deck.push(r + s);
    const out = [];
    for (let i = 0; i < k; i++) {
      const j = i + Math.floor(Math.random() * (deck.length - i));
      [deck[i], deck[j]] = [deck[j], deck[i]];
      out.push(deck[i]);
    }
    return out;
  }

  /* ------------------------------------------------ starting-hand checker */
  function checker() {
    const form = $("sh-form"), inp = $("sh-input"), slots = $("sh-slots"), res = $("sh-result");
    if (!form || !inp) return;
    const setPicker = buildPicker($("sh-picker"), (c) => {
      const p = parse(inp.value);
      const cards = (p.cards || []).slice(0, 4);
      if (cards.length >= 4 || cards.indexOf(c) >= 0) return;
      cards.push(c);
      inp.value = pretty(cards);
      sync();
      if (cards.length === 4) run();
    });
    function sync() {
      const p = parse(inp.value);
      const cards = p.cards || [];
      inp.classList.toggle("bad", !!p.err || cards.length > 4);
      let h = "";
      for (let i = 0; i < 4; i++) h += cards[i] ? cardHTML(cards[i]) : '<span class="pc empty"></span>';
      slots.innerHTML = h;
      if (setPicker) setPicker(new Set(cards), cards.length >= 4);
    }
    function show(html, bad) {
      res.hidden = false;
      res.classList.toggle("bad", !!bad);
      res.innerHTML = html;
    }
    async function run(ev) {
      if (ev) ev.preventDefault();
      const p = parse(inp.value);
      if (p.err) return show(esc(p.err), true);
      if ((p.cards || []).length !== 4) return show("A Pot Limit Omaha hand is four cards.", true);
      const hand = p.cards.join("");
      show("Looking it up…");
      try {
        const r = await fetch("/api/starting-hands/check?hand=" + encodeURIComponent(hand));
        const j = await r.json();
        if (!r.ok) return show(esc(j.detail || "Could not check that hand."), true);
        const top = j.top >= 10 ? fmt(j.top, 0) : j.top >= 1 ? fmt(j.top, 1) : fmt(Math.max(j.top, 0.01), 2);
        show(
          `<div>${handHTML(j.hand, "")}</div>` +
          `<div class="nums">` +
          `<div><b>${fmt(j.hu, 1)}%</b><span>against one random hand</span></div>` +
          `<div><b>${fmt(j.four, 1)}%</b><span>of the pot against three random hands</span></div>` +
          `<div><b>top ${top}%</b><span>of all ${j.hands.toLocaleString("en-GB")} starting hands</span></div></div>` +
          `<div class="meter" aria-hidden="true"><i style="left:${Math.min(100, Math.max(0, j.stronger_than)).toFixed(2)}%"></i></div>` +
          `<div class="meterlab" aria-hidden="true"><span>weakest</span><span>strongest</span></div>` +
          `<p class="fine">Number <b>${j.rank.toLocaleString("en-GB")}</b> of ${j.classes.toLocaleString("en-GB")} distinct hands, ` +
          `ranked by all-in equity against one random hand. Measured over ${j.deals.toLocaleString("en-GB")} deals, ` +
          `standard error at most ${fmt(j.error_points, 2)} points. ` +
          `<a href="/plo-equity-calculator?h=${j.hand},random#calc">Put it against other hands in the equity calculator</a></p>`);
        try { history.replaceState(null, "", "?hand=" + j.hand + "#checker"); } catch (e) {}
      } catch (e) {
        show("Could not calculate that. Try again.", true);
      }
    }
    form.addEventListener("submit", run);
    inp.addEventListener("input", sync);
    $("sh-clear").addEventListener("click", () => { inp.value = ""; res.hidden = true; sync(); });
    $("sh-random").addEventListener("click", () => {
      inp.value = pretty(dealRandom(4, new Set()));
      sync();
      run();
    });
    const q = new URLSearchParams(location.search).get("hand");
    if (q) { inp.value = pretty(parse(q).cards || []); sync(); run(); }
    else sync();
  }

  /* ------------------------------------------------ equity calculator */
  function calculator() {
    const form = $("eq-form"), box = $("eq-players"), boardInp = $("eq-board"), res = $("eq-result");
    if (!form || !box) return;
    let n = 4;
    let active = null;
    const players = () => Array.from(box.querySelectorAll(".player"));
    const fields = () => players().map((p) => p.querySelector("input")).concat([boardInp]);
    const cap = (inp) => (inp === boardInp ? 5 : n);

    const setPicker = buildPicker($("eq-picker"), (c) => {
      if (!active) active = firstOpen() || fields()[0];
      const p = parse(active.value);
      const cards = p.random ? [] : (p.cards || []);
      if (cards.length >= cap(active)) {
        const nx = firstOpen();
        if (!nx) return;
        setActive(nx);
        return setPicker && pickInto(nx, c);
      }
      pickInto(active, c);
    });
    function pickInto(inp, c) {
      const p = parse(inp.value);
      const cards = p.random ? [] : (p.cards || []);
      if (cards.indexOf(c) >= 0 || cards.length >= cap(inp)) return;
      cards.push(c);
      inp.value = pretty(cards);
      if (cards.length >= cap(inp)) { const nx = firstOpen(); if (nx) setActive(nx); }
      sync();
    }
    function firstOpen() {
      return fields().find((f) => {
        const p = parse(f.value);
        return !p.random && !p.err && (p.cards || []).length < cap(f);
      }) || null;
    }
    function setActive(inp) {
      active = inp;
      players().forEach((p) => p.classList.toggle("active", p.querySelector("input") === inp));
      $("eq-boardbox").classList.toggle("active", inp === boardInp);
    }
    function renumber() {
      players().forEach((p, i) => {
        p.dataset.i = i;
        const inp = p.querySelector("input");
        inp.id = "eq-h" + i;
        const lab = p.querySelector("label");
        lab.htmlFor = inp.id;
        lab.textContent = "Hand " + (i + 1);
        p.querySelector('[data-act="remove"]').hidden = players().length <= 2;
      });
      $("eq-add").hidden = players().length >= 4;
    }
    function sync() {
      const used = new Set();
      fields().forEach((inp) => {
        const p = parse(inp.value);
        const cards = p.cards || [];
        const want = cap(inp);
        const bad = !!p.err || (inp === boardInp
          ? (cards.length > 5 || [0, 3, 4, 5].indexOf(cards.length) < 0 && document.activeElement !== inp && cards.length > 0 && cards.length < 3)
          : cards.length > want);
        inp.classList.toggle("bad", bad);
        const pv = inp.parentElement.querySelector(".preview");
        if (pv) pv.innerHTML = p.random ? '<span class="randomtag">Random hand, dealt fresh each time</span>'
          : cards.map((c) => cardHTML(c, "sm")).join("");
        cards.forEach((c) => used.add(c));
      });
      if (setPicker) setPicker(used, false);
      renumber();
    }
    function setGame(k) {
      n = k;
      document.querySelectorAll("#eq-game button").forEach((b) => {
        const on = Number(b.dataset.n) === k;
        b.classList.toggle("sel", on);
        b.setAttribute("aria-pressed", on ? "true" : "false");
      });
      const ph = { 4: "As Ah Ks Kh", 5: "As Ah Ks Kh Qd", 6: "As Ah Ks Kh Qd Jd" }[k];
      players().forEach((p) => { p.querySelector("input").placeholder = ph; });
      sync();
    }
    function addPlayer(val) {
      if (players().length >= 4) return null;
      const p = players()[0].cloneNode(true);
      p.classList.remove("active");
      p.querySelector("input").value = val || "";
      box.appendChild(p);
      wirePlayer(p);
      sync();
      return p;
    }
    function wirePlayer(p) {
      const inp = p.querySelector("input");
      inp.addEventListener("focus", () => setActive(inp));
      inp.addEventListener("input", sync);
      p.addEventListener("click", (e) => { if (!e.target.closest("button")) setActive(inp); });
      p.querySelector('[data-act="random"]').addEventListener("click", () => {
        inp.value = "random"; sync(); const nx = firstOpen(); if (nx) setActive(nx);
      });
      p.querySelector('[data-act="remove"]').addEventListener("click", () => {
        if (players().length <= 2) return;
        if (active === inp) active = null;
        p.remove();
        sync();
      });
    }
    function show(html, bad) {
      res.hidden = false;
      res.classList.toggle("bad", !!bad);
      res.innerHTML = html;
    }
    function methodLine(j) {
      if (j.method === "exact") {
        const what = j.board ? "runout" : "board";
        return `Exact: every one of the ${j.deals.toLocaleString("en-GB")} possible ${what}${j.deals === 1 ? "" : "s"} dealt once.`;
      }
      return `Sampled: ${j.deals.toLocaleString("en-GB")} random deals, standard error at most ${fmt(j.error_points, 2)} points.`;
    }
    async function run(ev) {
      if (ev) ev.preventDefault();
      const hands = [];
      for (const inp of players().map((p) => p.querySelector("input"))) {
        const p = parse(inp.value);
        if (p.err) return show(esc(p.err), true);
        if (p.random) { hands.push("random"); continue; }
        if (!p.cards.length) continue;
        if (p.cards.length !== n)
          return show(`Every hand needs ${n} cards (or choose Random hand). Switch to ${p.cards.length >= 4 && p.cards.length <= 6 ? "PLO" + (p.cards.length === 4 ? "" : p.cards.length) + " above" : "four, five or six cards"}.`, true);
        hands.push(p.cards.join(""));
      }
      if (hands.length < 2) return show("Enter at least two hands, or one hand and a random one.", true);
      if (hands.every((h) => h === "random")) return show("At least one hand has to be known.", true);
      const b = parse(boardInp.value);
      if (b.err) return show(esc(b.err), true);
      if ([0, 3, 4, 5].indexOf(b.cards.length) < 0)
        return show("A board is a flop (3 cards), a turn (4) or a river (5).", true);
      const board = b.cards.join("");
      const go = $("eq-go");
      go.disabled = true;
      show("Dealing it out…");
      try {
        const q = "h=" + hands.join(",") + (board ? "&b=" + board : "");
        const r = await fetch("/api/equity?" + q);
        const j = await r.json().catch(() => ({}));
        if (!r.ok) return show(esc(j.detail || "Could not calculate that."), true);
        const rows = j.players.map((p) =>
          `<div class="eqrow">${p.hand === "random" ? '<span class="rlab">Random hand</span>' : handHTML(p.hand)}<span></span>` +
          `<div><div class="eq">${fmt(p.equity, 2)}%</div><div class="wt">win ${fmt(p.win, 2)}% · tie ${fmt(p.tie, 2)}%</div></div>` +
          `<div class="bar"><i style="width:${p.equity.toFixed(2)}%"></i></div></div>`).join("");
        show(`<div class="eqrows">${rows}</div><p class="fine">${methodLine(j)}</p>`);
        try { history.replaceState(null, "", "?" + q + "#calc"); } catch (e) {}
      } catch (e) {
        show("Could not calculate that. Try again.", true);
      } finally {
        go.disabled = false;
      }
    }

    players().forEach(wirePlayer);
    boardInp.addEventListener("focus", () => setActive(boardInp));
    boardInp.addEventListener("input", sync);
    $("eq-boardbox").addEventListener("click", (e) => { if (e.target !== boardInp) setActive(boardInp); });
    document.querySelectorAll("#eq-game button").forEach((b) =>
      b.addEventListener("click", () => {
        const k = Number(b.dataset.n);
        if (k === n) return;
        // a size change makes the typed hands wrong: clear them, keep randoms
        players().forEach((p) => {
          const inp = p.querySelector("input");
          if (!parse(inp.value).random) inp.value = "";
        });
        res.hidden = true;
        setGame(k);
        setActive(firstOpen() || fields()[0]);
      }));
    $("eq-add").addEventListener("click", () => { const p = addPlayer(""); if (p) setActive(p.querySelector("input")); });
    $("eq-clear").addEventListener("click", () => {
      while (players().length > 2) players()[players().length - 1].remove();
      fields().forEach((f) => { f.value = ""; });
      res.hidden = true;
      sync();
      setActive(fields()[0]);
    });
    form.addEventListener("submit", run);

    // ?h=AsAhKsKh,random&b=Kh7h2c loads a question (the worked examples link here)
    const qs = new URLSearchParams(location.search);
    const qh = (qs.get("h") || "").split(",").filter(Boolean).slice(0, 4);
    if (qh.length >= 2) {
      const sizes = qh.map((h) => parse(h)).filter((p) => p.cards && p.cards.length).map((p) => p.cards.length);
      if (sizes.length && [4, 5, 6].indexOf(sizes[0]) >= 0) setGame(sizes[0]);
      while (players().length < qh.length) addPlayer("");
      players().forEach((p, i) => {
        const pr = parse(qh[i]);
        p.querySelector("input").value = pr.random ? "random" : pretty(pr.cards || []);
      });
      boardInp.value = pretty(parse(qs.get("b") || "").cards || []);
      sync();
      run();
    } else {
      sync();
    }
    setActive(firstOpen() || fields()[0]);
  }

  function boot() { checker(); calculator(); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
