/* Mortgage Free Movement shared course-account auth.
   One session store for course, agency intake, and agency admin.
   Recovery/invite links create a session before a password exists, so callers
   must honor passwordSetupRequired() and must not open the course until the
   customer has actually saved a password. */
(function () {
  var KEY = "mfm_course_session";
  var SETUP_KEY = "mfm_password_setup_required";
  var refreshPromise = null;

  function config() { return window.MFM_CONFIG || {}; }
  function base() { return String(config().SUPABASE_URL || "").replace(/\/$/, ""); }
  function anon() { return config().SUPABASE_ANON_KEY || ""; }
  function normalizeEmail(email) { return String(email || "").trim().toLowerCase(); }

  function session() {
    try { return JSON.parse(localStorage.getItem(KEY) || "null"); } catch (e) { return null; }
  }
  function saveSession(data) {
    if (!data || !data.access_token) return null;
    var prior = session() || {};
    var expiresAt = data.expires_at || prior.expires_at || null;
    if (!expiresAt && data.expires_in) expiresAt = Math.floor(Date.now() / 1000) + Number(data.expires_in);
    var saved = {
      access_token: data.access_token,
      refresh_token: data.refresh_token || prior.refresh_token || null,
      token_type: data.token_type || prior.token_type || "bearer",
      expires_in: data.expires_in || prior.expires_in || null,
      expires_at: expiresAt,
      user: data.user || prior.user || null
    };
    localStorage.setItem(KEY, JSON.stringify(saved));
    return saved;
  }
  function clearSession() {
    localStorage.removeItem(KEY);
    localStorage.removeItem(SETUP_KEY);
  }
  function passwordSetupRequired() { return localStorage.getItem(SETUP_KEY) === "1"; }
  function setPasswordSetupRequired(required) {
    if (required) localStorage.setItem(SETUP_KEY, "1");
    else localStorage.removeItem(SETUP_KEY);
  }

  async function request(path, options) {
    options = options || {};
    var headers = { "Content-Type": "application/json", apikey: anon() };
    if (options.token) headers.Authorization = "Bearer " + options.token;
    var response;
    try {
      response = await fetch(base() + path, {
        method: options.method || "POST",
        headers: headers,
        body: options.body == null ? undefined : JSON.stringify(options.body)
      });
    } catch (e) {
      return { ok: false, status: 0, data: {}, error: "Network error. Check your connection and try again." };
    }
    var data = await response.json().catch(function () { return {}; });
    var error = data.error_description || data.msg || data.message || data.error || "";
    return { ok: response.ok, status: response.status, data: data, error: error };
  }

  function tokenLooksExpired(s) {
    if (!s || !s.access_token) return true;
    if (!s.expires_at) return false; // Older stored sessions: let the API judge, then refresh on 401.
    return Number(s.expires_at) <= Math.floor(Date.now() / 1000) + 60;
  }

  async function refreshSession() {
    var s = session();
    if (!s || !s.refresh_token) return null;
    if (refreshPromise) return refreshPromise;
    refreshPromise = (async function () {
      var r = await request("/auth/v1/token?grant_type=refresh_token", {
        body: { refresh_token: s.refresh_token }
      });
      if (r.ok && r.data.access_token) return saveSession(r.data);
      clearSession();
      return null;
    })();
    try { return await refreshPromise; } finally { refreshPromise = null; }
  }

  async function ensureSession(forceRefresh) {
    var s = session();
    if (!s || !s.access_token) return null;
    if (forceRefresh || tokenLooksExpired(s)) {
      var refreshed = await refreshSession();
      if (refreshed) return refreshed;
      // If expiry was only estimated and refresh failed, do not keep using a
      // known-expired token. For legacy sessions without expires_at, the
      // caller can retry once after a 401.
      if (s.expires_at) return null;
    }
    return session();
  }

  function parseAuthHash() {
    // Current email links carry token_hash in the query and land directly on
    // the course page. Do NOT verify it here: email scanners/prefetchers that
    // merely load the page must not consume the one-time token. The caller
    // shows a Continue button and verifies only on a real user tap.
    var q = new URLSearchParams(location.search || "");
    var tokenHash = q.get("token_hash") || "";
    var qType = q.get("auth_type") || q.get("type") || "";
    var qError = q.get("error_description") || q.get("error") || "";
    if (tokenHash || qError) {
      q.delete("token_hash"); q.delete("auth_type"); q.delete("type");
      q.delete("error"); q.delete("error_code"); q.delete("error_description");
      var qs = q.toString();
      history.replaceState(null, "", location.pathname + (qs ? "?" + qs : ""));
      return { present: true, pending: !!tokenHash, type: qType, tokenHash: tokenHash, error: qError, passwordSetupRequired: false };
    }
    var raw = location.hash && location.hash.length > 1 ? location.hash.slice(1) : "";
    if (!raw || (raw.indexOf("access_token=") === -1 && raw.indexOf("error=") === -1 && raw.indexOf("error_code=") === -1)) {
      return { present: false, type: "", error: "", passwordSetupRequired: passwordSetupRequired() };
    }
    var h = new URLSearchParams(raw);
    var type = h.get("type") || "";
    var error = h.get("error_description") || h.get("error") || "";
    var result = { present: true, type: type, error: error, passwordSetupRequired: false };
    if (h.get("access_token")) {
      saveSession({
        access_token: h.get("access_token"),
        refresh_token: h.get("refresh_token"),
        token_type: h.get("token_type"),
        expires_in: h.get("expires_in") ? Number(h.get("expires_in")) : null,
        expires_at: h.get("expires_at") ? Number(h.get("expires_at")) : null
      });
      if (type === "recovery" || type === "invite") setPasswordSetupRequired(true);
    }
    result.passwordSetupRequired = passwordSetupRequired();
    history.replaceState(null, "", location.pathname + location.search);
    return result;
  }

  async function verifyTokenHash(type, tokenHash) {
    var r = await request("/auth/v1/verify", {
      body: { type: type || "recovery", token_hash: tokenHash }
    });
    if (r.ok && r.data.access_token) {
      saveSession(r.data);
      setPasswordSetupRequired(type === "recovery" || type === "invite");
    }
    return r;
  }

  async function signIn(email, password) {
    var r = await request("/auth/v1/token?grant_type=password", {
      body: { email: normalizeEmail(email), password: password }
    });
    if (r.ok && r.data.access_token) {
      setPasswordSetupRequired(false);
      saveSession(r.data);
    }
    return r;
  }

  async function signUp(email, password, redirectTo) {
    var path = "/auth/v1/signup";
    if (redirectTo) path += "?redirect_to=" + encodeURIComponent(redirectTo);
    var r = await request(path, {
      body: { email: normalizeEmail(email), password: password }
    });
    if (r.ok && r.data.access_token) {
      setPasswordSetupRequired(false);
      saveSession(r.data);
    }
    return r;
  }

  async function recover(email, redirectTo) {
    var path = "/auth/v1/recover";
    if (redirectTo) path += "?redirect_to=" + encodeURIComponent(redirectTo);
    return request(path, { body: { email: normalizeEmail(email) } });
  }

  async function currentUser() {
    var s = await ensureSession(false);
    if (!s) return null;
    var r = await request("/auth/v1/user", { method: "GET", token: s.access_token });
    if (r.status === 401) {
      s = await ensureSession(true);
      if (!s) return null;
      r = await request("/auth/v1/user", { method: "GET", token: s.access_token });
    }
    return r.ok ? r.data : null;
  }

  async function updatePassword(password) {
    var s = await ensureSession(false);
    if (!s) return { ok: false, status: 401, data: {}, error: "Your reset link has expired. Request a fresh one." };
    var r = await request("/auth/v1/user", {
      method: "PUT", token: s.access_token, body: { password: password }
    });
    if (r.status === 401) {
      s = await ensureSession(true);
      if (s) r = await request("/auth/v1/user", {
        method: "PUT", token: s.access_token, body: { password: password }
      });
    }
    if (r.ok) setPasswordSetupRequired(false);
    return r;
  }

  async function signOut() {
    var s = session();
    clearSession();
    if (s && s.access_token) {
      try {
        await request("/auth/v1/logout", { token: s.access_token, body: {} });
      } catch (e) { /* Local sign-out already done. */ }
    }
  }

  function safeNext(value) {
    var next = String(value || "");
    return /^\/(course\/|agency-intake\.html|agency-admin\.html|agency-checkout)(\?.*)?$/.test(next) ? next : "";
  }

  window.MFMAuth = {
    normalizeEmail: normalizeEmail,
    session: session,
    saveSession: saveSession,
    clearSession: clearSession,
    ensureSession: ensureSession,
    refreshSession: refreshSession,
    parseAuthHash: parseAuthHash,
    verifyTokenHash: verifyTokenHash,
    passwordSetupRequired: passwordSetupRequired,
    setPasswordSetupRequired: setPasswordSetupRequired,
    signIn: signIn,
    signUp: signUp,
    recover: recover,
    currentUser: currentUser,
    updatePassword: updatePassword,
    signOut: signOut,
    safeNext: safeNext
  };
})();
