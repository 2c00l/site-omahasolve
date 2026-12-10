/* The OmahaSolve Android app is a Capacitor shell around this site. Its
   @capacitor/status-bar plugin defaults to overlaysWebView: true, which on
   Android 14 and older lays the page out full-screen behind a transparent
   status bar, and the WebView reports every safe-area inset as 0 (the
   shell zeroes them, and WebViews before 140 cannot report them anyway),
   so no CSS on this side can find out how far down to start. The clock
   and signal icons sat on the logo and the header buttons.

   Instead of padding the page, this hands the status bar back to Android:
   overlay off, so the WebView starts below the bar, painted in the page's
   theme-color with icons that contrast with it. The window keeps that for
   the life of the app, so it only matters that the first page runs it,
   but every app-reachable page includes it so the bar follows each page's
   colour. It runs from the site, so installed builds get it without an
   app update. Android 15+ builds are already inset natively by the shell's
   SystemBars plugin; overlay off changes nothing there.

   Also marks <html class="in-os-app"> so the site can drop things that
   make no sense inside the app (the "Get the app" Play Store links).
   Our shell only: the user agent marker the app appends, or a native
   Capacitor bridge. Other apps' in-app browsers are not matched. */
(function () {
  var ua = navigator.userAgent || "";
  function cap() {
    var c = window.Capacitor;
    try { return c && c.isNativePlatform && c.isNativePlatform() ? c : null; } catch (e) { return null; }
  }
  if (!/OmahaSolveApp/.test(ua) && !cap()) return;
  document.documentElement.classList.add("in-os-app");
  if (!/Android/i.test(ua)) return;

  function themeColor() {
    // the course's own light/dark switch (html[data-theme]) beats the
    // phone's setting, as it does in the course's CSS
    var forced = document.documentElement.getAttribute("data-theme");
    var metas = document.querySelectorAll('meta[name="theme-color"]');
    for (var i = 0; i < metas.length; i++) {
      var m = metas[i].getAttribute("media") || "";
      var ok;
      if (!m) ok = true;
      else if (forced === "dark" || forced === "light") ok = m.indexOf(forced) >= 0;
      else { try { ok = window.matchMedia(m).matches; } catch (e) { ok = false; } }
      if (ok) return metas[i].getAttribute("content");
    }
    return "#0b1118";
  }
  function isLight(hex) {
    var h = String(hex || "").replace("#", "");
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    if (!/^[0-9a-f]{6}$/i.test(h)) return false;
    var r = parseInt(h.slice(0, 2), 16), g = parseInt(h.slice(2, 4), 16), b = parseInt(h.slice(4, 6), 16);
    return (0.299 * r + 0.587 * g + 0.114 * b) > 150;
  }

  var tries = 0;
  function apply() {
    var c = cap();
    var sb = c && c.Plugins && c.Plugins.StatusBar;
    if (!sb) {
      // the bridge is normally injected before any page script; if not
      // yet, give it a moment rather than give up
      if (tries++ < 20) setTimeout(apply, 100);
      return;
    }
    var color = themeColor();
    function quiet(p) { try { if (p && p.catch) p.catch(function () {}); } catch (e) {} }
    try {
      quiet(sb.setOverlaysWebView({ overlay: false }));
      // "DARK" = light icons, for a dark bar
      quiet(sb.setStyle({ style: isLight(color) ? "LIGHT" : "DARK" }));
      quiet(sb.setBackgroundColor({ color: color }));
    } catch (e) {}
  }
  apply();
  // course.html follows the phone's light/dark setting unless its own
  // switch sets html[data-theme]; keep the bar with whichever wins
  try {
    var mq = window.matchMedia("(prefers-color-scheme: dark)");
    if (mq.addEventListener) mq.addEventListener("change", apply);
  } catch (e) {}
  try {
    new MutationObserver(apply).observe(document.documentElement,
      { attributes: true, attributeFilter: ["data-theme"] });
  } catch (e) {}
})();
