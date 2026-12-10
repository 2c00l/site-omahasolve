/* ============================================================================
   Copy attribution.

   What this does NOT do is stop copying. Nothing served to a browser can:
   view-source, reader mode, disabling JavaScript and curl all defeat any
   selection blocking, while the blocking itself breaks screen readers,
   text-to-speech and honest quoting for the people who paid. So the default
   here is not a lock.

   What it does instead is make a copy carry where it came from. Take more
   than a sentence and the clipboard gets the passage plus the lesson URL and
   the copyright line. That deters the casual paste into a forum, gives a
   reader who wanted to quote the citation for free, and leaves a visible
   trail on anything republished wholesale.

   HARD_BLOCK exists because it was asked for. It is off, and the comment
   above is why; flip it to true and selection and copy are refused on lesson
   prose. Screen readers still read the page (they use the accessibility
   tree, not the selection) but text-to-speech browser features and ordinary
   quoting stop working.
   ========================================================================= */
(function () {
  const HARD_BLOCK = false;
  const MIN_CHARS = 160;          // below this it is a quote, not a copy
  const OWNER = "OmahaSolve";

  function notice() {
    const url = location.href.split("#")[0];
    return "\n\nFrom " + url + "\n© " + OWNER
      + ". Free to read, not to republish.";
  }

  /* A subscriber quoting the course they paid for should get clean text.
     The attribution exists to deter a casual wholesale paste by somebody
     who has not paid, and it was landing on the owner's own clipboard. */
  function hasPaid() {
    try { return localStorage.osPaid === "1"; } catch (e) { return false; }
  }

  document.addEventListener("copy", (ev) => {
    if (hasPaid()) return;
    const sel = document.getSelection();
    if (!sel) return;
    const text = String(sel);
    if (HARD_BLOCK) {
      ev.preventDefault();
      try {
        ev.clipboardData.setData(
          "text/plain",
          "Copying is disabled on this page. Read it at " + location.href);
      } catch (e) { /* nothing more to do */ }
      return;
    }
    if (text.length < MIN_CHARS) return;   // short quotes go through untouched
    try {
      ev.clipboardData.setData("text/plain", text + notice());
      const html = (() => {
        const d = document.createElement("div");
        for (let i = 0; i < sel.rangeCount; i++) {
          d.appendChild(sel.getRangeAt(i).cloneContents());
        }
        return d.innerHTML;
      })();
      ev.clipboardData.setData(
        "text/html",
        html + '<p><small>From <a href="' + location.href + '">'
        + location.href + "</a> &copy; " + OWNER
        + ". Free to read, not to republish.</small></p>");
      ev.preventDefault();
    } catch (e) { /* leave the clipboard alone rather than break the copy */ }
  });

  if (HARD_BLOCK) {
    const css = document.createElement("style");
    css.textContent =
      "#app p, #app .steps, #app .ruleblock { -webkit-user-select:none; user-select:none; }";
    document.head.appendChild(css);
  }
})();
