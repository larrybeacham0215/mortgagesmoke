// MortgageSmoke offer split test. The version is assigned by the server at opt-in
// and kept in this browser. Visitors without a version see version A.
(function () {
  "use strict";
  var KEY = "ms_ab_version";
  var KIT = "ms_kit_buyer";
  var AGE = 180 * 24 * 60 * 60;

  function lsGet(k) { try { return localStorage.getItem(k) || ""; } catch (e) { return ""; } }
  function lsSet(k, v) { try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); } catch (e) {} }
  function ckGet(k) {
    try { var m = document.cookie.match(new RegExp("(?:^|; )" + k + "=([^;]*)")); return m ? decodeURIComponent(m[1]) : ""; } catch (e) { return ""; }
  }
  function ckSet(k, v) {
    try { document.cookie = k + "=" + encodeURIComponent(v) + "; max-age=" + (v ? AGE : 0) + "; path=/; SameSite=Lax" + (location.protocol === "https:" ? "; Secure" : ""); } catch (e) {}
  }
  function norm(v) { v = String(v || "").toUpperCase(); return v === "A" || v === "B" ? v : ""; }
  function get() { return norm(lsGet(KEY) || ckGet(KEY)); }
  function set(v) { v = norm(v); lsSet(KEY, v); ckSet(KEY, v); return v; }
  function kitBuyer() { return (lsGet(KIT) || ckGet(KIT)) === "1"; }
  function markKit(on) { var v = on ? "1" : ""; lsSet(KIT, v); ckSet(KIT, v); }

  var q;
  try { q = new URLSearchParams(location.search); } catch (e) { q = null; }
  if (q) {
    var fromUrl = norm(q.get("ab"));
    if (fromUrl) set(fromUrl);
    if (q.get("kit") === "1") markKit(true);
  }
  var v = get();
  if (v) set(v);

  window.msAb = {
    get: get,
    set: set,
    markKit: markKit,
    landing: function (ver) { return norm(ver) === "B" ? "/get-certified/" : "/thank-you/"; }
  };

  var path = location.pathname.replace(/index\.html$/, "");
  if (path.charAt(path.length - 1) !== "/") path += "/";
  var target = "";
  if (v === "B") {
    if (path === "/thank-you/" || path === "/next-steps/" || path === "/career-roadmap/") target = "/get-certified/";
    else if (path === "/certification/" && !kitBuyer() && !(q && q.get("session_id"))) target = "/get-certified/";
  } else if (path === "/get-certified/" || path === "/insider-kit/") {
    target = "/thank-you/";
  }
  if (target) {
    window.msAbRedirecting = true;
    document.documentElement.style.visibility = "hidden";
    location.replace(target + location.search);
  }
})();
