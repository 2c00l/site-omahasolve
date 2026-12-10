/* The course meter.

   A fixed number of lessons are free, in whatever order the reader wants
   them, and after that the lesson body is replaced with the wall. The count
   lives server-side against the device, so clearing this tab's storage does
   not reset it.

   The wall itself is necessarily client-side: the lesson text is in the page
   so that Googlebot can index it. That is exactly how a metered paywall is
   meant to work rather than a hole in this one, and the page declares it in
   its structured data so it cannot be read as cloaking.

   Two rules this file does not break:

     - It FAILS OPEN. Any error, any timeout, any surprise, and the reader
       gets the lesson. A meter that wrongly walls a paying subscriber costs
       far more than one that leaks a lesson.
     - It never hides the title or the breadcrumb. Somebody who hits the wall
       should still see what the page was, and so should a reader arriving
       cold from a search result.
*/
(function () {
  "use strict";

  var TIMEOUT_MS = 2500;

  /* The course's size, written onto <html> by the server from the course
     data, so the wall never quotes a count the course has outgrown. */
  function lessonsTotal() {
    var n = "";
    try { n = document.documentElement.getAttribute("data-course-lessons") || ""; } catch (e) {}
    return /^[0-9]+$/.test(n) ? n : "";
  }
  var coursePrice = "";
  var HINT_AT = 3;      /* start counting down out loud at this many left */

  function deviceId() {
    /* the same localStorage key the trainer uses, so signing in over there
       carries straight over here and a subscriber is never metered */
    try {
      var d = localStorage.osDevice;
      if (!d) {
        d = (window.crypto && crypto.randomUUID)
          ? crypto.randomUUID()
          : "d" + Math.random().toString(36).slice(2) + Date.now().toString(36);
        localStorage.osDevice = d;
      }
      return d;
    } catch (e) {
      return "local";
    }
  }

  /* First touch, once ever per browser. Most search traffic lands on a
     lesson, not the trainer, so recording this only in app.js would credit
     the whole course to "direct". Same localStorage flag, so whichever
     page they arrive on, it is written exactly once. */
  function firstTouch() {
    try {
      if (localStorage.osSrc) return;
      localStorage.osSrc = "1";
      var utm = new URLSearchParams(location.search).get("utm_source") || "";
      fetch("/api/source", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Device": deviceId() },
        body: JSON.stringify({ ref: document.referrer || "", utm: utm.slice(0, 32) })
      })["catch"](function () {});
    } catch (e) { /* private mode */ }
  }
  firstTouch();

  function slugFromPath() {
    var m = location.pathname.match(/^\/course\/([a-z0-9-]+)/);
    return m ? m[1] : "";
  }

  /* Inside the Play wrapper there are no purchase controls at all, so a
     wall that quotes a price and offers a "See Premium" button walks the
     reader into a sheet that tells them they cannot buy. Quoting an
     external price inside the app is also the thing Google's payments
     policy is most pointed about. Same detection as app.js. */
  function inAndroidApp() {
    try {
      return /OmahaSolveApp/.test(navigator.userAgent) ||
        /; wv\)/.test(navigator.userAgent) ||
        typeof window.Capacitor !== "undefined";
    } catch (e) {
      return false;
    }
  }

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"]/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[ch];
    });
  }

  function style() {
    if (document.getElementById("os-gate-css")) return;
    var s = document.createElement("style");
    s.id = "os-gate-css";
    s.textContent = [
      '#app[data-gate="pending"] > *:not(.crumb):not(h1){visibility:hidden}',
      '.os-meter{display:flex;gap:10px;align-items:baseline;flex-wrap:wrap;',
      ' margin:0 0 18px;padding:10px 14px;border:1px solid var(--line);',
      ' border-radius:10px;background:var(--brass-wash);color:var(--ink-2);',
      ' font-size:.92rem}',
      '.os-meter b{color:var(--ink)}',
      '.os-meter a{color:var(--felt);font-weight:600}',
      '.os-wall{margin:28px 0;padding:26px 24px;border:1px solid var(--line);',
      ' border-radius:14px;background:var(--surface);box-shadow:var(--shadow-1)}',
      '.os-wall h2{margin:0 0 10px;font-size:1.35rem;color:var(--ink)}',
      '.os-wall p{margin:0 0 14px;color:var(--ink-2);line-height:1.6}',
      '.os-wall ul{margin:0 0 18px;padding-left:20px;color:var(--ink-2);',
      ' line-height:1.7}',
      '.os-wall .os-acts{display:flex;gap:12px;flex-wrap:wrap;align-items:center}',
      /* 39px is under the 44px minimum tap target, and this is the
         one button on the page that has to be easy to hit */
      '.os-wall .os-acts .cta{min-height:44px;display:inline-flex;',
      ' align-items:center;justify-content:center}',
      '.os-wall .os-foot{margin:16px 0 0;font-size:.86rem;color:var(--muted)}',
      '.os-wall .os-foot a{color:var(--felt)}',
      '.os-toc{margin:26px 0 40px}',
      '.os-toc h3{margin:0 0 12px;font-size:1.05rem;color:var(--ink)}',
      '.os-toc ol{margin:0;padding:0;list-style:none;display:grid;gap:1px;',
      ' background:var(--line);border:1px solid var(--line);border-radius:12px;',
      ' overflow:hidden}',
      '.os-toc li{background:var(--surface);padding:11px 14px;display:flex;',
      ' gap:14px;align-items:baseline;flex-wrap:wrap}',
      '.os-toc li a{color:var(--felt);text-decoration:none;flex:0 0 auto}',
      '.os-toc li a:hover{text-decoration:underline}',
      '.os-toc li span{color:var(--muted);font-size:.9rem}',
      '@media (max-width:620px){.os-toc li{display:block}',
      ' .os-toc li span{display:block;margin-top:3px}}'
    ].join("");
    document.head.appendChild(s);
  }

  function meterBar(app, left) {
    /* `left` is what remains AFTER this page. Saying "this is your last"
       at left === 1 is off by one: they still have one more. Getting that
       wrong in front of an audience that counts for a living is a cheap
       way to lose them. */
    var app_ = inAndroidApp();
    var msg;
    if (left === 0) {
      msg = '<b>That was the last of your opening lessons.</b> The next one ' +
        'asks you to buy. Anything you have already read stays open.';
    } else if (left === 1) {
      msg = '<b>One opening lesson left</b> after this one. Keep reading the ' +
        'whole course, and keep your full mistake history' +
        ((app_ || !price) ? '.' : ', for ' + esc(price) + ' a month.');
    } else {
      msg = '<b>' + left + ' more opening lessons</b> after this one. Read them ' +
        'in any order you like; nothing here is locked by module.';
    }
    var d = document.createElement("div");
    d.className = "os-meter";
    d.innerHTML = '<span>' + msg + '</span>' +
      (app_ ? '' : '<a href="/?upgrade=course&amp;from=meter' +
        (left === 1 && price ? '&amp;plan=monthly' : '') + '">See Premium</a>');
    var h1 = app.querySelector("h1");
    if (h1 && h1.nextSibling) app.insertBefore(d, h1.nextSibling);
    else app.appendChild(d);
  }

  var price = "";   /* whatever the server says it costs today */

  function wall(app, data) {
    /* keep the crumb and the title, drop the body */
    var keep = [];
    Array.prototype.forEach.call(app.children, function (n) {
      if (n.classList.contains("crumb") || n.tagName === "H1") keep.push(n);
    });
    app.innerHTML = "";
    keep.forEach(function (n) { app.appendChild(n); });

    var n = esc(data.limit);
    var w = document.createElement("section");
    w.className = "os-wall";
    w.innerHTML =
      '<h2>You have read your ' + n + ' opening lessons</h2>' +
      '<p>The rest of the course carries on from here. ' +
      (lessonsTotal() ? 'There are ' + lessonsTotal() + ' lessons in total, and the later ones'
                      : 'The later lessons') +
      ' are the ones that actually change how you ' +
      'play: preflop ranges by position, blind battles, multi-street plans, ' +
      'five- and six-card Omaha, and the graduation exam.</p>' +
      '<ul>' +
      '<li>Every lesson, unlocked, on any device you sign in on.</li>' +
      '<li>Your full mistake history rather than the last seven days, which ' +
      'is the only way to see whether a leak is actually closing.</li>' +
      '<li>Unlimited hands against the bot, in all three modes.</li>' +
      '</ul>' +
      (inAndroidApp()
        /* No price here: in the app the purchase goes through Google Play,
           which bills in the buyer's own currency, so the website's number
           would be the wrong one. The sheet quotes Play's own formatted
           price, and says plainly that it cannot be bought if this build
           has no billing plugin. */
        ? '<div class="os-acts">' +
          '<a class="cta" href="/?upgrade=course&amp;from=wall">See Premium</a>' +
          '<a href="/?code=1">I have an access code</a>' +
          '</div>' +
          '<p class="os-foot">Already subscribed? ' +
          '<a href="/?signin=1">Sign in</a> and this page unlocks straight ' +
          'away. The lessons you have already read stay open.</p>'
        : '<div class="os-acts">' +
          /* the button quotes the monthly price, so the sheet opens on
             the monthly plan */
          '<a class="cta" href="/?upgrade=course&amp;from=wall' +
          (price ? '&amp;plan=monthly' : '') + '">See Premium' +
          (price ? ', ' + esc(price) + ' a month' : '') + '</a>' +
          (coursePrice
            ? '<a class="cta2" href="/?upgrade=courseonly">Just the course, ' +
              esc(coursePrice) + ' once</a>'
            : '') +
          '<a href="/?code=1">I have an access code</a>' +
          '</div>' +
          (coursePrice
            ? '<p class="os-foot">The one-off purchase buys all ' + (lessonsTotal() || 'the') +
              ' lessons and keeps ' +
              'them. It does not include the trainer or the bot table.</p>'
            : '') +
          '<p class="os-foot">Already subscribed? ' +
          '<a href="/?signin=1">Sign in</a> and this page unlocks straight ' +
          'away. The lessons you have already read stay open.</p>');
    app.appendChild(w);
    contents(app, data);
  }

  /* module id -> true when every lesson in it has been opened on this
     device: the server's list of counted views plus this browser's own
     finished-lesson marks. */
  function finishedModules(data) {
    var out = {};
    try {
      if (typeof LESSONS === "undefined" || typeof SLUGS === "undefined") return out;
      var seen = {};
      var read = (data && data.read) || [];
      for (var i = 0; i < read.length; i++) {
        var id = SLUGS[read[i]];
        if (id) seen[id] = true;
      }
      try {
        var local = JSON.parse(localStorage.getItem("osCourse") || "{}");
        for (var k in local) if (local[k] && local[k].done) seen[k] = true;
      } catch (e) {}
      var total = {}, got = {};
      for (var lid in LESSONS) {
        var m = LESSONS[lid] && LESSONS[lid].mod;
        if (!m) continue;
        total[m] = (total[m] || 0) + 1;
        if (seen[lid]) got[m] = (got[m] || 0) + 1;
      }
      for (var mid in total) if (got[mid] && got[mid] >= total[mid]) out[mid] = true;
    } catch (e) {}
    return out;
  }

  function contents(app, data) {
    /* The wall on its own left half a page empty, which on the one screen
       that has to sell anything is a wasted screen. MODULES is already in
       this page for the router, so showing the shape of what is behind the
       wall costs nothing and answers the only question a reader has here:
       what am I actually buying. */
    if (typeof MODULES === "undefined" || !MODULES || !MODULES.length) return;
    /* "the REST of the course": a module whose every lesson this reader has
       already opened is not the rest (audit D, 2026-09-27: the list opened
       with the two modules they had just read). */
    var done = finishedModules(data);
    var live = [];
    for (var i = 0; i < MODULES.length; i++) {
      if (MODULES[i] && MODULES[i].live !== false && !done[MODULES[i].id]) live.push(MODULES[i]);
    }
    if (!live.length) return;
    var rows = live.map(function (m) {
      return '<li><a href="/course#' + esc(m.id) + '"><b>' + esc(m.title) +
        '</b></a><span>' + esc(m.sub || "") + '</span></li>';
    }).join("");
    var s = document.createElement("section");
    s.className = "os-toc";
    s.innerHTML = '<h3>What the rest of the course covers</h3><ol>' + rows +
      '</ol>';
    app.appendChild(s);
  }

  function apply(app, data) {
    app.removeAttribute("data-gate");
    price = (data && data.price) || "";
    coursePrice = (data && data.course_price) || "";
    /* copyguard appends an attribution footer to long copies. Somebody who
       has paid for the course should be able to quote their own material
       without it, which is what that file's own comment says it is trying
       not to break. */
    try {
      if (data && data.tier === "premium") localStorage.osPaid = "1";
      else if (data && data.tier) localStorage.removeItem("osPaid");
    } catch (e) {}
    if (!data || data.allowed === false) { wall(app, data || { limit: "free" }); return; }
    /* zero included: the page where the allowance runs out is the one where
       saying so is worth most, and it was previously the one page that said
       nothing at all */
    if (data.metered && typeof data.remaining === "number" &&
        data.remaining <= HINT_AT && data.remaining >= 0 && !data.repeat) {
      meterBar(app, data.remaining);
    }
  }

  function check() {
    var app = document.getElementById("app");
    var slug = slugFromPath();
    if (!app || !slug) return;
    style();
    app.setAttribute("data-gate", "pending");

    var done = false;
    function finish(data) {
      if (done) return;
      done = true;
      apply(app, data);
    }
    /* fail open on a slow or dead server rather than leaving a reader
       staring at a title and nothing else */
    setTimeout(function () { finish({ allowed: true }); }, TIMEOUT_MS);

    try {
      fetch("/api/course/gate", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-Device": deviceId() },
        body: JSON.stringify({ slug: slug })
      }).then(function (r) {
        return r.ok ? r.json() : { allowed: true };
      }).then(finish).catch(function () { finish({ allowed: true }); });
    } catch (e) {
      finish({ allowed: true });
    }
  }

  window.osGate = { check: check };
})();
