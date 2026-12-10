/* ============================================================================
   Recurring-leak panel.

   The rest of Stats answers "how am I doing". This answers "what should I fix",
   which is the only question that changes anybody's play. It renders whatever
   /api/leaks returns and says plainly when there is not enough data yet rather
   than inventing a pattern out of four hands.

   The notice at the bottom is the honest version of the paywall: a free
   account is shown its worst leak in full and a true count of the rest.
   Both tiers now read the whole history.

   Two kinds of leak arrive here. Postflop patterns are priced in big blinds
   by the solver. Preflop patterns come from the range files and are graded
   on frequency, so they have NO big-blind figure, and printing "0.0bb" for
   them would read as "this one is harmless" when it means "not measured in
   money". They are rendered by how often they happen instead.
   ========================================================================= */
(function () {
  const $id = (x) => document.getElementById(x);

  function bb(n) {
    const v = Math.round(Math.abs(n) * 10) / 10;
    return v.toFixed(1);
  }

  function row(l, worst) {
    /* an unpriced (preflop) leak has no bb figure to make a bar out of, so
       it is sized by how often it repeats instead */
    const share = l.priced === false
      ? Math.max(4, Math.min(100, l.count * 12))
      : (worst > 0 ? Math.max(4, Math.round(100 * l.lost_bb / worst)) : 0);
    const where = [];
    if (l.mostly_oop) where.push("mostly out of position");
    if (l.mostly_multiway) where.push("mostly multiway");
    const ctx = where.length ? ` <span class="leak-ctx">${where.join(", ")}</span>` : "";
    const eg = l.example && l.example.combo
      ? `<div class="leak-eg">Worst instance: ${l.example.combo.replace(/(..)/g, "$1 ").trim()}
         &middot; ${bb(l.example.lost_bb)}bb</div>` : "";
    const nums = l.priced === false
      ? `<div class="leak-num"><b>${l.count}&times;</b> &middot;
          graded on how often the solution disagrees, not in big blinds</div>`
      : `<div class="leak-num"><b>${l.count}&times;</b> &middot;
          <b>${bb(l.lost_bb)}bb</b> lost &middot; ${bb(l.avg_bb)}bb each</div>`;
    return `<div class="leak${l.priced === false ? " leak-unpriced" : ""}">
      <div class="leak-bar"><i style="width:${share}%"></i></div>
      <div class="leak-main">
        <div class="leak-head">${l.headline}${ctx}</div>
        ${nums}
        ${l.priced === false ? "" : eg}
      </div></div>`;
  }

  async function render() {
    const host = $id("leaks-body");
    if (!host) return;
    host.innerHTML = `<p class="note">Reading your hands…</p>`;
    let d;
    try {
      d = await (await fetch("/api/leaks")).json();
    } catch (e) {
      host.innerHTML = `<p class="note">Could not load your leaks just now.</p>`;
      return;
    }
    if (!d || typeof d !== "object") {
      host.innerHTML = `<p class="note">Could not load your leaks just now.</p>`;
      return;
    }
    const leaks = d.leaks || [];
    if (!leaks.length) {
      /* Two very different reasons for an empty panel, and conflating them
         would either flatter a new player or insult a good one. */
      const enough = (d.mistakes || 0) >= d.min_occurrences;
      host.innerHTML = enough
        ? `<p class="note">No pattern yet: across all ${d.graded} of your graded
           decisions the mistakes are spread across different spots rather than
           repeating. That is the good version of this panel.</p>`
        : `<p class="note">Not enough graded hands yet. A pattern needs to
           repeat ${d.min_occurrences || 3} times before it is worth calling a
           leak, so play a few more and come back.</p>`;
    } else {
      const worst = leaks[0].lost_bb;
      const named = Math.round((d.named_share || 0) * 100);
      /* the bb total is true of the decisions that HAVE a bb figure, which
         is not the same as every graded decision: quoting the wrong
         denominator understated the cost of a mistake by about half */
      const priced = (typeof d.priced === "number") ? d.priced : d.mistakes;
      host.innerHTML =
        leaks.map((l) => row(l, worst)).join("")
        + `<p class="note leak-foot">Across ${d.graded} graded decisions you
           made <b>${d.mistakes}</b> mistakes. The <b>${priced}</b> of them the
           solver prices cost you <b>${bb(d.total_lost_bb)}bb</b>, and
           <b>${named}%</b> of that sits in the patterns above.</p>`;
    }
    /* What a free account is actually missing, said in its own numbers.
       The locked leaks are never sent to this page, so there is nothing
       here to un-hide. */
    if (d.tier !== "premium") {
      const more = d.locked_count || 0;
      const lockedBb = d.locked_bb || 0;
      /* some hidden patterns are preflop and carry no big-blind figure, so
         the locked total is a floor and has to be said as one */
      const someUnpriced = (d.locked_unpriced || 0) > 0;
      const cost = lockedBb > 0
        ? `costing ${someUnpriced ? "at least " : "another "}<b>${bb(lockedBb)}bb</b>`
        : "graded on how often the solution disagrees";
      const line = more
        ? `You have <b>${more} more</b> recurring ${more === 1 ? "leak" : "leaks"},
           ${cost}. Premium names ${more === 1 ? "it" : "them"}
           and tracks whether the list is shrinking.`
        : `Premium names every recurring pattern it finds, not just the
           worst one, so you can watch the list shrink rather than guess.`;
      host.innerHTML += `<p class="note leak-window">${line}</p>`;
    }
  }

  /* refresh whenever Stats is opened, so the panel is never stale */
  const btn = $id("stats-btn");
  if (btn) btn.addEventListener("click", () => setTimeout(render, 60));
  window.renderLeaks = render;
})();
