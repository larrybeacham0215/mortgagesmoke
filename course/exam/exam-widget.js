/*!
 * MortgageSmoke Certified MPS Certification Exam widget (standalone).
 * Drop into Lesson 8.5 of mortgagesmoke.com/course/.
 *
 * Usage:
 *   <link> not required: styles are injected by this script.
 *   <div id="ms-exam-root"></div>
 *   <script src="exam-widget.js" defer><\/script>
 *   The widget auto-mounts on #ms-exam-root (or [data-ms-exam]).
 *
 * Optional host hooks (set before the script loads):
 *   window.MortgageSmokeExamConfig = {
 *     questionsUrl: "exam-questions.json",          // default: next to this script
 *     assetBase: "exam-assets/",                    // default: exam-assets/ next to this script
 *     studentName: "",                              // prefill certificate name
 *     accountEmail: "",                             // shown on the email confirmation
 *     storageKey: "mortgagesmoke-mps-exam-v1",
 *     shuffleQuestions: true,
 *     shuffleOptions: true,
 *     issueCertificate: async function (fullName, result) { ... },  // host override for email
 *     downloadCertificate: async function (fullName, result) { ... }, // host override, return Blob or {blob, filename}
 *     onPass: function (result) {},
 *     onSubmit: function (result) {}
 *   };
 *
 * Default email integration: if the host page exposes window.MSAuth and window.MS_CONFIG
 * (the /course/ portal does), the widget calls course-content with
 * { action: "issue_certificate", full_name } using the signed-in session.
 * Default download: renders the approved real-signature MortgageSmoke certificate on a canvas
 * and saves it as a one-page PDF (plus PNG).
 */
(function () {
  "use strict";

  var SCRIPT = document.currentScript;
  var SCRIPT_BASE = (function () {
    try { return new URL(".", SCRIPT && SCRIPT.src ? SCRIPT.src : location.href).href; } catch (e) { return ""; }
  })();

  var COLORS = {
    navy: "#0B132B",
    navy2: "#111C3D",
    navy3: "#1B2A52",
    gold: "#D4AF37",
    goldLight: "#F1D98A",
    flame: "#FF6A1A",
    flameDeep: "#E8451A",
    cream: "#FBF7EE",
    ink: "#16213E",
    muted: "#5C6784",
    good: "#1E8A5A",
    bad: "#C2412D"
  };

  var DEFAULTS = {
    questionsUrl: SCRIPT_BASE + "exam-questions.json",
    assetBase: SCRIPT_BASE + "exam-assets/",
    studentName: "",
    accountEmail: "",
    storageKey: "mortgagesmoke-mps-exam-v1",
    shuffleQuestions: true,
    shuffleOptions: true
  };

  var LETTERS = ["A", "B", "C", "D"];

  // ---------- utilities ----------
  function cfg() {
    var c = {}, k, host = window.MortgageSmokeExamConfig || {};
    for (k in DEFAULTS) c[k] = DEFAULTS[k];
    for (k in host) if (host[k] !== undefined && host[k] !== null) c[k] = host[k];
    if (c.assetBase && c.assetBase.charAt(c.assetBase.length - 1) !== "/") c.assetBase += "/";
    return c;
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (ch) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch];
    });
  }
  function shuffle(arr) {
    var a = arr.slice(), i, j, t;
    for (i = a.length - 1; i > 0; i--) {
      j = Math.floor(Math.random() * (i + 1));
      t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function store(key) {
    return {
      get: function () { try { return JSON.parse(localStorage.getItem(key) || "null"); } catch (e) { return null; } },
      set: function (v) { try { localStorage.setItem(key, JSON.stringify(v)); } catch (e) {} },
      clear: function () { try { localStorage.removeItem(key); } catch (e) {} }
    };
  }
  function etDateLong(d) {
    return new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", month: "long", day: "numeric", year: "numeric" }).format(d || new Date());
  }
  function etYear(d) {
    return new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", year: "numeric" }).format(d || new Date());
  }
  function localCertificateId() {
    var alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    var bytes = new Uint8Array(8);
    (window.crypto || window.msCrypto).getRandomValues(bytes);
    var s = "";
    for (var i = 0; i < 8; i++) s += alphabet[bytes[i] % alphabet.length];
    return "MS-MPS-" + etYear() + "-" + s;
  }
  function loadImage(src) {
    return new Promise(function (resolve, reject) {
      var img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = function () { resolve(img); };
      img.onerror = function () { reject(new Error("Could not load " + src)); };
      img.src = src;
    });
  }
  function loadFont(family, url) {
    if (!window.FontFace || !document.fonts) return Promise.resolve(false);
    try {
      var f = new FontFace(family, "url(" + url + ")");
      return f.load().then(function (loaded) { document.fonts.add(loaded); return true; }, function () { return false; });
    } catch (e) { return Promise.resolve(false); }
  }
  function downloadBlob(blob, filename) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click();
    setTimeout(function () { document.body.removeChild(a); URL.revokeObjectURL(url); }, 1500);
  }
  function canvasBlob(canvas, type, q) {
    return new Promise(function (resolve) { canvas.toBlob(function (b) { resolve(b); }, type, q); });
  }
  function safeFileName(name) {
    return String(name || "Certified-MPS").replace(/[^A-Za-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "Certified-MPS";
  }

  // Minimal one-page PDF that embeds a JPEG (DCTDecode), US Letter landscape.
  function jpegToPdf(jpegBytes, imgW, imgH) {
    var enc = new TextEncoder();
    var parts = [], offsets = [], length = 0;
    function push(p) { var b = typeof p === "string" ? enc.encode(p) : p; parts.push(b); length += b.length; }
    function obj(n, body, stream) {
      offsets[n] = length;
      push(n + " 0 obj\n" + body + "\n");
      if (stream) { push("stream\n"); push(stream); push("\nendstream\n"); }
      push("endobj\n");
    }
    push("%PDF-1.4\n%\xE2\xE3\xCF\xD3\n");
    obj(1, "<< /Type /Catalog /Pages 2 0 R >>");
    obj(2, "<< /Type /Pages /Kids [3 0 R] /Count 1 >>");
    obj(3, "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 792 612] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>");
    obj(4, "<< /Type /XObject /Subtype /Image /Width " + imgW + " /Height " + imgH + " /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length " + jpegBytes.length + " >>", jpegBytes);
    var content = "q 792 0 0 612 0 0 cm /Im0 Do Q";
    obj(5, "<< /Length " + content.length + " >>", enc.encode(content));
    obj(6, "<< /Title (MortgageSmoke Certificate of Certification) /Author (MortgageSmoke, a brand of Beacham Holdings LLC) >>");
    var xref = length;
    var x = "xref\n0 7\n0000000000 65535 f \n";
    for (var i = 1; i <= 6; i++) x += ("0000000000" + offsets[i]).slice(-10) + " 00000 n \n";
    x += "trailer\n<< /Size 7 /Root 1 0 R /Info 6 0 R >>\nstartxref\n" + xref + "\n%%EOF\n";
    push(x);
    var out = new Uint8Array(length), o = 0;
    parts.forEach(function (p) { out.set(p, o); o += p.length; });
    return new Blob([out], { type: "application/pdf" });
  }

  // ---------- styles ----------
  var CSS = [
    ".msx{--navy:#0B132B;--navy2:#111C3D;--navy3:#1B2A52;--gold:#D4AF37;--goldL:#F1D98A;--flame:#FF6A1A;--cream:#FBF7EE;--ink:#16213E;--muted:#5C6784;--good:#1E8A5A;--bad:#C2412D;",
    "font-family:'Inter','Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:var(--ink);max-width:980px;margin:0 auto;border-radius:22px;overflow:hidden;background:var(--cream);",
    "box-shadow:0 30px 70px rgba(11,19,43,.28),0 2px 0 rgba(212,175,55,.6) inset;border:1px solid rgba(212,175,55,.45);box-sizing:border-box;line-height:1.55;text-align:left}",
    ".msx *{box-sizing:border-box}",
    ".msx button{font-family:inherit}",
    ".msx-head{position:relative;background:radial-gradient(1200px 400px at 85% -20%,rgba(255,106,26,.28),transparent 60%),linear-gradient(135deg,#0B132B 0%,#111C3D 55%,#1B2A52 100%);color:#fff;padding:26px 32px 22px;border-bottom:3px solid var(--gold)}",
    ".msx-head:after{content:'';position:absolute;left:0;right:0;bottom:-7px;height:2px;background:linear-gradient(90deg,transparent,var(--flame),transparent);opacity:.8}",
    ".msx-brand{display:flex;align-items:center;gap:18px;flex-wrap:wrap}",
    ".msx-brand img{height:64px;width:auto;display:block}",
    ".msx-kicker{font-size:12px;letter-spacing:.22em;text-transform:uppercase;color:var(--goldL);font-weight:700;margin:0 0 4px}",
    ".msx h2.msx-title{font-family:'Cormorant Garamond',Georgia,'Times New Roman',serif;font-weight:600;font-size:34px;line-height:1.1;margin:0;color:#fff;letter-spacing:.01em}",
    ".msx-sub{margin:6px 0 0;color:#D9DEEC;font-size:15px}",
    ".msx-progress{margin-top:18px}",
    ".msx-progress-row{display:flex;justify-content:space-between;font-size:13px;color:#D9DEEC;margin-bottom:7px;gap:10px;flex-wrap:wrap}",
    ".msx-progress-row strong{color:var(--goldL)}",
    ".msx-bar{height:10px;border-radius:999px;background:rgba(255,255,255,.12);overflow:hidden;border:1px solid rgba(212,175,55,.35)}",
    ".msx-bar>span{display:block;height:100%;width:0;border-radius:999px;background:linear-gradient(90deg,var(--gold),#F4C95D 55%,var(--flame));transition:width .35s ease}",
    ".msx-body{padding:30px 32px 34px}",
    ".msx-card{background:#fff;border:1px solid #EADFCB;border-radius:18px;padding:26px 28px;box-shadow:0 10px 30px rgba(11,19,43,.06)}",
    ".msx h3{font-family:'Cormorant Garamond',Georgia,serif;font-size:30px;margin:0 0 10px;color:var(--navy);font-weight:600}",
    ".msx p{margin:0 0 12px}",
    ".msx-rules{display:grid;grid-template-columns:repeat(3,1fr);gap:14px;margin:18px 0 22px}",
    ".msx-rule{background:linear-gradient(180deg,#fff,#FBF7EE);border:1px solid #EADFCB;border-top:3px solid var(--gold);border-radius:14px;padding:16px 16px 14px}",
    ".msx-rule b{display:block;font-size:24px;color:var(--navy);font-family:'Cormorant Garamond',Georgia,serif}",
    ".msx-rule span{font-size:13.5px;color:var(--muted)}",
    ".msx-note{font-size:13px;color:var(--muted);border-left:3px solid var(--gold);padding:6px 0 6px 12px;margin-top:16px}",
    ".msx-actions{display:flex;gap:12px;flex-wrap:wrap;align-items:center;margin-top:20px}",
    ".msx-btn{appearance:none;border:0;cursor:pointer;border-radius:12px;padding:13px 22px;font-weight:700;font-size:15.5px;letter-spacing:.01em;transition:transform .12s ease,box-shadow .12s ease,opacity .12s ease;display:inline-flex;align-items:center;gap:8px;text-decoration:none}",
    ".msx-btn:focus-visible{outline:3px solid rgba(255,106,26,.55);outline-offset:2px}",
    ".msx-btn:disabled{opacity:.45;cursor:not-allowed;transform:none!important}",
    ".msx-btn:not(:disabled):hover{transform:translateY(-1px)}",
    ".msx-primary{background:linear-gradient(135deg,#FF7A2E,#E8451A);color:#fff;box-shadow:0 10px 22px rgba(232,69,26,.28)}",
    ".msx-gold{background:linear-gradient(135deg,#E6C766,#D4AF37 55%,#B8922A);color:#0B132B;box-shadow:0 10px 22px rgba(212,175,55,.32)}",
    ".msx-ghost{background:#fff;color:var(--navy);border:1.5px solid #D9CBA9}",
    ".msx-dark{background:var(--navy);color:#fff;border:1.5px solid var(--gold)}",
    ".msx-qmeta{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px}",
    ".msx-tag{display:inline-block;font-size:12px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:#7A5E12;background:#FBF1D3;border:1px solid #E8D28A;border-radius:999px;padding:4px 11px}",
    ".msx-qnum{font-size:13px;color:var(--muted);font-weight:600}",
    ".msx-qtext{font-size:21px;line-height:1.4;color:var(--navy);font-weight:650;margin:0 0 18px}",
    ".msx-opts{display:grid;gap:11px}",
    ".msx-opt{display:flex;gap:14px;align-items:flex-start;width:100%;text-align:left;background:#fff;border:1.5px solid #E3D8C2;border-radius:14px;padding:14px 16px;cursor:pointer;font-size:16px;color:var(--ink);transition:border-color .15s,background .15s,box-shadow .15s}",
    ".msx-opt:hover{border-color:var(--gold);background:#FFFCF4}",
    ".msx-opt:focus-visible{outline:3px solid rgba(212,175,55,.55);outline-offset:2px}",
    ".msx-opt[aria-checked=true]{border-color:var(--navy);background:linear-gradient(180deg,#F7F4EC,#fff);box-shadow:0 0 0 3px rgba(11,19,43,.08)}",
    ".msx-letter{flex:0 0 34px;height:34px;border-radius:10px;display:inline-flex;align-items:center;justify-content:center;font-weight:800;background:var(--navy);color:var(--goldL);font-size:15px}",
    ".msx-opt[aria-checked=true] .msx-letter{background:linear-gradient(135deg,#FF7A2E,#E8451A);color:#fff}",
    ".msx-opttext{padding-top:5px}",
    ".msx-dots{display:flex;flex-wrap:wrap;gap:7px;margin-top:22px}",
    ".msx-dot{width:34px;height:34px;border-radius:9px;border:1.5px solid #E3D8C2;background:#fff;color:var(--muted);font-weight:700;font-size:13px;cursor:pointer}",
    ".msx-dot.answered{background:var(--navy);border-color:var(--navy);color:var(--goldL)}",
    ".msx-dot.current{box-shadow:0 0 0 3px rgba(255,106,26,.45);border-color:var(--flame)}",
    ".msx-warn{background:#FFF4EC;border:1px solid #F6C6A8;color:#8A3412;border-radius:12px;padding:10px 14px;font-size:14px;margin-top:14px}",
    ".msx-score{display:grid;grid-template-columns:220px 1fr;gap:26px;align-items:center}",
    ".msx-ring{width:200px;height:200px;border-radius:50%;display:flex;align-items:center;justify-content:center;margin:0 auto;position:relative}",
    ".msx-ring-in{width:156px;height:156px;border-radius:50%;background:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;box-shadow:inset 0 0 0 1px #EADFCB}",
    ".msx-ring-in b{font-family:'Cormorant Garamond',Georgia,serif;font-size:52px;line-height:1;color:var(--navy)}",
    ".msx-ring-in span{font-size:13px;color:var(--muted);margin-top:4px}",
    ".msx-status{display:inline-block;font-weight:800;letter-spacing:.14em;text-transform:uppercase;font-size:12.5px;border-radius:999px;padding:5px 12px;margin-bottom:8px}",
    ".msx-status.pass{background:#E5F5EC;color:#146C43;border:1px solid #A9DDBF}",
    ".msx-status.fail{background:#FDECE7;color:#9A3412;border:1px solid #F4B9A6}",
    ".msx-review{margin-top:26px;display:grid;gap:14px}",
    ".msx-rq{background:#fff;border:1px solid #EADFCB;border-left:5px solid var(--good);border-radius:14px;padding:16px 18px}",
    ".msx-rq.wrong{border-left-color:var(--bad)}",
    ".msx-rq h4{margin:0 0 10px;font-size:16.5px;color:var(--navy);line-height:1.4}",
    ".msx-rq ol{list-style:none;margin:0 0 10px;padding:0;display:grid;gap:6px}",
    ".msx-rq li{font-size:14.5px;padding:7px 10px;border-radius:9px;background:#FAF8F3;border:1px solid #EFE7D6}",
    ".msx-rq li.correct{background:#EAF7EF;border-color:#B7E2C8}",
    ".msx-rq li.picked-wrong{background:#FDEEEA;border-color:#F3BDAE}",
    ".msx-mark{font-weight:700;font-size:12.5px;margin-left:6px}",
    ".msx-expl{font-size:14px;color:#3B4666;background:#FBF7EE;border-radius:10px;padding:10px 12px;margin:0}",
    ".msx-unlock{margin-top:26px;border-radius:20px;padding:3px;background:linear-gradient(135deg,var(--gold),#F4C95D 40%,var(--flame))}",
    ".msx-unlock-in{background:linear-gradient(160deg,#0B132B,#14224A);border-radius:18px;padding:26px 28px;color:#fff}",
    ".msx-unlock h3{color:#fff}",
    ".msx-unlock p{color:#D9DEEC}",
    ".msx-label{display:block;font-weight:700;margin:14px 0 6px;color:var(--goldL);font-size:14px}",
    ".msx-input{width:100%;max-width:460px;padding:13px 14px;border-radius:11px;border:1.5px solid rgba(212,175,55,.6);background:#fff;color:var(--navy);font-size:16px;font-family:inherit}",
    ".msx-input:focus{outline:3px solid rgba(255,106,26,.45)}",
    ".msx-certwrap{margin-top:20px;border-radius:12px;overflow:hidden;border:1px solid rgba(212,175,55,.55);background:#000;box-shadow:0 18px 40px rgba(0,0,0,.35)}",
    ".msx-certwrap canvas{display:block;width:100%;height:auto}",
    ".msx-badges{display:grid;grid-template-columns:minmax(0,420px) 1fr;gap:22px;align-items:center;margin-top:22px}",
    ".msx-badges canvas{display:block;width:100%;max-width:420px;height:auto;border-radius:18px;box-shadow:0 18px 40px rgba(0,0,0,.35)}",
    ".msx-small{font-size:13px;color:#B9C1D6;margin-top:10px}",
    ".msx-msg{margin-top:12px;font-size:14.5px;color:#fff;min-height:20px}",
    ".msx-msg.err{color:#FFC2AE}",
    ".msx-foot{padding:14px 32px 18px;font-size:12px;color:var(--muted);text-align:center;border-top:1px solid #EADFCB;background:#F7F1E4}",
    ".msx-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}",
    "@media (max-width:720px){.msx-head{padding:20px 18px 18px}.msx-body{padding:20px 16px 24px}.msx-card{padding:20px 16px}.msx h2.msx-title{font-size:27px}.msx-brand img{height:52px}",
    ".msx-rules{grid-template-columns:1fr}.msx-score{grid-template-columns:1fr}.msx-qtext{font-size:18.5px}.msx-badges{grid-template-columns:1fr}.msx-unlock-in{padding:20px 16px}.msx-btn{width:100%;justify-content:center}.msx-foot{padding:12px 16px 16px}}"
  ].join("");

  function injectStyles() {
    if (document.getElementById("msx-styles")) return;
    var s = document.createElement("style");
    s.id = "msx-styles";
    s.textContent = CSS;
    document.head.appendChild(s);
    if (!document.getElementById("msx-fonts")) {
      var l = document.createElement("link");
      l.id = "msx-fonts";
      l.rel = "stylesheet";
      l.href = "https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@600&family=Inter:wght@400;600;700;800&display=swap";
      document.head.appendChild(l);
    }
  }

  // ---------- certificate rendering (matches certificate.ts layout, CSS px on a 1056x816 page) ----------
  var CERT = {
    PAGE_W: 1056,
    NAME_BASELINE: 356.3125, NAME_SIZE: 88, NAME_MAX_W: 820,
    DATE_BASELINE: 651.375, DATE_SIZE: 19.3333, DATE_CENTER: 74.875 + 369.125 / 2,
    ID_BASELINE: 706.765625, ID_SIZE: 12.6667, ID_SPACING: 2.02667,
    SIG_CENTER: 612 + 369.125 / 2, SIG_RULE_TOP: 670.078125, SIG_MAX_W: 250, SIG_MAX_H: 112,
    NAME_COLOR: "#0B1F3F", INK: "#081427"
  };

  function drawSpaced(ctx, text, cx, y, spacing) {
    var widths = [], total = 0, i;
    for (i = 0; i < text.length; i++) { widths.push(ctx.measureText(text[i]).width); total += widths[i]; }
    total += spacing * (text.length - 1);
    var x = cx - total / 2;
    var prevAlign = ctx.textAlign;
    ctx.textAlign = "left";
    for (i = 0; i < text.length; i++) { ctx.fillText(text[i], x, y); x += widths[i] + spacing; }
    ctx.textAlign = prevAlign;
  }

  var assetCache = {};
  function certAssets(c) {
    if (assetCache.p) return assetCache.p;
    assetCache.p = Promise.all([
      loadImage(c.assetBase + "certificate-background.jpg"),
      loadImage(c.assetBase + "larry-signature.png"),
      loadFont("MSCertPinyon", c.assetBase + "PinyonScript-Regular.ttf"),
      loadFont("MSCertCormorant", c.assetBase + "CormorantGaramond-SemiBold.ttf"),
      loadFont("MSCertOswald", c.assetBase + "Oswald-Regular.ttf")
    ]).then(function (r) { return { bg: r[0], sig: r[1] }; });
    return assetCache.p;
  }

  function renderCertificate(c, canvas, fullName, issuedDate, certId) {
    return certAssets(c).then(function (a) {
      var W = a.bg.naturalWidth || 3300, H = a.bg.naturalHeight || 2550;
      canvas.width = W; canvas.height = H;
      var ctx = canvas.getContext("2d");
      var s = W / CERT.PAGE_W;
      ctx.drawImage(a.bg, 0, 0, W, H);
      ctx.textBaseline = "alphabetic";
      ctx.textAlign = "center";

      // Name
      var size = CERT.NAME_SIZE * s;
      ctx.font = size + "px 'MSCertPinyon','Pinyon Script',cursive";
      var w = ctx.measureText(fullName).width;
      var maxW = CERT.NAME_MAX_W * s;
      if (w > maxW) { size = Math.max(size * (maxW / w), 24 * s); ctx.font = size + "px 'MSCertPinyon','Pinyon Script',cursive"; }
      ctx.fillStyle = CERT.NAME_COLOR;
      ctx.fillText(fullName, W / 2, CERT.NAME_BASELINE * s);

      // Date
      ctx.fillStyle = CERT.INK;
      ctx.font = "600 " + (CERT.DATE_SIZE * s) + "px 'MSCertCormorant','Cormorant Garamond',Georgia,serif";
      ctx.fillText(issuedDate, CERT.DATE_CENTER * s, CERT.DATE_BASELINE * s);

      // Certificate ID
      ctx.font = (CERT.ID_SIZE * s) + "px 'MSCertOswald',Oswald,Arial,sans-serif";
      drawSpaced(ctx, "Certificate ID  " + certId, CERT.DATE_CENTER * s, CERT.ID_BASELINE * s, CERT.ID_SPACING * s);

      // Real handwritten signature
      var sw = a.sig.naturalWidth, sh = a.sig.naturalHeight;
      var scale = Math.min((CERT.SIG_MAX_W * s) / sw, (CERT.SIG_MAX_H * s) / sh);
      var dw = sw * scale, dh = sh * scale;
      ctx.drawImage(a.sig, CERT.SIG_CENTER * s - dw / 2, CERT.SIG_RULE_TOP * s + 2 * 0.75 * s - dh, dw, dh);
      return canvas;
    });
  }

  // ---------- shareable badge ----------
  function renderBadge(c, canvas, fullName, issuedDate, certId) {
    var S = 1080;
    canvas.width = S; canvas.height = S;
    var ctx = canvas.getContext("2d");
    var g = ctx.createLinearGradient(0, 0, S, S);
    g.addColorStop(0, "#0B132B"); g.addColorStop(0.6, "#111C3D"); g.addColorStop(1, "#1B2A52");
    ctx.fillStyle = g; ctx.fillRect(0, 0, S, S);
    var glow = ctx.createRadialGradient(S * 0.85, S * 0.1, 10, S * 0.85, S * 0.1, 620);
    glow.addColorStop(0, "rgba(255,106,26,.38)"); glow.addColorStop(1, "rgba(255,106,26,0)");
    ctx.fillStyle = glow; ctx.fillRect(0, 0, S, S);

    // gold frame
    ctx.strokeStyle = "#D4AF37"; ctx.lineWidth = 10; ctx.strokeRect(34, 34, S - 68, S - 68);
    ctx.strokeStyle = "rgba(241,217,138,.55)"; ctx.lineWidth = 2; ctx.strokeRect(56, 56, S - 112, S - 112);

    var logoP = loadImage(c.assetBase + "mortgagesmoke-logo-reversed.png").catch(function () { return null; });
    var sealP = certAssets(c).then(function (a) { return a.bg; }).catch(function () { return null; });
    return Promise.all([logoP, sealP, loadFont("MSCertCormorant", c.assetBase + "CormorantGaramond-SemiBold.ttf"), loadFont("MSCertOswald", c.assetBase + "Oswald-Regular.ttf")]).then(function (r) {
      var logo = r[0], bg = r[1];
      ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
      if (logo) {
        var lw = 330, lh = lw * logo.naturalHeight / logo.naturalWidth;
        ctx.drawImage(logo, S / 2 - lw / 2, 78, lw, lh);
      }
      // seal cropped from the certificate background (seal centered near x 1650, y 1900 of 3300x2550)
      if (bg) {
        var bw = bg.naturalWidth, bh = bg.naturalHeight;
        var cx = bw * 0.5, cy = bh * 0.742, rad = bw * 0.074;
        ctx.save();
        ctx.beginPath(); ctx.arc(S / 2, 520, 150, 0, Math.PI * 2); ctx.closePath(); ctx.clip();
        ctx.drawImage(bg, cx - rad, cy - rad, rad * 2, rad * 2, S / 2 - 150, 370, 300, 300);
        ctx.restore();
        ctx.beginPath(); ctx.arc(S / 2, 520, 153, 0, Math.PI * 2); ctx.strokeStyle = "#D4AF37"; ctx.lineWidth = 5; ctx.stroke();
      }
      ctx.fillStyle = "#F1D98A";
      ctx.font = "600 30px 'MSCertOswald',Oswald,Arial,sans-serif";
      drawSpaced(ctx, "CERTIFIED", S / 2, 735, 10);
      ctx.fillStyle = "#FFFFFF";
      ctx.font = "600 74px 'MSCertCormorant','Cormorant Garamond',Georgia,serif";
      ctx.fillText("Mortgage Payoff Specialist", S / 2, 812);
      // divider
      ctx.strokeStyle = "rgba(212,175,55,.8)"; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(S / 2 - 250, 842); ctx.lineTo(S / 2 + 250, 842); ctx.stroke();
      ctx.fillStyle = "#F1D98A";
      var nameSize = 58;
      ctx.font = "600 " + nameSize + "px 'MSCertCormorant','Cormorant Garamond',Georgia,serif";
      while (ctx.measureText(fullName).width > 860 && nameSize > 28) { nameSize -= 2; ctx.font = "600 " + nameSize + "px 'MSCertCormorant','Cormorant Garamond',Georgia,serif"; }
      ctx.fillText(fullName, S / 2, 905);
      ctx.fillStyle = "#D9DEEC";
      ctx.font = "26px 'MSCertOswald',Oswald,Arial,sans-serif";
      drawSpaced(ctx, (issuedDate + "   |   " + certId).toUpperCase(), S / 2, 958, 2);
      ctx.fillStyle = "rgba(217,222,236,.75)";
      ctx.font = "19px Arial,sans-serif";
      ctx.fillText("MortgageSmoke education and training credential. Not a government license.", S / 2, 1006);
      return canvas;
    });
  }

  // ---------- exam engine ----------
  function Exam(root, options) {
    this.root = root;
    this.c = cfg();
    if (options) for (var k in options) this.c[k] = options[k];
    this.storage = store(this.c.storageKey);
    this.bank = null;
    this.state = { view: "intro", order: [], answers: {}, attempt: 0, result: null, passed: null };
  }

  Exam.prototype.load = function () {
    var self = this;
    if (window.MORTGAGESMOKE_EXAM_BANK && Array.isArray(window.MORTGAGESMOKE_EXAM_BANK.questions)) {
      self.bank = window.MORTGAGESMOKE_EXAM_BANK;
      return Promise.resolve(self.bank);
    }
    return fetch(this.c.questionsUrl, { cache: "no-cache" }).then(function (r) {
      if (!r.ok) throw new Error("Question bank failed to load (" + r.status + ")");
      return r.json();
    }).then(function (b) {
      if (!b || !Array.isArray(b.questions) || b.questions.length !== 25) throw new Error("Question bank is incomplete");
      self.bank = b;
      return b;
    });
  };

  Exam.prototype.passCorrect = function () {
    return (this.bank.passRule && this.bank.passRule.passCorrect) || 20;
  };

  Exam.prototype.newAttempt = function () {
    var self = this;
    var qs = this.bank.questions.map(function (q, i) {
      var opts = q.options.map(function (text, oi) { return { text: text, orig: oi }; });
      if (self.c.shuffleOptions) opts = shuffle(opts);
      return { q: q, index: i, opts: opts };
    });
    if (this.c.shuffleQuestions) qs = shuffle(qs);
    this.state.order = qs;
    this.state.answers = {};
    this.state.current = 0;
    this.state.attempt += 1;
    this.state.result = null;
    this.state.view = "quiz";
    this.render();
  };

  Exam.prototype.answeredCount = function () {
    var n = 0, a = this.state.answers;
    for (var k in a) if (a[k] !== undefined && a[k] !== null) n++;
    return n;
  };

  Exam.prototype.grade = function () {
    var self = this, correct = 0;
    var details = this.state.order.map(function (item, pos) {
      var picked = self.state.answers[pos];
      var pickedOrig = picked === undefined || picked === null ? -1 : item.opts[picked].orig;
      var ok = pickedOrig === item.q.correctIndex;
      if (ok) correct++;
      return { item: item, picked: picked, pickedOrig: pickedOrig, ok: ok };
    });
    var total = this.state.order.length;
    var pct = Math.round((correct / total) * 100);
    return { correct: correct, total: total, percent: pct, passed: correct >= this.passCorrect(), details: details, attempt: this.state.attempt, at: new Date().toISOString() };
  };

  Exam.prototype.submit = function () {
    var res = this.grade();
    this.state.result = res;
    this.state.view = "results";
    if (res.passed) {
      var prev = this.state.passed;
      this.state.passed = {
        correct: res.correct, total: res.total, percent: res.percent, at: res.at,
        fullName: prev && prev.fullName || this.c.studentName || "",
        certificateId: prev && prev.certificateId || "",
        issuedDate: prev && prev.issuedDate || "",
        official: !!(prev && prev.official)
      };
      this.storage.set({ passed: this.state.passed });
      if (typeof this.c.onPass === "function") { try { this.c.onPass(res); } catch (e) {} }
    }
    if (typeof this.c.onSubmit === "function") { try { this.c.onSubmit(res); } catch (e) {} }
    this.render();
    this.scrollTop();
  };

  Exam.prototype.scrollTop = function () {
    try { this.root.scrollIntoView({ behavior: "smooth", block: "start" }); } catch (e) {}
  };

  // ---------- views ----------
  Exam.prototype.shell = function (inner, progressLabel, progressPct) {
    var logo = this.c.assetBase + "mortgagesmoke-logo-reversed.png";
    return '<section class="msx" aria-label="MortgageSmoke Certified MPS Certification Exam">' +
      '<header class="msx-head"><div class="msx-brand">' +
      '<img src="' + esc(logo) + '" alt="MortgageSmoke.com" onerror="this.style.display=\'none\'">' +
      '<div><p class="msx-kicker">Lesson 8.5 &middot; Final Certification</p>' +
      '<h2 class="msx-title">Certified Mortgage Payoff Specialist Exam</h2>' +
      '<p class="msx-sub">25 questions &middot; 80% to pass (20 of 25) &middot; Unlimited free retakes</p></div></div>' +
      '<div class="msx-progress"><div class="msx-progress-row"><span>' + progressLabel + '</span><strong>' + Math.round(progressPct) + '%</strong></div>' +
      '<div class="msx-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + Math.round(progressPct) + '"><span style="width:' + progressPct + '%"></span></div></div>' +
      '</header><div class="msx-body">' + inner + '</div>' +
      '<footer class="msx-foot">MortgageSmoke is a brand of Beacham Holdings LLC. Certification is an education and training credential, not a government license. MortgageSmoke is not a lender, mortgage broker, or financial advisor and does not provide financial, legal, or tax advice.</footer>' +
      '</section>';
  };

  Exam.prototype.renderIntro = function () {
    var passed = this.state.passed;
    var inner = '<div class="msx-card">' +
      '<h3>Your final step to becoming a Certified MPS</h3>' +
      '<p>This exam checks your understanding of the Mortgage Payoff Specialist training: The FLIP Method and the interest problem, your faceless role, homeowner positioning, your accounts and Launch Kit build, classifieds and placements, buyer capture and nurture, running the business, the final system audit, and compliance.</p>' +
      '<div class="msx-rules">' +
      '<div class="msx-rule"><b>25</b><span>Multiple-choice questions, four options each. Question and answer order change on every attempt.</span></div>' +
      '<div class="msx-rule"><b>80%</b><span>Score 20 of 25 or higher to pass and unlock your personalized certificate and Certified MPS badge.</span></div>' +
      '<div class="msx-rule"><b>Unlimited</b><span>Free retakes. Review every answer with an explanation right after you submit.</span></div>' +
      '</div>' +
      '<div class="msx-actions">' +
      (passed ? '<button type="button" class="msx-btn msx-gold" data-act="certificate">View my certificate and badge</button><button type="button" class="msx-btn msx-ghost" data-act="start">Retake the exam</button>'
              : '<button type="button" class="msx-btn msx-primary" data-act="start">Start the exam</button>') +
      '</div>' +
      '<p class="msx-note">Answer every question before you submit. You can move back and forth between questions and change any answer until then.</p>' +
      '</div>';
    return this.shell(inner, passed ? "Exam passed" : "Ready to begin", passed ? 100 : 0);
  };

  Exam.prototype.renderQuiz = function () {
    var st = this.state, pos = st.current, item = st.order[pos], q = item.q;
    var picked = st.answers[pos];
    var answered = this.answeredCount(), total = st.order.length;
    var opts = item.opts.map(function (o, i) {
      return '<button type="button" class="msx-opt" role="radio" aria-checked="' + (picked === i ? "true" : "false") + '" data-opt="' + i + '">' +
        '<span class="msx-letter" aria-hidden="true">' + LETTERS[i] + '</span><span class="msx-opttext">' + esc(o.text) + '</span></button>';
    }).join("");
    var dots = st.order.map(function (_, i) {
      var cls = "msx-dot" + (st.answers[i] !== undefined && st.answers[i] !== null ? " answered" : "") + (i === pos ? " current" : "");
      return '<button type="button" class="' + cls + '" data-goto="' + i + '" aria-label="Go to question ' + (i + 1) + '">' + (i + 1) + '</button>';
    }).join("");
    var last = pos === total - 1;
    var inner = '<div class="msx-card">' +
      '<div class="msx-qmeta"><span class="msx-tag">' + esc(q.module) + '</span><span class="msx-qnum">Question ' + (pos + 1) + ' of ' + total + '</span></div>' +
      '<p class="msx-qtext" id="msx-qtext">' + esc(q.question) + '</p>' +
      '<div class="msx-opts" role="radiogroup" aria-labelledby="msx-qtext">' + opts + '</div>' +
      '<div class="msx-warn" data-warn hidden></div>' +
      '<div class="msx-actions">' +
      '<button type="button" class="msx-btn msx-ghost" data-act="prev"' + (pos === 0 ? " disabled" : "") + '>Previous</button>' +
      (last || answered === total
        ? '<button type="button" class="msx-btn msx-primary" data-act="submit">Submit exam</button>'
        : '') +
      (!last ? '<button type="button" class="msx-btn ' + (answered === total ? "msx-ghost" : "msx-dark") + '" data-act="next">Next question</button>' : '') +
      '</div>' +
      '<div class="msx-dots" aria-label="Question navigator">' + dots + '</div>' +
      '</div>';
    return this.shell(inner, "Answered " + answered + " of " + total + " &middot; Attempt " + st.attempt, (answered / total) * 100);
  };

  Exam.prototype.renderResults = function () {
    var res = this.state.result, self = this;
    var ringColor = res.passed ? COLORS.gold : COLORS.flame;
    var deg = Math.round(res.percent * 3.6);
    var need = this.passCorrect();
    var review = res.details.map(function (d, i) {
      var q = d.item.q;
      var lis = d.item.opts.map(function (o, oi) {
        var cls = "", mark = "";
        if (o.orig === q.correctIndex) { cls = "correct"; mark = '<span class="msx-mark" style="color:#146C43">Correct answer</span>'; }
        if (oi === d.picked && o.orig !== q.correctIndex) { cls = "picked-wrong"; mark = '<span class="msx-mark" style="color:#9A3412">Your answer</span>'; }
        else if (oi === d.picked) { mark += '<span class="msx-mark" style="color:#146C43">(your answer)</span>'; }
        return '<li class="' + cls + '"><strong>' + LETTERS[oi] + '.</strong> ' + esc(o.text) + mark + '</li>';
      }).join("");
      var unanswered = d.picked === undefined || d.picked === null ? ' <span class="msx-mark" style="color:#9A3412">Not answered</span>' : "";
      return '<article class="msx-rq' + (d.ok ? "" : " wrong") + '"><h4>' + (i + 1) + ". " + esc(q.question) + unanswered +
        ' <span class="msx-tag" style="margin-left:6px">' + esc(q.module) + '</span></h4><ol>' + lis + '</ol>' +
        '<p class="msx-expl"><strong>Why:</strong> ' + esc(q.explanation) + '</p></article>';
    }).join("");

    var head;
    if (res.passed) {
      head = '<span class="msx-status pass">Passed</span><h3>Congratulations, you passed the Certification Exam</h3>' +
        '<p>You answered <strong>' + res.correct + ' of ' + res.total + '</strong> correctly (' + res.percent + '%). Your personalized certificate with Larry Beacham\'s real signature and your shareable Certified MPS badge are unlocked below.</p>';
    } else {
      head = '<span class="msx-status fail">Not passed yet</span><h3>Keep going, you are close</h3>' +
        '<p>You answered <strong>' + res.correct + ' of ' + res.total + '</strong> correctly (' + res.percent + '%). You need ' + need + ' of ' + res.total + ' to pass. Review the explanations below, revisit the lessons, and retake the exam as many times as you like at no cost.</p>';
    }
    var inner = '<div class="msx-card"><div class="msx-score">' +
      '<div class="msx-ring" style="background:conic-gradient(' + ringColor + ' ' + deg + 'deg,#ECE4D2 ' + deg + 'deg)"><div class="msx-ring-in"><b>' + res.percent + '%</b><span>' + res.correct + ' of ' + res.total + ' correct</span></div></div>' +
      '<div>' + head + '<div class="msx-actions">' +
      (res.passed ? '<button type="button" class="msx-btn msx-gold" data-act="to-cert">Go to my certificate</button>' : '<button type="button" class="msx-btn msx-primary" data-act="start">Retake the exam</button>') +
      (res.passed ? '<button type="button" class="msx-btn msx-ghost" data-act="start">Retake the exam</button>' : '') +
      '</div></div></div>' +
      (res.passed ? '<div id="msx-cert-slot"></div>' : '') +
      '<h3 style="margin-top:30px;font-size:26px">Answer review</h3><div class="msx-review">' + review + '</div>' +
      '</div>';
    return this.shell(inner, "Attempt " + res.attempt + " submitted &middot; " + res.correct + " of " + res.total + " correct", 100);
  };

  Exam.prototype.renderCertificateOnly = function () {
    var p = this.state.passed;
    var inner = '<div class="msx-card"><span class="msx-status pass">Passed</span><h3>Your Certified MPS credential</h3>' +
      '<p>You passed the Certification Exam with <strong>' + p.correct + ' of ' + p.total + '</strong> (' + p.percent + '%).</p>' +
      '<div id="msx-cert-slot"></div>' +
      '<div class="msx-actions"><button type="button" class="msx-btn msx-ghost" data-act="intro">Back to exam overview</button></div></div>';
    return this.shell(inner, "Exam passed", 100);
  };

  Exam.prototype.certificatePanel = function () {
    var p = this.state.passed || {};
    var hasCert = !!p.fullName && !!p.certificateId;
    return '<div class="msx-unlock" id="msx-unlock"><div class="msx-unlock-in">' +
      '<p class="msx-kicker" style="margin:0 0 4px">Unlocked</p>' +
      '<h3>Claim your personalized Certified MPS certificate</h3>' +
      '<p>Enter your full name exactly as you want it printed. Your certificate carries Larry Beacham\'s real signature, your completion date, and your certificate ID.</p>' +
      '<label class="msx-label" for="msx-cert-name">Full name for your certificate</label>' +
      '<input class="msx-input" id="msx-cert-name" type="text" maxlength="80" autocomplete="name" value="' + esc(p.fullName || this.c.studentName || "") + '" placeholder="First and last name">' +
      '<div class="msx-actions">' +
      '<button type="button" class="msx-btn msx-gold" data-act="make-cert">' + (hasCert ? "Update my certificate" : "Create my certificate") + '</button>' +
      '</div>' +
      '<div class="msx-msg" data-cert-msg role="status" aria-live="polite"></div>' +
      '<div data-cert-output' + (hasCert ? "" : " hidden") + '>' +
      '<div class="msx-certwrap"><canvas data-cert-canvas aria-label="Your personalized MortgageSmoke certificate"></canvas></div>' +
      '<div class="msx-actions">' +
      '<button type="button" class="msx-btn msx-gold" data-act="dl-pdf">Download certificate (PDF)</button>' +
      '<button type="button" class="msx-btn msx-dark" data-act="dl-png">Download certificate (PNG)</button>' +
      '<button type="button" class="msx-btn msx-primary" data-act="email-cert">Email my certificate</button>' +
      '</div>' +
      '<div class="msx-badges"><canvas data-badge-canvas aria-label="Your shareable Certified MPS badge"></canvas>' +
      '<div><h3 style="font-size:26px">Your shareable Certified MPS badge</h3><p>Download your badge and share it on your profiles or with your network.</p>' +
      '<div class="msx-actions"><button type="button" class="msx-btn msx-gold" data-act="dl-badge">Download badge (PNG)</button>' +
      '<button type="button" class="msx-btn msx-dark" data-act="share-badge">Share badge</button></div>' +
      '<p class="msx-small" data-cert-meta></p></div></div>' +
      '</div></div></div>';
  };

  Exam.prototype.render = function () {
    var html;
    if (!this.bank) html = this.shell('<div class="msx-card"><p>Loading the Certification Exam...</p></div>', "Loading", 0);
    else if (this.state.view === "quiz") html = this.renderQuiz();
    else if (this.state.view === "results") html = this.renderResults();
    else if (this.state.view === "certificate" && this.state.passed) html = this.renderCertificateOnly();
    else html = this.renderIntro();
    this.root.innerHTML = html;
    var slot = this.root.querySelector("#msx-cert-slot");
    if (slot && this.state.passed) {
      slot.innerHTML = this.certificatePanel();
      if (this.state.passed.fullName && this.state.passed.certificateId) this.drawCertificate(false);
    }
    this.bind();
  };

  Exam.prototype.msg = function (text, err) {
    var m = this.root.querySelector("[data-cert-msg]");
    if (m) { m.textContent = text || ""; m.className = "msx-msg" + (err ? " err" : ""); }
  };

  Exam.prototype.readName = function () {
    var input = this.root.querySelector("#msx-cert-name");
    var name = ((input && input.value) || "").trim().replace(/\s+/g, " ");
    if (name.length < 3 || !/[A-Za-z\u00C0-\u00D6\u00D8-\u00F6\u00F8-\u00FF]/.test(name)) {
      this.msg("Enter your full name exactly as you want it printed on your certificate.", true);
      if (input) input.focus();
      return null;
    }
    return name.replace(/[\u2013\u2014]/g, "-");
  };

  Exam.prototype.drawCertificate = function (announce) {
    var self = this, p = this.state.passed;
    var out = this.root.querySelector("[data-cert-output]");
    var cc = this.root.querySelector("[data-cert-canvas]");
    var bc = this.root.querySelector("[data-badge-canvas]");
    if (!out || !cc || !bc || !p) return Promise.resolve();
    out.hidden = false;
    return Promise.all([
      renderCertificate(this.c, cc, p.fullName, p.issuedDate, p.certificateId),
      renderBadge(this.c, bc, p.fullName, p.issuedDate, p.certificateId)
    ]).then(function () {
      var meta = self.root.querySelector("[data-cert-meta]");
      if (meta) meta.textContent = "Certificate ID " + p.certificateId + " | Issued " + p.issuedDate + (p.official ? "" : " | Your official certificate ID is confirmed when your certificate is emailed.");
      if (announce) self.msg("Your certificate and badge are ready.");
    }, function (e) {
      self.msg("We could not draw your certificate preview. You can still email your certificate. (" + (e && e.message || "asset error") + ")", true);
    });
  };

  Exam.prototype.makeCertificate = function () {
    var name = this.readName();
    if (!name) return;
    var p = this.state.passed;
    if (p.fullName !== name || !p.certificateId) {
      p.fullName = name;
      if (!p.certificateId || !p.official) p.certificateId = p.certificateId || localCertificateId();
      if (!p.issuedDate || !p.official) p.issuedDate = p.issuedDate || etDateLong();
    }
    this.storage.set({ passed: p });
    this.drawCertificate(true);
  };

  Exam.prototype.ensureCert = function () {
    var p = this.state.passed;
    if (!p || !p.fullName || !p.certificateId) { this.msg("Create your certificate first.", true); return null; }
    return p;
  };

  Exam.prototype.downloadPdf = function () {
    var self = this, p = this.ensureCert();
    if (!p) return;
    if (typeof this.c.downloadCertificate === "function") {
      this.msg("Preparing your certificate PDF...");
      Promise.resolve(this.c.downloadCertificate(p.fullName, p)).then(function (r) {
        var blob = r && r.blob ? r.blob : r;
        if (blob instanceof Blob) downloadBlob(blob, (r && r.filename) || "MortgageSmoke-Certified-MPS-Certificate-" + safeFileName(p.fullName) + ".pdf");
        self.msg("Your certificate PDF is downloading.");
      }, function (e) { self.msg((e && e.message) || "We could not prepare your certificate PDF. Please try again.", true); });
      return;
    }
    var cc = this.root.querySelector("[data-cert-canvas]");
    this.msg("Preparing your certificate PDF...");
    canvasBlob(cc, "image/jpeg", 0.94).then(function (jpg) { return jpg.arrayBuffer(); }).then(function (buf) {
      downloadBlob(jpegToPdf(new Uint8Array(buf), cc.width, cc.height), "MortgageSmoke-Certified-MPS-Certificate-" + safeFileName(p.fullName) + ".pdf");
      self.msg("Your certificate PDF is downloading.");
    });
  };

  Exam.prototype.downloadPng = function (which) {
    var self = this, p = this.ensureCert();
    if (!p) return;
    var cv = this.root.querySelector(which === "badge" ? "[data-badge-canvas]" : "[data-cert-canvas]");
    canvasBlob(cv, "image/png").then(function (b) {
      downloadBlob(b, (which === "badge" ? "MortgageSmoke-Certified-MPS-Badge-" : "MortgageSmoke-Certified-MPS-Certificate-") + safeFileName(p.fullName) + ".png");
      self.msg(which === "badge" ? "Your badge is downloading." : "Your certificate PNG is downloading.");
    });
  };

  Exam.prototype.shareBadge = function () {
    var self = this, p = this.ensureCert();
    if (!p) return;
    var cv = this.root.querySelector("[data-badge-canvas]");
    var text = "I am now a MortgageSmoke Certified Mortgage Payoff Specialist (MPS).";
    canvasBlob(cv, "image/png").then(function (b) {
      var file = null;
      try { file = new File([b], "MortgageSmoke-Certified-MPS-Badge.png", { type: "image/png" }); } catch (e) {}
      if (navigator.share && file && navigator.canShare && navigator.canShare({ files: [file] })) {
        return navigator.share({ files: [file], title: "Certified MPS", text: text }).then(function () { self.msg("Badge shared."); }, function () {});
      }
      downloadBlob(b, "MortgageSmoke-Certified-MPS-Badge-" + safeFileName(p.fullName) + ".png");
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).catch(function () {});
      self.msg("Your badge was downloaded. Share the image wherever you like.");
    });
  };

  Exam.prototype.emailCertificate = function () {
    var self = this, p = this.ensureCert();
    if (!p) return;
    var btn = this.root.querySelector('[data-act="email-cert"]');
    if (btn) { btn.disabled = true; btn.textContent = "Preparing your certificate..."; }
    this.msg("Sending your certificate...");
    var done = function (d) {
      d = d || {};
      if (d.certificate_id) { p.certificateId = d.certificate_id; p.official = true; }
      if (d.issued_date) { p.issuedDate = d.issued_date; p.official = true; }
      self.storage.set({ passed: self.state.passed });
      var to = d.email || self.c.accountEmail || "your account email";
      if (btn) { btn.textContent = "Certificate emailed"; }
      self.drawCertificate(false).then(function () {
        self.msg("Congratulations! Your certificate was emailed to " + to + "." + (p.certificateId ? " Certificate ID: " + p.certificateId : ""));
      });
    };
    var fail = function (e) {
      if (btn) { btn.disabled = false; btn.textContent = "Email my certificate"; }
      self.msg((e && e.message) || "We could not email your certificate just now. You can still download it.", true);
    };
    var run;
    if (typeof this.c.issueCertificate === "function") {
      run = Promise.resolve(this.c.issueCertificate(p.fullName, p));
    } else if (window.MSAuth && window.MS_CONFIG && window.MS_CONFIG.SUPABASE_URL) {
      run = Promise.resolve(window.MSAuth.ensureSession(false)).then(function (sess) {
        if (!sess) throw new Error("Please sign in again, then email your certificate.");
        return fetch(window.MS_CONFIG.SUPABASE_URL + "/functions/v1/course-content", {
          method: "POST",
          headers: { "Content-Type": "application/json", apikey: window.MS_CONFIG.SUPABASE_ANON_KEY, Authorization: "Bearer " + sess.access_token },
          body: JSON.stringify({ action: "issue_certificate", full_name: p.fullName })
        });
      }).then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (d) {
          if (!r.ok || !d.ok) throw new Error(d.error || "We could not email your certificate just now. Please try again.");
          return d;
        });
      });
    } else {
      run = Promise.reject(new Error("Email delivery is available inside your signed-in course portal. You can download your certificate here."));
    }
    run.then(done, fail);
  };

  Exam.prototype.bind = function () {
    var self = this, root = this.root;
    root.querySelectorAll("[data-act]").forEach(function (b) {
      b.addEventListener("click", function () {
        var act = b.getAttribute("data-act"), st = self.state;
        if (act === "start") { self.newAttempt(); self.scrollTop(); }
        else if (act === "intro") { st.view = "intro"; self.render(); }
        else if (act === "certificate") { st.view = "certificate"; self.render(); }
        else if (act === "prev") { if (st.current > 0) { st.current--; self.render(); } }
        else if (act === "next") { if (st.current < st.order.length - 1) { st.current++; self.render(); } }
        else if (act === "submit") {
          var missing = [];
          for (var i = 0; i < st.order.length; i++) if (st.answers[i] === undefined || st.answers[i] === null) missing.push(i);
          if (missing.length) {
            st.current = missing[0];
            self.render();
            var w = self.root.querySelector("[data-warn]");
            if (w) { w.hidden = false; w.textContent = "Please answer every question before submitting. " + missing.length + " question" + (missing.length === 1 ? " is" : "s are") + " still unanswered, starting with question " + (missing[0] + 1) + "."; }
            return;
          }
          self.submit();
        }
        else if (act === "to-cert") { var u = self.root.querySelector("#msx-unlock"); if (u) u.scrollIntoView({ behavior: "smooth", block: "start" }); }
        else if (act === "make-cert") self.makeCertificate();
        else if (act === "dl-pdf") self.downloadPdf();
        else if (act === "dl-png") self.downloadPng("cert");
        else if (act === "dl-badge") self.downloadPng("badge");
        else if (act === "share-badge") self.shareBadge();
        else if (act === "email-cert") self.emailCertificate();
      });
    });
    root.querySelectorAll("[data-opt]").forEach(function (b) {
      b.addEventListener("click", function () {
        self.state.answers[self.state.current] = parseInt(b.getAttribute("data-opt"), 10);
        self.render();
        var sel = self.root.querySelector('[data-opt="' + b.getAttribute("data-opt") + '"]');
        if (sel) sel.focus({ preventScroll: true });
      });
    });
    root.querySelectorAll("[data-goto]").forEach(function (b) {
      b.addEventListener("click", function () { self.state.current = parseInt(b.getAttribute("data-goto"), 10); self.render(); });
    });
    var nameInput = root.querySelector("#msx-cert-name");
    if (nameInput) nameInput.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); self.makeCertificate(); } });
  };

  Exam.prototype.start = function () {
    var self = this;
    injectStyles();
    this.render();
    return this.load().then(function () {
      var saved = self.storage.get();
      if (saved && saved.passed) { self.state.passed = saved.passed; self.state.view = "certificate"; }
      self.render();
      return self;
    }, function (e) {
      self.root.innerHTML = self.shell('<div class="msx-card"><h3>The exam could not load</h3><p>' + esc(e.message) + '. Please refresh the page.</p></div>', "Unavailable", 0);
    });
  };

  function mount(target, options) {
    var el = typeof target === "string" ? document.querySelector(target) : target;
    if (!el) return null;
    var ex = new Exam(el, options);
    ex.start();
    el.__msExam = ex;
    return ex;
  }

  function autoMount() {
    var el = document.getElementById("ms-exam-root") || document.querySelector("[data-ms-exam]");
    if (el && !el.__msExam) mount(el);
  }

  window.MortgageSmokeExam = { mount: mount, version: "1.0.0", renderCertificate: renderCertificate, renderBadge: renderBadge };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", autoMount);
  else autoMount();
})();
