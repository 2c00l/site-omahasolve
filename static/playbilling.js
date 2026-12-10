/* Google Play purchases inside the Android wrapper.
 *
 * Google requires Play Billing for digital goods bought in the app, so the
 * Stripe flow is hidden there and this takes over. The native side (see
 * BillingPlugin.java) opens Google's checkout and hands back a purchase
 * token; the token means nothing until the SERVER asks Google what it is
 * worth. Nothing in this file grants access.
 *
 * It degrades to silence: on the website, or in an old build of the app
 * without the plugin, `ready()` is false and the upgrade sheet keeps saying
 * Premium cannot be bought here, which is exactly what it should say.
 */
(function () {
  "use strict";

  function plugin() {
    try {
      var cap = window.Capacitor;
      return (cap && cap.Plugins && cap.Plugins.Billing) || null;
    } catch (e) {
      return null;
    }
  }

  function ready() {
    return !!plugin();
  }

  function device() {
    try { return localStorage.osDevice || "local"; } catch (e) { return "local"; }
  }

  function signedIn() {
    return device().indexOf("acct-") === 0;
  }

  /* The base plans as Play prices them for THIS user's country. Play bills
     in local currency, so never quote the website's number here. */
  async function plans() {
    var p = plugin();
    if (!p) return [];
    try {
      var out = await p.getProducts();
      return (out && out.plans) || [];
    } catch (e) {
      return [];
    }
  }

  /* Hand the token to the server and let Google settle it. Returns
     {ok, reason}. */
  async function redeemToken(token, productId) {
    var r = await fetch("/api/billing/play/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-Device": device() },
      body: JSON.stringify({ purchaseToken: token, productId: productId || "premium" })
    });
    try { return await r.json(); } catch (e) { return { ok: false, reason: "server error" }; }
  }

  async function buy(basePlanId) {
    var p = plugin();
    if (!p) return { ok: false, reason: "not available in this app" };
    if (!signedIn()) return { ok: false, reason: "sign-in-required" };
    var res;
    try {
      res = await p.purchase({ basePlanId: basePlanId || "monthly" });
    } catch (e) {
      return { ok: false, reason: (e && e.message) || "checkout failed" };
    }
    if (res && res.cancelled) return { ok: false, cancelled: true };
    if (!res || !res.purchaseToken) return { ok: false, reason: "no purchase token" };
    return redeemToken(res.purchaseToken, res.productId);
  }

  /* Whatever this Google account already owns. Called on launch so a
     renewal, a reinstall or a new device restores access without anybody
     having to find a button, and so a renewed subscription refreshes the
     expiry we stored. */
  async function restore(quiet) {
    var p = plugin();
    if (!p || !signedIn()) return { ok: false, reason: "nothing to restore" };
    var out;
    try {
      out = await p.restore();
    } catch (e) {
      return { ok: false, reason: "restore failed" };
    }
    var list = (out && out.purchases) || [];
    for (var i = 0; i < list.length; i++) {
      var r = await redeemToken(list[i].purchaseToken, list[i].productId);
      if (r && r.ok) {
        if (!quiet && typeof toast === "function") {
          toast("Your Play subscription is active on this account.");
        }
        return r;
      }
    }
    return { ok: false, reason: "no active purchase" };
  }

  window.osPlay = {
    ready: ready,
    signedIn: signedIn,
    plans: plans,
    buy: buy,
    restore: restore
  };

  /* Re-check on launch, quietly. Late enough that the account alias is
     settled, and harmless when there is nothing to find. */
  if (ready()) {
    setTimeout(function () { restore(true); }, 3000);
  }
})();
