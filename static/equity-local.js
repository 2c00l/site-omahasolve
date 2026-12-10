/* In-browser poker maths for the calculator pages.

   These pages used to ask the server (/api/holdem-equity, /api/equity,
   /api/starting-hands/check). The server is gone, so this file answers the
   same three questions in the browser with the same JSON shapes, and the page
   code in tools.js is unchanged apart from one honest method line.

   Exact wherever enumeration is cheap (any known board in hold'em, flop and
   later in Omaha); sampled otherwise, and then the answer says so, with the
   number of deals and the standard error bound, exactly as the server did.

   Cards are ints: rank << 2 | suit, ranks 2..A = 0..12, suits s h d c. */
(function () {
  "use strict";
  var RANKS = "23456789TJQKA", SUITS = "shdc";

  function cardInt(tok) {
    var r = tok[0].toUpperCase(), s = tok[1].toLowerCase();
    if (r === "1") throw new Error("write ten as T, not 10");
    var ri = RANKS.indexOf(r), si = SUITS.indexOf(s);
    if (ri < 0 || si < 0) throw new Error(tok + " is not a card (ranks 2-9 T J Q K A, suits s h d c)");
    return (ri << 2) | si;
  }
  function cardStr(c) { return RANKS[c >> 2] + SUITS[c & 3]; }
  function parseCards(text, what) {
    var s = String(text || "").replace(/[\s,]+/g, "").replace(/10/g, "T");
    if (s.length % 2) throw new Error("the " + what + " has a half-written card: use two characters per card, like As or Td");
    var out = [];
    for (var i = 0; i < s.length; i += 2) out.push(cardInt(s.substr(i, 2)));
    if (new Set(out).size !== out.length) throw new Error("the " + what + " has the same card twice");
    return out;
  }

  /* ------------------------------------------------------------ evaluator
     Works for 5, 6 or 7 cards. Returns an int: category << 20 | five 4-bit
     rank fields, so a bigger number is a better hand. */
  var rc = new Int8Array(13), sm = new Int32Array(4);
  function bitcount(m) { var n = 0; while (m) { m &= m - 1; n++; } return n; }
  function straightHigh(mask) {
    var ext = (mask << 1) | ((mask >> 12) & 1);           // bit 0 = ace low
    for (var top = 13; top >= 4; top--) if (((ext >> (top - 4)) & 31) === 31) return top - 1;
    return -1;
  }
  function topRanks(mask, n) {
    var v = 0, k = 0;
    for (var r = 12; r >= 0 && k < n; r--) if (mask >> r & 1) { v = (v << 4) | r; k++; }
    while (k < 5) { v <<= 4; k++; }
    return v;
  }
  function evalCards(cs, len) {
    rc.fill(0); sm.fill(0);
    var all = 0, i, c;
    for (i = 0; i < len; i++) { c = cs[i]; rc[c >> 2]++; sm[c & 3] |= 1 << (c >> 2); all |= 1 << (c >> 2); }
    for (i = 0; i < 4; i++) if (bitcount(sm[i]) >= 5) {
      var sf = straightHigh(sm[i]);
      if (sf >= 0) return (8 << 20) | (sf << 16);
      return (5 << 20) | topRanks(sm[i], 5);
    }
    var quad = -1, trips = -1, trips2 = -1, p1 = -1, p2 = -1, r;
    for (r = 12; r >= 0; r--) {
      if (rc[r] === 4) quad = r;
      else if (rc[r] === 3) { if (trips < 0) trips = r; else if (trips2 < 0) trips2 = r; }
      else if (rc[r] === 2) { if (p1 < 0) p1 = r; else if (p2 < 0) p2 = r; }
    }
    if (quad >= 0) return (7 << 20) | (quad << 16) | (topRanks(all & ~(1 << quad), 1) >> 4);
    if (trips >= 0) {
      var pr = Math.max(trips2, p1);
      if (pr >= 0) return (6 << 20) | (trips << 16) | (pr << 12);
    }
    var st = straightHigh(all);
    if (st >= 0) return (4 << 20) | (st << 16);
    if (trips >= 0) return (3 << 20) | (trips << 16) | (topRanks(all & ~(1 << trips), 2) >> 4);
    if (p1 >= 0 && p2 >= 0) return (2 << 20) | (p1 << 16) | (p2 << 12) | (topRanks(all & ~(1 << p1) & ~(1 << p2), 1) >> 8);
    if (p1 >= 0) return (1 << 20) | (p1 << 16) | (topRanks(all & ~(1 << p1), 3) >> 4);
    return topRanks(all, 5);
  }

  var buf7 = new Int32Array(7), buf5 = new Int32Array(5);
  function holdemValue(h0, h1, board, blen) {
    buf7[0] = h0; buf7[1] = h1;
    for (var i = 0; i < blen; i++) buf7[2 + i] = board[i];
    return evalCards(buf7, 2 + blen);
  }
  /* Omaha: exactly two from the hand and three from the board. */
  var TRIPLES = [];
  (function () { for (var a = 0; a < 5; a++) for (var b = a + 1; b < 5; b++) for (var c = b + 1; c < 5; c++) TRIPLES.push([a, b, c]); })();
  function omahaValue(hand, board) {
    var best = -1, n = hand.length;
    for (var i = 0; i < n; i++) for (var j = i + 1; j < n; j++) {
      buf5[0] = hand[i]; buf5[1] = hand[j];
      for (var t = 0; t < 10; t++) {
        var tr = TRIPLES[t];
        buf5[2] = board[tr[0]]; buf5[3] = board[tr[1]]; buf5[4] = board[tr[2]];
        var v = evalCards(buf5, 5);
        if (v > best) best = v;
      }
    }
    return best;
  }

  /* ------------------------------------------------------------ helpers */
  function deckWithout(dead) {
    var d = [];
    for (var c = 0; c < 52; c++) if (!dead.has(c)) d.push(c);
    return d;
  }
  function runouts(deck, need, fn) {           // every way to complete the board
    var idx = [], k = need;
    if (k === 0) { fn([]); return; }
    (function rec(start, picked) {
      if (picked.length === k) { fn(picked); return; }
      for (var i = start; i <= deck.length - (k - picked.length); i++) {
        picked.push(deck[i]); rec(i + 1, picked); picked.pop();
      }
    })(0, idx);
  }
  function choose(n, k) { var r = 1; for (var i = 0; i < k; i++) r = r * (n - i) / (i + 1); return Math.round(r); }
  function rnd(n) { return (Math.random() * n) | 0; }
  function sampleFrom(deck, k, out) {          // partial Fisher-Yates, deck is mutated order only
    for (var i = 0; i < k; i++) {
      var j = i + rnd(deck.length - i), t = deck[i];
      deck[i] = deck[j]; deck[j] = t; out[i] = deck[i];
    }
    return out;
  }
  /* Time-sliced loop so the page stays responsive: calls step() until it
     returns false or the budget is spent; resolves with the count done. */
  function sliced(step, budgetMs) {
    return new Promise(function (resolve) {
      var t0 = performance.now(), done = 0;
      (function chunk() {
        var t1 = performance.now();
        while (performance.now() - t1 < 40) {
          for (var k = 0; k < 200; k++) { if (!step()) return resolve(done); done++; }
        }
        if (performance.now() - t0 > budgetMs) return resolve(done);
        setTimeout(chunk, 0);
      })();
    });
  }
  function seBound(n) { return Math.round(50 / Math.sqrt(n) * 100) / 100; }

  /* ------------------------------------------------------------ hold'em */
  var RANGES = null;
  function loadRanges() {
    if (RANGES) return Promise.resolve(RANGES);
    return realFetch("/static/holdem-ranges.json").then(function (r) { return r.json(); })
      .then(function (j) { RANGES = j; return j; });
  }
  function randomRange() {
    var out = [];
    for (var a = 0; a < 52; a++) for (var b = a + 1; b < 52; b++) out.push([a, b, 1]);
    return out;
  }

  async function holdemEquity(q) {
    var hero = parseCards(q.get("hero"), "hero's hand");
    if (hero.length !== 2) throw new Error("hero's hand is two cards");
    var board = parseCards(q.get("board") || "", "board");
    if ([0, 3, 4, 5].indexOf(board.length) < 0) throw new Error("a board is preflop (no cards), a flop (3), a turn (4) or a river (5)");
    var mode = q.get("mode") || "hand", combos, label = null, villain = null;
    if (mode === "hand") {
      villain = parseCards(q.get("villain"), "villain's hand");
      if (villain.length !== 2) throw new Error("villain's hand is two cards");
      combos = [[villain[0], villain[1], 1]];
    } else if (mode === "random") {
      combos = randomRange(); label = "Any two cards";
    } else if (mode === "range") {
      var rs = await loadRanges(), rr = rs[q.get("rangeid") || ""];
      if (!rr) throw new Error("no such range");
      combos = rr.c; label = rr.label;
    } else throw new Error("mode must be hand, range or random");

    var all = hero.concat(board, villain || []);
    if (new Set(all).size !== all.length) throw new Error("a card cannot be in two places");
    var dead = new Set(hero.concat(board));
    combos = combos.filter(function (c) { return c[2] > 0 && !dead.has(c[0]) && !dead.has(c[1]); });
    if (!combos.length) throw new Error("every combination in that range shares a card with the hand or the board");
    var wsum = combos.reduce(function (s, c) { return s + c[2]; }, 0);

    var win = 0, tie = 0, tot = 0, deals = 0, method;
    var need = 5 - board.length, full = new Int32Array(5);
    for (var i = 0; i < board.length; i++) full[i] = board[i];

    if (board.length) {                       // exact: every runout, every combo
      method = "exact";
      var deck = deckWithout(dead);
      runouts(deck, need, function (ro) {
        for (var i = 0; i < need; i++) full[board.length + i] = ro[i];
        var hv = holdemValue(hero[0], hero[1], full, 5);
        var roSet = need ? ro : [];
        for (var k = 0; k < combos.length; k++) {
          var c = combos[k];
          if (roSet.indexOf(c[0]) >= 0 || roSet.indexOf(c[1]) >= 0) continue;
          var vv = holdemValue(c[0], c[1], full, 5);
          tot += c[2]; deals++;
          if (hv > vv) win += c[2]; else if (hv === vv) tie += c[2];
        }
      });
    } else {                                  // preflop: sampled
      method = "sampled";
      var cum = [], s = 0;
      for (var k = 0; k < combos.length; k++) { s += combos[k][2]; cum.push(s); }
      var tmp = new Int32Array(5), MAX = 400000;
      deals = await sliced(function () {
        if (deals >= MAX) return false;
        var x = Math.random() * s, lo = 0, hi = cum.length - 1;
        while (lo < hi) { var m = (lo + hi) >> 1; if (cum[m] < x) lo = m + 1; else hi = m; }
        var c = combos[lo];
        var d2 = new Set(dead); d2.add(c[0]); d2.add(c[1]);
        var deck = deckWithout(d2);
        sampleFrom(deck, 5, tmp);
        var hv = holdemValue(hero[0], hero[1], tmp, 5), vv = holdemValue(c[0], c[1], tmp, 5);
        tot += 1; deals++;
        if (hv > vv) win += 1; else if (hv === vv) tie += 1;
        return true;
      }, 1500);
      deals = tot;
    }
    var w = win / tot, t = tie / tot, heroEq = 100 * (w + t / 2);
    var out = {
      method: method, deals: deals, board: board.map(cardStr).join(""),
      hero: { cards: hero.map(cardStr).join(""), win: 100 * w, tie: 100 * t, equity: heroEq }
    };
    if (method === "sampled") out.error_points = seBound(deals);
    var side = { win: 100 * (1 - w - t), tie: 100 * t, equity: 100 - heroEq };
    if (villain) { side.cards = villain.map(cardStr).join(""); out.villain = side; }
    else { side.label = label; side.combos = combos.length; side.weight = wsum; out.villain_range = side; }
    return out;
  }

  /* ------------------------------------------------------------ Omaha */
  var GAME = { 4: "Pot Limit Omaha", 5: "five-card Omaha", 6: "six-card Omaha" };
  async function omahaEquity(q) {
    var raw = (q.get("h") || "").split(",").map(function (x) { return x.trim(); }).filter(Boolean).slice(0, 6);
    if (raw.length < 2) throw new Error("enter at least two hands (or one hand and a random one)");
    if (raw.length > 4) throw new Error("at most 4 hands");
    var hands = [], sizes = new Set(), seen = new Set();
    raw.forEach(function (h, i) {
      if (/^(random|rnd|\?|any)$/i.test(h)) { hands.push(null); return; }
      var cs = parseCards(h, "hand " + (i + 1));
      if (cs.length < 4 || cs.length > 6) throw new Error("hand " + (i + 1) + " has " + cs.length + " cards: a hand is 4, 5 or 6");
      sizes.add(cs.length);
      cs.forEach(function (c) { if (seen.has(c)) throw new Error(cardStr(c) + " appears twice"); seen.add(c); });
      hands.push(cs);
    });
    if (!sizes.size) throw new Error("at least one hand has to be known");
    if (sizes.size > 1) throw new Error("every hand needs the same number of cards");
    var n = sizes.values().next().value;
    var board = parseCards(q.get("b") || "", "board");
    if ([0, 3, 4, 5].indexOf(board.length) < 0) throw new Error("a board is a flop (3 cards), a turn (4) or a river (5)");
    board.forEach(function (c) { if (seen.has(c)) throw new Error(cardStr(c) + " appears twice"); seen.add(c); });

    var P = hands.length, win = new Float64Array(P), tie = new Float64Array(P), share = new Float64Array(P);
    var vals = new Int32Array(P), full = new Int32Array(5), need = 5 - board.length;
    for (var i = 0; i < board.length; i++) full[i] = board[i];
    function score(hs) {
      var best = -1, cnt = 0, p;
      for (p = 0; p < P; p++) { vals[p] = omahaValue(hs[p], full); if (vals[p] > best) { best = vals[p]; cnt = 1; } else if (vals[p] === best) cnt++; }
      for (p = 0; p < P; p++) if (vals[p] === best) {
        if (cnt === 1) win[p]++; else tie[p]++;
        share[p] += 1 / cnt;
      }
    }
    var randoms = hands.some(function (h) { return !h; });
    var deck0 = deckWithout(seen), total = 0, method;
    if (!randoms && need <= 2) {
      method = "exact";
      runouts(deck0, need, function (ro) {
        for (var i = 0; i < need; i++) full[board.length + i] = ro[i];
        score(hands); total++;
      });
    } else {
      method = "sampled";
      var hs = hands.slice(), MAX = 300000;
      var nr = hands.filter(function (h) { return !h; }).length, take = nr * n + need, tmp = new Int32Array(take);
      total = await sliced(function () {
        if (total >= MAX) return false;
        var deck = deck0.slice();
        sampleFrom(deck, take, tmp);
        var k = 0;
        for (var p = 0; p < P; p++) if (!hands[p]) { hs[p] = Array.prototype.slice.call(tmp, k, k + n); k += n; }
        for (var i = 0; i < need; i++) full[board.length + i] = tmp[k + i];
        score(hs); total++;
        return true;
      }, 1800);
    }
    var players = hands.map(function (h, p) {
      return { hand: h ? h.map(cardStr).join("") : "random",
               equity: 100 * share[p] / total, win: 100 * win[p] / total, tie: 100 * tie[p] / total };
    });
    var out = { players: players, method: method, deals: total, board: board.map(cardStr).join(""), game: GAME[n] };
    if (method === "sampled") out.error_points = seBound(total);
    return out;
  }

  /* ------------------------------------------- PLO starting-hand checker */
  var SH = null;
  function perms(a) {
    if (a.length <= 1) return [a];
    var out = [];
    a.forEach(function (x, i) { perms(a.slice(0, i).concat(a.slice(i + 1))).forEach(function (p) { out.push([x].concat(p)); }); });
    return out;
  }
  var SUIT_PERMS = perms(SUITS.split(""));
  function canonical(cards) {                // same as plo.bigomaha.canonical
    var best = null;
    SUIT_PERMS.forEach(function (perm) {
      var key = cards.map(function (c) { return c[0] + perm[SUITS.indexOf(c[1])]; })
        .sort(function (x, y) { return (RANKS.indexOf(y[0]) - RANKS.indexOf(x[0])) || (SUITS.indexOf(x[1]) - SUITS.indexOf(y[1])); })
        .join("");
      if (best === null || key < best) best = key;
    });
    return best;
  }
  function loadTable() {
    if (SH) return Promise.resolve(SH);
    return realFetch("/static/starting_hands.json").then(function (r) { return r.json(); }).then(function (d) {
      var rows = Object.keys(d.classes).map(function (k) { var v = d.classes[k]; return [v[0], v[2]]; })
        .sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; });
      d._eqs = rows.map(function (r) { return r[0]; });
      var t = 0; d._cum = rows.map(function (r) { t += r[1]; return t; });
      d._refined = new Set(d.refined || []);
      SH = d; return d;
    });
  }
  function bisectLeft(a, x) { var lo = 0, hi = a.length; while (lo < hi) { var m = (lo + hi) >> 1; if (a[m] < x) lo = m + 1; else hi = m; } return lo; }
  function bisectRight(a, x) { var lo = 0, hi = a.length; while (lo < hi) { var m = (lo + hi) >> 1; if (x < a[m]) hi = m; else lo = m + 1; } return lo; }
  async function startingCheck(q) {
    var cards = parseCards(q.get("hand"), "hand").map(cardStr);
    if (cards.length !== 4) throw new Error("a Pot Limit Omaha hand is 4 cards, that is " + cards.length);
    var d = await loadTable(), key = canonical(cards), row = d.classes[key];
    if (!row) throw new Error("that hand is missing from the table");
    var hu = row[0], eqs = d._eqs, cum = d._cum, total = cum[cum.length - 1];
    var i = bisectLeft(eqs, hu), below = i > 0 ? cum[i - 1] : 0;
    var deals = d._refined.has(key) ? d.method.refined_deals_hu : d.method.class_deals_hu;
    return {
      hand: cards.join(""), "class": key, hu: hu, four: row[1], combos: row[2],
      top: Math.round(100000 * (total - below) / total) / 1000,
      stronger_than: Math.round(100000 * below / total) / 1000,
      rank: eqs.length - bisectRight(eqs, hu) + 1, classes: eqs.length, hands: total,
      deals: deals, error_points: seBound(deals)
    };
  }

  /* ------------------------------------------------------------ routing */
  var realFetch = window.fetch.bind(window);
  var ROUTES = { "/api/holdem-equity": holdemEquity, "/api/equity": omahaEquity, "/api/starting-hands/check": startingCheck };
  window.fetch = function (input, init) {
    var url = typeof input === "string" ? input : (input && input.url) || "";
    var u = new URL(url, location.href), fn = u.origin === location.origin && ROUTES[u.pathname];
    if (!fn) return realFetch(input, init);
    return fn(u.searchParams).then(function (out) {
      return new Response(JSON.stringify(out), { status: 200, headers: { "Content-Type": "application/json" } });
    }, function (e) {
      return new Response(JSON.stringify({ detail: e && e.message || "could not calculate that" }), { status: 400, headers: { "Content-Type": "application/json" } });
    });
  };
  window.__pokerLocal = { evalCards: evalCards, omahaValue: omahaValue, holdemEquity: holdemEquity, omahaEquity: omahaEquity, startingCheck: startingCheck, canonical: canonical, parseCards: parseCards };
})();
