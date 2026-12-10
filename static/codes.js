/* ============================================================================
   Access codes.

   Two surfaces, one mechanism:
     - the holder redeems a code in the upgrade sheet and gets the same
       unlimited access the owner can grant by email
     - the owner mints, lists and switches off codes in Settings

   The redeem endpoint never returns an error status for a bad code, because a
   typo is not an exception. It returns {ok:false, reason} and the reason is
   shown to the holder verbatim.
   ========================================================================= */
(function () {
  const $id = (x) => document.getElementById(x);

  /* ---------------- holder: redeem ---------------- */
  /* The upgrade sheet has one code box (#up-promo), which takes a Stripe
     discount or an access code: app.js applyPromo() asks Stripe first and
     hands anything Stripe does not know to osRedeemCode(). There used to be
     a second box for access codes at the foot of the sheet, and holders
     typed their code into the first box they saw and were told it was
     invalid (2026-09-15: TRYREDDIT, 0 redemptions). `say(text, kind)` is
     the caller's message line. */
  async function redeem(raw, say) {
    raw = (raw || "").trim();
    if (!raw) { say("Enter the code you were given.", "bad"); return null; }
    say("Checking…", "");
    let d;
    try {
      const r = await fetch("/api/billing/redeem", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: raw }),
      });
      d = await r.json();
    } catch (e) {
      say("Could not reach the server. Try again in a moment.", "bad");
      return null;
    }
    if (!d || !d.ok) {
      // `detail` is a refusal from the route itself, like the rate limit
      say((d && (d.reason || (typeof d.detail === "string" && d.detail)))
        || "That did not work.", "bad");
      if (d && d.signin && typeof openSignin === "function") {
        /* signing in reloads the page, which used to drop the code on the
           floor: the holder came back to no sheet and an empty box.
           resumeIntent() in app.js reopens the sheet and redeems it. */
        try { localStorage.osWant = "code:" + raw; } catch (e) {}
        openSignin();
      }
      return d;
    }
    say("Unlocked. You have full access on every device you sign in to.", "ok");
    const inp = $id("up-promo");
    if (inp) inp.value = "";
    /* billingMe() caches, so without the force the Premium pill and the
       account panel keep showing the pre-redemption plan until a reload */
    try {
      if (typeof billingMe === "function") await billingMe(true);
      if (typeof renderPremiumPill === "function") await renderPremiumPill();
      if (typeof renderAccountSection === "function") await renderAccountSection();
      if (typeof refreshQuota === "function") refreshQuota();
    } catch (e) { /* cosmetic only */ }
    setTimeout(() => {
      const m = $id("upgrade-modal");
      if (m) m.classList.add("hidden");
    }, 1400);
    return d;
  }

  window.osRedeemCode = (code, say) => redeem(code, say || (() => {}));

  /* ---------------- owner: mint and manage ---------------- */
  /* The owner markup is not in the page at load: app.js fetches it from the
     owner-gated /api/admin/console and then calls osBindOwnerCodes(). So
     every lookup happens at call time, never at load. */
  function say(t) { const status = $id("code-status"); if (status) status.textContent = t || ""; }

  function when(ts) {
    if (!ts) return "never";
    const d = new Date(ts * 1000);
    return d.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "2-digit" });
  }

  async function makeCodes(custom) {
    const body = {
      custom: custom || "",
      count: +($id("code-count").value || 1),
      max_uses: +($id("code-uses").value || 0),
      days: +($id("code-days").value || 0),
      note: $id("code-note").value || "",
    };
    say("Generating…");
    try {
      const r = await fetch("/api/admin/codes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const d = await r.json();
      if (!r.ok) { say(d.detail || "did not work"); return; }
      if (custom) $id("code-custom").value = "";
      const box = $id("code-fresh");
      box.style.display = "";
      $id("code-fresh-n").textContent =
        d.codes.length + (d.codes.length === 1 ? " code" : " codes")
        + (body.max_uses === 0 ? ", unlimited uses each"
           : ", " + body.max_uses + (body.max_uses === 1 ? " use each" : " uses each"))
        + (body.days ? ", expiring in " + body.days + " days" : "");
      $id("code-fresh-list").value = d.codes.join("\n");
      say("");
      loadCodes();
    } catch (e) { say("could not reach the server"); }
  }

  async function toggleCode(code, on) {
    try {
      await fetch("/api/admin/codes/toggle", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: code, on: on }),
      });
      loadCodes();
    } catch (e) { say("could not reach the server"); }
  }

  async function loadCodes() {
    const host = $id("code-table");
    if (!host) return;
    try {
      const r = await fetch("/api/admin/codes");
      const d = await r.json();
      if (!r.ok) { host.innerHTML = ""; say(d.detail || "did not work"); return; }
      if (!d.codes.length) { host.innerHTML = "<p class='note'>No codes yet.</p>"; return; }
      const live = d.codes.filter((c) => c.usable).length;
      say(d.codes.length + " codes, " + live + " still usable");
      host.innerHTML =
        "<table class='codes'><thead><tr><th>Code</th><th>Used</th>"
        + "<th>Expires</th><th>For</th><th></th></tr></thead><tbody>"
        + d.codes.map((c) => {
          const used = c.max_uses ? (c.uses + " / " + c.max_uses) : (c.uses + " / ∞");
          const state = !c.active ? "off" : c.expired ? "expired"
            : c.spent ? "spent" : "live";
          const who = c.redeemed_by.length
            ? " <span class='codewho' title='" + c.redeemed_by.join(", ") + "'>"
              + c.redeemed_by.length + " redeemed</span>" : "";
          return "<tr class='c-" + state + "'>"
            + "<td><code>" + c.code + "</code></td>"
            + "<td>" + used + who + "</td>"
            + "<td>" + when(c.expires) + "</td>"
            + "<td>" + (c.note || "") + "</td>"
            + "<td><button class='minibtn codetog' data-code='" + c.code
            + "' data-on='" + (c.active ? "0" : "1") + "'>"
            + (c.active ? "switch off" : "switch on") + "</button></td></tr>";
        }).join("")
        + "</tbody></table>";
      host.querySelectorAll(".codetog").forEach((b) => {
        b.onclick = () => toggleCode(b.dataset.code, b.dataset.on === "1");
      });
    } catch (e) { say("could not reach the server"); }
  }

  /* The funnel, in the one place the owner already looks. Numbers that only
     exist behind an admin token and a curl command do not get looked at,
     and the whole reason for collecting them is to stop guessing which
     changes to the sheet and the price actually did anything. */
  async function loadFunnel() {
    const host = $id("funnel-table");
    if (!host) return;
    host.innerHTML = "<p class='note'>loading…</p>";
    try {
      const r = await fetch("/api/admin/funnel");
      const d = await r.json();
      if (!r.ok) { host.innerHTML = "<p class='note'>" + (d.detail || "did not work") + "</p>"; return; }
      const src = d.by_source || [];
      const st = d.steps || {};
      const num = (k) => Math.round(st[k] || 0);
      const walls = num("wall.signin") + num("wall.upgrade");
      const paid = num("billing.paid.sub") + num("billing.paid.course");
      /* What opened the upgrade sheet, biggest first. Until 2026-09-10 the
         sheet was invisible here, so "nobody pays" could not be told apart
         from "nobody sees the offer". Keys are upgrade.open.<source>. */
      const OPENED_BY = {
        pill: "the header Premium button",
        limit: "the daily hand limit",
        limit_button: "See Premium on the limit screen",
        settings: "Settings, Go premium",
        course_wall: "the course wall",
        course_meter: "the course meter",
        course_oneoff: "the course wall, course only",
        code: "I have an access code",
        resume: "reopened after signing in",
        other: "somewhere else",
      };
      const openedRows = Object.keys(st)
        .filter((k) => k.indexOf("upgrade.open.") === 0)
        .map((k) => [k.slice("upgrade.open.".length), num(k)])
        .filter((p) => p[1] > 0)
        .sort((a, b) => b[1] - a[1])
        .map((p) => ["  from " + (OPENED_BY[p[0]] || p[0]), p[1]]);
      const steps = [
        ["hit a wall", walls],
        ["opened the upgrade sheet", num("upgrade.open")],
      ].concat(openedRows, [
        ["signed in", num("signin.success")],
        ["started checkout", num("billing.checkout_started")],
        ["  of those, the course", num("billing.checkout.course")],
        ["paid", paid],
        ["  subscriptions", num("billing.paid.sub")],
        ["  course, one off", num("billing.paid.course")],
      ]);
      var rows = src.length
        ? src.map(function (x) {
            return "<tr><td>" + x.src + "</td><td>" + x.devices + "</td><td>"
              + x.accounts + "</td><td><b>" + x.paid + "</b></td></tr>";
          }).join("")
        : "<tr><td colspan='4' class='note'>nothing recorded yet; "
          + "first touch only started being kept today</td></tr>";
      host.innerHTML =
        "<table class='codes'><thead><tr><th>Came from</th><th>Devices</th>"
        + "<th>Accounts</th><th>Paid</th></tr></thead><tbody>" + rows
        + "</tbody></table>"
        + "<table class='codes' style='margin-top:10px'><thead><tr>"
        + "<th>Step</th><th>Count, all time</th></tr></thead><tbody>"
        + steps.map(function (p) {
            return "<tr><td>" + p[0] + "</td><td>" + p[1] + "</td></tr>";
          }).join("")
        + "</tbody></table>";
    } catch (e) { host.innerHTML = "<p class='note'>could not reach the server</p>"; }
  }
  window.osBindOwnerCodes = function () {
    if ($id("funnel-refresh")) $id("funnel-refresh").onclick = loadFunnel;
    if ($id("code-make")) $id("code-make").onclick = () => makeCodes("");
    if ($id("code-make-custom")) $id("code-make-custom").onclick = () => {
      const v = ($id("code-custom").value || "").trim();
      if (!v) { say("type the code you want first"); return; }
      makeCodes(v);
    };
    if ($id("code-refresh")) $id("code-refresh").onclick = loadCodes;
    if ($id("code-copy")) $id("code-copy").onclick = async () => {
      const t = $id("code-fresh-list");
      try {
        await navigator.clipboard.writeText(t.value);
        $id("code-copy").textContent = "copied";
        setTimeout(() => { $id("code-copy").textContent = "copy all"; }, 1400);
      } catch (e) { t.select(); }
    };
  };
  window.osBindOwnerCodes();

  /* fill the table the first time the owner opens Settings */
  const settingsBtn = $id("settings-btn");
  if (settingsBtn) settingsBtn.addEventListener("click", () => {
    if ($id("settings-admin") && $id("settings-admin").style.display !== "none") {
      loadCodes();
    }
  });
})();
