// Mortgage Free Movement — join page lead capture.
// Posts to the Supabase `join-lead` Edge Function, which records the lead,
// adds the Brevo contact (Mortgage Free Movement Leads list), and sends the
// welcome email. Never fakes success.
(function () {
  "use strict";
  var form = document.getElementById("mfm-lead-form");
  if (!form) return;
  var statusEl = document.getElementById("mfm-lead-status");
  var submitBtn = form.querySelector('button[type="submit"]');
  var cfg = window.MFM_CONFIG || {};

  function setStatus(message, kind) {
    if (!statusEl) return;
    statusEl.textContent = message;
    statusEl.setAttribute("data-kind", kind || "info");
    statusEl.style.display = "block";
  }

  form.addEventListener("submit", function (event) {
    event.preventDefault();
    var honeypot = form.querySelector('input[name="company_website"]');
    var firstName = form.querySelector('input[name="first_name"]').value.trim();
    var email = form.querySelector('input[name="email"]').value.trim().toLowerCase();
    var phoneEl = form.querySelector('input[name="phone"]');
    var phone = phoneEl ? phoneEl.value.trim() : "";
    var consentBox = form.querySelector('input[name="consent"]');
    var consent = !!(consentBox && consentBox.checked);

    if (!firstName) return setStatus("Please add your first name so we know what to call you.", "error");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return setStatus("That email doesn't look quite right. Please check it and try again.", "error");
    if (!consent) return setStatus("Please tick the consent box so we can email you the videos.", "error");

    var utm = {};
    new URLSearchParams(window.location.search).forEach(function (v, k) {
      if (k.indexOf("utm_") === 0) utm[k] = v;
    });
    // Keep the saved ad tag (30 days) even if the jump buttons stripped the query string.
    try {
      var savedAd = window.mfmGetAdAttribution && window.mfmGetAdAttribution();
      if (savedAd && savedAd.ad) {
        if (!utm.ad) utm.ad = savedAd.ad;
        if (!utm.utm_source && savedAd.utm_source) utm.utm_source = savedAd.utm_source;
        if (!utm.utm_campaign && savedAd.utm_campaign) utm.utm_campaign = savedAd.utm_campaign;
      }
    } catch (e) { /* attribution is optional */ }

    if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = "Sending…"; }
    setStatus("Sending…", "info");

    fetch(cfg.SUPABASE_URL + "/functions/v1/" + (cfg.LEAD_FUNCTION || "join-lead"), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: cfg.SUPABASE_ANON_KEY,
        Authorization: "Bearer " + cfg.SUPABASE_ANON_KEY
      },
      body: JSON.stringify({
        first_name: firstName,
        email: email,
        phone: phone,
        consent: consent,
        page: window.location.href,
        utm: utm,
        company_website: honeypot ? honeypot.value : ""
      })
    })
      .then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (data) {
          if (!res.ok || !data.ok) throw new Error(data.error || "Signup failed");
          return data;
        });
      })
      .then(function (data) {
        setStatus(
          data.duplicate
            ? "You're already on the list. Watch your inbox for Step One and Step Two."
            : "You're in. Watch your inbox: Step One and Step Two are on their way. If you don't see them in a few minutes, check spam/promotions.",
          "success"
        );
        form.reset();
      })
      .catch(function (err) {
        setStatus(err.message && err.message !== "Signup failed" ? err.message : "Something went wrong and your signup did not go through. Please try again in a minute.", "error");
      })
      .finally(function () {
        if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = "Send Me Step One & Step Two"; }
      });
  });
})();
