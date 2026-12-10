/* Monetisation for the static sites. EDIT ONLY THE CONFIG BLOCK.

   - adsenseClient: your AdSense publisher id ("ca-pub-1234..."). Empty = no
     ads load at all. Once set, Auto ads fill the page and the marked slots.
   - partners: the "recommended" cards shown under every lesson, on the
     tools and on the homepage. Replace each url with your affiliate link
     (sign up at the partner's affiliate page). Links are marked
     rel="sponsored nofollow" as Google requires for paid links. */
(function () {
  "use strict";
  var SITE = location.hostname.indexOf("omaha") >= 0 ? "omaha" : "holdem";
  var CONFIG = {
    adsenseClient: "",
    partners: {
      holdem: [
        { name: "GTO Wizard", blurb: "Study any hold'em spot against solver strategies, then drill it until it sticks.", cta: "Try GTO Wizard free", url: "https://gtowizard.com/" },
        { name: "Upswing Poker", blurb: "Structured video courses and preflop charts from winning pros.", cta: "See Upswing courses", url: "https://upswingpoker.com/" }
      ],
      omaha: [
        { name: "GTO Wizard (PLO)", blurb: "Solved Pot Limit Omaha strategies for cash games, with a trainer to drill them.", cta: "Try GTO Wizard free", url: "https://gtowizard.com/" },
        { name: "Upswing PLO Lab", blurb: "A complete PLO training programme with solver-backed preflop charts.", cta: "See the PLO Lab", url: "https://upswingpoker.com/" }
      ]
    }
  };

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }

  var css = ".mz-box{max-width:760px;margin:32px auto;padding:20px 22px;border:1px solid #e2dcd0;border-radius:14px;background:#fffdf9;font:15px/1.5 Inter,system-ui,sans-serif;color:#15191c}" +
    ".mz-box h3{margin:0 0 4px;font:600 18px/1.3 Fraunces,Georgia,serif}.mz-box .mz-sub{margin:0 0 14px;color:#6b7680;font-size:13px}" +
    ".mz-grid{display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(220px,1fr))}" +
    ".mz-card{display:block;padding:14px 16px;border:1px solid #e2dcd0;border-radius:10px;text-decoration:none;color:inherit;background:#fff}" +
    ".mz-card:hover{border-color:#0e5c41;box-shadow:0 2px 10px rgba(14,92,65,.12)}.mz-card b{display:block;margin-bottom:4px}" +
    ".mz-card span{display:block;color:#6b7680;font-size:13.5px}.mz-card em{display:inline-block;margin-top:10px;font-style:normal;font-weight:600;color:#0e5c41}" +
    ".mz-ad{max-width:760px;margin:24px auto;min-height:0}" +
    "html.dark .mz-box,[data-theme=dark] .mz-box{background:#1b2024;border-color:#2c343a;color:#e8e4da}" +
    "html.dark .mz-card,[data-theme=dark] .mz-card{background:#151a1d;border-color:#2c343a}";

  function partnersHTML() {
    var ps = CONFIG.partners[SITE] || [];
    if (!ps.length) return "";
    return '<aside class="mz-box" aria-label="Recommended training tools"><h3>Take it further</h3>' +
      '<p class="mz-sub">Tools we recommend for practising what this course teaches. Some links are affiliate links.</p><div class="mz-grid">' +
      ps.map(function (p) {
        return '<a class="mz-card" href="' + esc(p.url) + '" target="_blank" rel="sponsored nofollow noopener"><b>' + esc(p.name) +
          "</b><span>" + esc(p.blurb) + "</span><em>" + esc(p.cta) + " &rarr;</em></a>";
      }).join("") + "</div></aside>";
  }

  function adSlot() {
    if (!CONFIG.adsenseClient) return null;
    var d = document.createElement("div");
    d.className = "mz-ad";
    d.innerHTML = '<ins class="adsbygoogle" style="display:block" data-ad-client="' + esc(CONFIG.adsenseClient) +
      '" data-ad-format="auto" data-full-width-responsive="true"></ins>';
    return d;
  }

  function place() {
    var st = document.createElement("style"); st.textContent = css; document.head.appendChild(st);
    if (CONFIG.adsenseClient) {
      var s = document.createElement("script");
      s.async = true; s.crossOrigin = "anonymous";
      s.src = "https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=" + encodeURIComponent(CONFIG.adsenseClient);
      document.head.appendChild(s);
    }
    // the homepage has its own marked spots
    var spots = document.querySelectorAll("[data-mz]");
    if (spots.length) {
      spots.forEach(function (el) {
        if (el.getAttribute("data-mz") === "partners") el.innerHTML = partnersHTML();
        if (el.getAttribute("data-mz") === "ad") { var a = adSlot(); if (a) el.appendChild(a); }
      });
    } else {
      var anchor = document.querySelector("main") || document.body;
      var wrap = document.createElement("div");
      wrap.innerHTML = partnersHTML();
      var a = adSlot();
      if (a) wrap.appendChild(a);
      anchor.parentNode.insertBefore(wrap, anchor.nextSibling);
    }
    document.querySelectorAll("ins.adsbygoogle").forEach(function () {
      try { (window.adsbygoogle = window.adsbygoogle || []).push({}); } catch (e) {}
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", place); else place();
})();
