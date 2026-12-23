// Mortgage Free Movement: per-ad click and sales attribution.
// Short links like /tampa redirect here as /?ad=cl-tampa&utm_source=craigslist&utm_campaign=tampa.
// The ad tag is saved in this browser for 30 days (localStorage plus a cookie),
// so it survives the homepage jump buttons (which strip the query string),
// reloads, and the move to /checkout.html. A visit is logged once per page load
// only when the ad tag is in the URL. checkout.html and lead-capture.js read
// window.mfmGetAdAttribution() to attach the tag to a sale or a lead.
(function () {
  "use strict";
  var SUPA = (window.MFM_CONFIG && window.MFM_CONFIG.SUPABASE_URL) || "https://myanlehtftniumeemlhr.supabase.co";
  var ANON = (window.MFM_CONFIG && window.MFM_CONFIG.SUPABASE_ANON_KEY) || "";
  var KEY = "mfm_ad_attr";
  var VID_KEY = "mfm_ad_visitor";
  var TTL = 30 * 24 * 60 * 60 * 1000;

  function tag(v) {
    return String(v || "").trim().toLowerCase().replace(/[^a-z0-9_-]/g, "").slice(0, 80);
  }
  function getCookie(name) {
    try {
      var m = document.cookie.match(new RegExp("(?:^|; )" + name + "=([^;]*)"));
      return m ? decodeURIComponent(m[1]) : "";
    } catch (e) { return ""; }
  }
  function setCookie(name, value) {
    try {
      document.cookie = name + "=" + encodeURIComponent(value) + "; max-age=" + Math.floor(TTL / 1000) + "; path=/; SameSite=Lax; Secure";
    } catch (e) { /* ignore */ }
  }
  function lsGet(k) { try { return localStorage.getItem(k) || ""; } catch (e) { return ""; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* private mode */ } }

  function visitorId() {
    var v = lsGet(VID_KEY) || getCookie(VID_KEY);
    if (!/^[a-zA-Z0-9_-]{8,100}$/.test(v)) {
      v = (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : "v-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 12);
    }
    lsSet(VID_KEY, v);
    setCookie(VID_KEY, v);
    return v;
  }

  function readSaved() {
    var raw = lsGet(KEY) || getCookie(KEY);
    if (!raw) return null;
    try {
      var o = JSON.parse(raw);
      if (!o || !o.ad || !o.ts || Date.now() - o.ts > TTL) return null;
      return o;
    } catch (e) { return null; }
  }
  function save(o) {
    var raw = JSON.stringify(o);
    lsSet(KEY, raw);
    setCookie(KEY, raw);
  }

  // Work out the ad tag from the current URL, if any.
  function fromUrl() {
    var p;
    try { p = new URLSearchParams(location.search); } catch (e) { return null; }
    var ad = tag(p.get("ad"));
    var c = tag(p.get("c"));
    var src = tag(p.get("utm_source"));
    var camp = tag(p.get("utm_campaign"));
    if (!ad && c) ad = /^cl-/.test(c) ? c : "cl-" + c;
    if (!ad && camp) ad = (src === "craigslist" && !/^cl-/.test(camp)) ? "cl-" + camp : camp;
    if (!ad) return null;
    if (!src && /^cl-/.test(ad)) src = "craigslist";
    if (!camp) camp = ad.replace(/^cl-/, "");
    return { ad: ad, utm_source: src, utm_campaign: camp, ts: Date.now() };
  }

  var landed = fromUrl();
  if (landed) save(landed);
  var vid = visitorId();

  window.mfmGetAdAttribution = function () {
    var o = readSaved();
    if (!o) return null;
    return { ad: o.ad, utm_source: o.utm_source || "", utm_campaign: o.utm_campaign || "", visitor_id: vid };
  };

  if (!landed) return;
  if (navigator.webdriver) return;
  if (/bot|crawl|spider|slurp|preview|facebookexternalhit|headless/i.test(navigator.userAgent || "")) return;
  var payload = JSON.stringify({
    ad: landed.ad,
    utm_source: landed.utm_source,
    utm_campaign: landed.utm_campaign,
    path: (location.pathname + location.search).slice(0, 300),
    referrer: (document.referrer || "").slice(0, 300),
    visitor_id: vid
  });
  try {
    fetch(SUPA + "/functions/v1/track-visit", {
      method: "POST",
      keepalive: true,
      headers: { "Content-Type": "application/json", apikey: ANON, Authorization: "Bearer " + ANON },
      body: payload
    }).catch(function () { /* tracking must never affect the page */ });
  } catch (e) { /* ignore */ }
})();
