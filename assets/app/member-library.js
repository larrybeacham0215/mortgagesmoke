/* MortgageSmoke: member product library (join course back office).
   Personal-consumption copies of the ebook, audiobook, and companion course
   for signed-in Remote MPS members. This file only adds UI: entitlement and
   short-lived signed links come from the existing `access` Edge Function
   (POST {action:"member_library"} with the member's Supabase JWT, gated
   server-side on active course_access). Nothing here is reachable before the
   course app renders, which itself requires sign-in + course access. */
(function () {
  "use strict";
  var DATA = null;          // last member_library payload
  var FETCHED_AT = 0;       // signed links live 6h; refetch well before that
  var OPEN = false;
  var AUTO_OPENED = false;

  function cfg() { return window.MFM_CONFIG || {}; }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function safeUrl(u) {
    u = String(u || "");
    return /^https:\/\//.test(u) ? esc(u) : "";
  }
  function email() {
    var who = document.getElementById("who");
    return (DATA && DATA.email) || (who && who.textContent.trim()) || "";
  }
  function storeKey(kind) { return "mfm_library_" + kind + "_" + email(); }
  function readStore(kind, fallback) {
    try { return JSON.parse(localStorage.getItem(storeKey(kind)) || "null") || fallback; }
    catch (e) { return fallback; }
  }
  function writeStore(kind, value) {
    try { localStorage.setItem(storeKey(kind), JSON.stringify(value)); } catch (e) { /* private mode */ }
  }
  function fmtTime(seconds) {
    seconds = Math.max(0, Math.round(Number(seconds) || 0));
    var h = Math.floor(seconds / 3600), m = Math.floor((seconds % 3600) / 60), s = seconds % 60;
    if (h) return h + " hr " + m + " min";
    if (m) return m + " min" + (s ? " " + s + " sec" : "");
    return s + " sec";
  }

  function injectStyles() {
    if (document.getElementById("mfm-library-styles")) return;
    var st = document.createElement("style");
    st.id = "mfm-library-styles";
    st.textContent = [
      ".lib-nav{margin:14px 14px 4px;padding:16px;border:2px solid #f5a300;border-radius:14px;background:#fff8e6}",
      ".lib-nav h3{margin:0 0 4px;font-size:16px;color:#0d1b2e}",
      ".lib-nav p{margin:0 0 12px;font-size:13px;color:#5a6b7f;line-height:1.45}",
      ".lib-nav button{width:100%;text-align:center}",
      ".lib-nav.active{border-color:#2e9e5b;background:#e7f4ec}",
      ".lib-hero{background:#0d1b2e;color:#fff;border-radius:14px;padding:22px;margin:14px 0}",
      ".lib-hero h2{margin:0 0 8px;font-size:24px;line-height:1.2}",
      ".lib-hero p{margin:0;color:#c9d6ea;line-height:1.55}",
      ".lib-hero strong{color:#ffc44d}",
      ".lib-cards{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin:14px 0}",
      ".lib-card{border:1px solid #dde5ef;border-radius:14px;padding:18px;background:#fff}",
      ".lib-card .lib-ic{font-size:28px;line-height:1}",
      ".lib-cover{display:block;width:min(190px,70%);height:auto;margin:0 0 12px}",
      ".lib-card h3{margin:10px 0 6px;font-size:17px}",
      ".lib-card p{margin:0 0 14px;font-size:14px;color:#5a6b7f;line-height:1.5}",
      ".lib-btn{display:inline-block;background:#f5a300;color:#1a1200;border:0;border-radius:8px;padding:11px 16px;font:inherit;font-weight:800;cursor:pointer;text-decoration:none;margin:0 8px 8px 0}",
      ".lib-btn.secondary{background:#eef3fa;color:#0d1b2e}",
      ".lib-btn:disabled{opacity:.55;cursor:wait}",
      ".lib-section{border-top:2px solid #eef3fa;padding-top:8px;margin-top:26px}",
      ".lib-section>h2{font-size:22px;margin:12px 0 6px}",
      ".lib-sub{color:#5a6b7f;margin:0 0 16px}",
      ".lib-row{border:1px solid #dde5ef;border-radius:12px;padding:14px 16px;margin:10px 0;background:#fff}",
      ".lib-row h4{margin:0 0 2px;font-size:15.5px;line-height:1.4}",
      ".lib-meta{font-size:13px;color:#5a6b7f;margin:0 0 8px}",
      ".lib-row audio,.lib-row video{width:100%;margin:4px 0 8px}",
      ".lib-row video{aspect-ratio:16/9;background:#0d1b2e;border-radius:10px}",
      ".lib-dl{font-size:13.5px;font-weight:700;color:#b97a00}",
      ".lib-status{padding:16px;border-radius:12px;background:#eef3fa;margin:14px 0}",
      ".lib-status.error{background:#fdecec;color:#7a1f1f}",
      ".lib-resume{background:#e7f4ec;border:1px solid #2e9e5b;border-radius:12px;padding:14px 16px;margin:12px 0}",
      ".lib-watched{font-size:13.5px;font-weight:700;color:#33465e;display:flex;gap:8px;align-items:center;margin-top:6px;cursor:pointer}",
      ".lib-watched input{width:18px;height:18px;accent-color:#2e9e5b}",
      "@media(max-width:760px){.lib-cards{grid-template-columns:1fr}}"
    ].join("\n");
    document.head.appendChild(st);
  }

  /* ---- data ---- */
  async function fetchLibrary(retried) {
    var sess = await window.MFMAuth.ensureSession(false);
    if (!sess || !sess.access_token) throw new Error("Please sign in to open your product library.");
    var r = await fetch(String(cfg().SUPABASE_URL || "").replace(/\/$/, "") + "/functions/v1/access", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: cfg().SUPABASE_ANON_KEY || "",
        Authorization: "Bearer " + sess.access_token
      },
      body: JSON.stringify({ action: "member_library" })
    });
    if (r.status === 401 && !retried) {
      var refreshed = await window.MFMAuth.ensureSession(true);
      if (refreshed) return fetchLibrary(true);
    }
    var d = await r.json().catch(function () { return null; });
    if (!r.ok || !d || !d.ok) {
      throw new Error((d && d.error) || "Your product library could not load. Please try again.");
    }
    (function applyFacelessTitles(value) {
      if (!value || typeof value !== "object") return;
      if (value.id === "lesson-orientation-ryu" || value.title === "Meet Replace Your University: your preferred partner") value.title = "Meet Our Preferred Partner";
      if (value.id === "lesson-3-ryu" || value.title === "Partner step: Join Replace Your University's partner program") value.title = "Module 3: Partner Step";
      Object.keys(value).forEach(function (k) {
        if (value[k] && typeof value[k] === "object") applyFacelessTitles(value[k]);
      });
    })(d);
    DATA = d;
    FETCHED_AT = Date.now();
    return d;
  }
  function fresh() { return DATA && (Date.now() - FETCHED_AT) < 5 * 60 * 60 * 1000; }

  /* ---- rendering ---- */
  function pane() { return document.getElementById("lesson-pane"); }

  function shellHtml(inner) {
    return '<div class="crumb">Your back office · Product library</div>'
      + "<h1>📚 Your Product Library</h1>"
      + '<p><button type="button" class="secondary" id="lib-back">← Back to training</button></p>'
      + inner;
  }

  function renderLoading() {
    var p = pane(); if (!p) return;
    p.innerHTML = shellHtml('<div class="lib-status" role="status">Opening your library…</div>');
    wireBack();
  }
  function renderError(message) {
    var p = pane(); if (!p) return;
    p.innerHTML = shellHtml(
      '<div class="lib-status error" role="alert"><strong>We could not open your library.</strong><br>'
      + esc(message) + '</div><p><button type="button" id="lib-retry">Try again</button></p>');
    wireBack();
    var b = document.getElementById("lib-retry");
    if (b) b.onclick = function () { openLibrary(true); };
  }

  function renderLibrary() {
    var p = pane(); if (!p || !DATA) return;
    var chapters = (DATA.audiobook && DATA.audiobook.chapters) || [];
    var lessons = (DATA.course && DATA.course.lessons) || [];
    var totalAudio = chapters.reduce(function (a, c) { return a + (Number(c.seconds) || 0); }, 0);
    var resume = readStore("audio", null);
    var watched = readStore("companion_watched", {});
    var watchedCount = lessons.filter(function (l) { return watched[l.n]; }).length;

    var h = '<div class="lib-hero"><h2>Read it. Hear it. Watch it.</h2>'
      + "<p>Your copies of everything you position, included with your membership so you can "
      + "<strong>experience the products exactly as your buyers will</strong>, and so you can hand the files to Muse for your setup. "
      + "As a certified member, you have full rights to install and resell these products on your own funnel. "
      + "Please just don't post the raw files or links publicly. The copies your buyers "
      + "receive are installed in your own system during setup, with your own partner link inside.</p></div>";

    /* Enrollment bonuses: keep-even-if-refund, signed links from access fn */
    if (DATA.bonuses && DATA.bonuses.length) {
      h += '<section class="lib-section" id="lib-bonuses" style="border:3px solid #f5a300;border-radius:14px;padding:6px 16px 16px;margin-top:18px;background:#fff8e6">'
        + '<h2>🎁 Your enrollment bonuses — yours to keep ($177 value)</h2>'
        + '<p class="lib-sub">These five bonuses are yours to keep for personal use — even if you later receive a refund of your enrollment under the 90-day guarantee. Training access, resell rights, and certification end if a refund is issued; the bonuses you downloaded stay yours. Please do not resell, share, or post the files publicly. Download them now and save your copies.</p>';
      DATA.bonuses.forEach(function (b) {
        h += '<div class="lib-row"><h4>' + esc(b.title) + (b.value ? ' <span style="color:#b97a00">($' + esc(b.value) + ' value)</span>' : '') + '</h4>'
          + (b.meta ? '<p class="lib-meta">' + esc(b.meta) + '</p>' : '')
          + (b.download ? '<a class="lib-btn" href="' + safeUrl(b.download) + '">Download</a>' : '<span class="lib-meta">Tap "Refresh my links" below if this download is missing.</span>')
          + '</div>';
      });
      h += '</section>';
    }

    /* One-place download list: the 3 packages to hand Muse in Lesson 3.9 */
    h += '<section class="lib-section" id="lib-muse-files" style="border:3px solid #2456a6;border-radius:14px;padding:6px 16px 16px;margin-top:18px;background:#f5f9ff">'
      + '<h2>🧰 Download these 3 packages to give Muse (Lesson 3.9)</h2>'
      + '<p class="lib-sub">Before Lesson 3.9, download everything in this box, save it all in one folder on your computer (for example, a folder named <strong>Muse files</strong>), then attach those files to Muse together with the Master Build Prompt. Every file you need is right here.</p>';
    var pk = 'margin:10px 0;padding:12px 14px;border:1px solid #c9d8ee;border-radius:12px;background:#fff';
    h += '<div style="' + pk + '"><h4 style="margin:0 0 6px">Package 1 of 3: Clean no-QR book master PDF</h4>'
      + '<p class="lib-meta">The 126-page clean master book with 19 blank squares where YOUR QR code goes. Give Muse this file, not the eBook "Download PDF" further down (that one is for reading only and contains the original edition\'s personal QR codes).</p>'
      + (DATA.clone_master && DATA.clone_master.download
          ? '<a class="lib-btn" href="' + safeUrl(DATA.clone_master.download) + '">Download clean master PDF' + (DATA.clone_master.pages ? " (" + esc(DATA.clone_master.pages) + " pages)" : "") + '</a>'
          : '<span class="lib-meta">Tap "Refresh my links" below if this download is missing.</span>')
      + '</div>';
    h += '<div style="' + pk + '"><h4 style="margin:0 0 6px">Package 2 of 3: Audiobook</h4>'
      + '<p class="lib-meta">The whole audiobook in one file.</p>'
      + (DATA.audiobook && DATA.audiobook.full && DATA.audiobook.full.download
          ? '<a class="lib-btn" href="' + safeUrl(DATA.audiobook.full.download) + '">Download full audiobook' + (DATA.audiobook.full.size_mb ? " (" + esc(DATA.audiobook.full.size_mb) + " MB)" : "") + '</a>'
          : '<span class="lib-meta">Tap "Refresh my links" below if this download is missing.</span>')
      + '</div>';
    h += '<div style="' + pk + '"><h4 style="margin:0 0 6px">Package 3 of 3: Companion-course files (' + lessons.length + ' videos + ' + lessons.length + ' worksheets)</h4>'
      + '<p class="lib-meta">Download each video and its worksheet. Tip: on a phone, use a computer for these downloads if you can, so the files are easy to attach to Muse.</p>';
    lessons.forEach(function (l) {
      var nn = String(l.n).padStart(2, "0");
      h += '<div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center;border-top:1px solid #eef3fa;padding:8px 0"><span style="flex:1 1 220px;font-weight:700">Lesson ' + esc(l.n) + ": " + esc(l.title) + '</span>'
        + (l.play ? '<a class="lib-btn lib-video-dl" style="margin:0" href="' + safeUrl(l.play) + '" download="FLIP-Method-Companion-Course-Lesson-' + esc(nn) + '.mp4" data-filename="FLIP-Method-Companion-Course-Lesson-' + esc(nn) + '.mp4">Download video</a>' : "")
        + (l.sheet ? '<a class="lib-btn secondary" style="margin:0" href="' + safeUrl(l.sheet) + '" download="FLIP-Method-Companion-Course-Lesson-' + esc(nn) + '-Worksheet.pdf">Download worksheet (PDF)</a>' : "")
        + '</div>';
    });
    h += '</div>'
      + '<p class="lib-meta" style="margin:10px 0 0">Done? You should have ' + (2 + lessons.length * 2) + ' files in your folder: 1 clean master PDF, 1 audiobook, ' + lessons.length + ' videos, and ' + lessons.length + ' worksheets. Then go to Lesson 3.9.</p>'
      + '</section>';

    h += '<div class="lib-cards">'
      + '<div class="lib-card"><img class="lib-cover" src="/assets/flip-method-cover.svg" alt="The FLIP Method book cover" width="640" height="874"><h3>The FLIP Method - eBook</h3>'
      + "<p><strong>Original reading copy.</strong> For reading only, do not upload or build your book from this file (contains the original edition's personal QR codes); always use the Clean Master PDF above.</p>"
      + '<a class="lib-btn" target="_blank" rel="noopener" href="' + safeUrl(DATA.ebook && DATA.ebook.view) + '">Read online</a>'
      + '<a class="lib-btn secondary" href="' + safeUrl(DATA.ebook && DATA.ebook.download) + '">Download PDF</a></div>'
      + '<div class="lib-card"><div class="lib-ic">🎧</div><h3>The FLIP Method - Audiobook</h3>'
      + "<p>" + chapters.length + " chapters · " + esc(fmtTime(totalAudio)) + " total. Listen here, chapter by chapter, or download the whole audiobook.</p>"
      + '<a class="lib-btn" href="#lib-audiobook">Listen now</a>'
      + (DATA.audiobook && DATA.audiobook.full && DATA.audiobook.full.download
          ? '<a class="lib-btn secondary" href="' + safeUrl(DATA.audiobook.full.download) + '">Download full audiobook'
            + (DATA.audiobook.full.size_mb ? " (" + esc(DATA.audiobook.full.size_mb) + " MB)" : "") + "</a>" : "")
      + "</div>"
      + '<div class="lib-card"><div class="lib-ic">🎬</div><h3>The FLIP Method - Companion Course</h3>'
      + "<p>" + lessons.length + " video lessons with a one-page worksheet each: the course your buyers can add after the book. Download every video and worksheet below to give to Muse (Lesson 3.9).</p>"
      + '<a class="lib-btn" href="#lib-companion">Watch or download lessons</a></div>'
      + "</div>";

    /* Clean clone master (setup asset, member-only) */
    if (DATA.clone_master && DATA.clone_master.download) {
      h += '<section class="lib-section" id="lib-clone-master"><h2>🧩 Your clean master for setup</h2>'
        + '<p class="lib-sub">This is the clone master your system is built from, included in your product library for setup. '
        + "It is the same book with <strong>no QR codes and no printed web addresses</strong>: each of the "
        + esc(DATA.clone_master.qr_slots || 19) + " Scan callouts has a blank square where <strong>your</strong> QR code goes. "
        + "Download it and give it to your Muse with the master prompt (Lesson 3.9) and your partner link. "
        + "Muse places your code in every blank square, verifies all of them, and installs your finished edition in your delivery. "
        + "Your personal reading copy above is for reading only (do not upload or build from it because it contains the original edition's personal QR codes); never deliver this clean master itself to your buyers before Muse adds your QR code.</p>"
        + '<a class="lib-btn" href="' + safeUrl(DATA.clone_master.download) + '">Download clean master PDF'
        + (DATA.clone_master.pages ? " (" + esc(DATA.clone_master.pages) + " pages)" : "") + "</a></section>";
    }

    /* Audiobook */
    h += '<section class="lib-section" id="lib-audiobook"><h2>🎧 The FLIP Method - Audiobook</h2>'
      + '<p class="lib-sub">Press play on any chapter. We remember where you left off on this device.</p>';
    if (resume && resume.n && chapters.some(function (c) { return c.n === resume.n; })) {
      var rc = chapters.filter(function (c) { return c.n === resume.n; })[0];
      h += '<div class="lib-resume"><strong>Pick up where you left off:</strong> Chapter ' + esc(rc.n)
        + ": " + esc(rc.title) + (resume.time > 5 ? " at " + esc(fmtTime(resume.time)) : "")
        + '<br><button type="button" class="lib-btn" id="lib-resume-btn" style="margin-top:10px">▶ Resume listening</button></div>';
    }
    chapters.forEach(function (c) {
      h += '<div class="lib-row" id="lib-ch-' + esc(c.n) + '"><h4>Chapter ' + esc(c.n) + ": " + esc(c.title) + "</h4>"
        + '<p class="lib-meta">' + esc(fmtTime(c.seconds)) + "</p>"
        + '<audio controls preload="none" data-chapter="' + esc(c.n) + '" src="' + safeUrl(c.play) + '"></audio>'
        + (c.download ? '<a class="lib-dl" href="' + safeUrl(c.download) + '">Download this chapter</a>' : "")
        + "</div>";
    });
    h += "</section>";

    /* Companion course */
    h += '<section class="lib-section" id="lib-companion"><h2>🎬 The FLIP Method - Companion Course</h2>'
      + '<p class="lib-sub">' + watchedCount + " of " + lessons.length
      + " lessons watched on this device. Each lesson follows part of the book: read a chapter, then watch its lesson.</p>"
      + '<p class="lib-sub"><strong>Setting up your funnel?</strong> Lesson 3.9 asks you to give Muse the companion-course files. '
      + 'Use <strong>Download video</strong> and <strong>Download worksheet (PDF)</strong> under each lesson, save them to one folder, and attach that folder\'s files to Muse with the master prompt.</p>';
    lessons.forEach(function (l) {
      h += '<div class="lib-row"><h4>Lesson ' + esc(l.n) + ": " + esc(l.title) + "</h4>"
        + (l.goes_with ? '<p class="lib-meta">Goes with ' + esc(l.goes_with) + "</p>" : "")
        + '<video controls playsinline preload="none" data-lesson="' + esc(l.n) + '" src="' + safeUrl(l.play) + '"></video>'
        + '<p style="margin:4px 0 8px">'
        + (l.play ? '<a class="lib-btn lib-video-dl" href="' + safeUrl(l.play) + '" download="FLIP-Method-Companion-Course-Lesson-' + esc(String(l.n).padStart(2, "0")) + '.mp4" data-filename="FLIP-Method-Companion-Course-Lesson-' + esc(String(l.n).padStart(2, "0")) + '.mp4">Download video</a>' : "")
        + (l.sheet ? '<a class="lib-btn secondary" href="' + safeUrl(l.sheet) + '" download="FLIP-Method-Companion-Course-Lesson-' + esc(String(l.n).padStart(2, "0")) + '-Worksheet.pdf">Download worksheet (PDF)</a>' : "")
        + "</p>"
        + '<label class="lib-watched"><input type="checkbox" data-watched="' + esc(l.n) + '"'
        + (watched[l.n] ? " checked" : "") + "> I watched this lesson</label></div>";
    });
    h += "</section>";

    h += '<p class="fine" style="margin-top:24px">Certified members have full rights to install and resell these products on their own funnel. Please don\'t post the raw files or links publicly. '
      + "Links refresh for security; if one stops working, tap below for fresh links.</p>"
      + '<p><button type="button" class="secondary" id="lib-refresh">Refresh my links</button></p>';

    p.innerHTML = shellHtml(h);
    wireBack();
    wirePlayers();
    p.querySelectorAll('a[href^="#lib-"]').forEach(function (a) {
      a.addEventListener("click", function (e) {
        e.preventDefault();
        var target = p.querySelector(a.getAttribute("href"));
        if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
      });
    });
    p.querySelectorAll("a.lib-video-dl").forEach(function (a) {
      a.addEventListener("click", function (e) {
        if (!window.fetch || !window.URL || !URL.createObjectURL) return; // fall back to the direct link
        e.preventDefault();
        var label = a.textContent;
        a.textContent = "Preparing download…";
        fetch(a.href).then(function (r) {
          if (!r.ok) throw new Error("download failed");
          return r.blob();
        }).then(function (blob) {
          var url = URL.createObjectURL(blob);
          var t = document.createElement("a");
          t.href = url;
          t.download = a.getAttribute("data-filename") || "companion-course-lesson.mp4";
          document.body.appendChild(t);
          t.click();
          t.remove();
          setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
          a.textContent = "Downloaded ✓";
          setTimeout(function () { a.textContent = label; }, 4000);
        }).catch(function () {
          a.textContent = label;
          window.open(a.href, "_blank", "noopener");
        });
      });
    });
    var refresh = document.getElementById("lib-refresh");
    if (refresh) refresh.onclick = function () { openLibrary(true); };
    var resumeBtn = document.getElementById("lib-resume-btn");
    if (resumeBtn) resumeBtn.onclick = function () {
      var audio = p.querySelector('audio[data-chapter="' + resume.n + '"]');
      if (!audio) return;
      audio.scrollIntoView({ behavior: "smooth", block: "center" });
      var seek = function () {
        if (resume.time > 5 && resume.time < (audio.duration || Infinity)) {
          try { audio.currentTime = resume.time; } catch (e) { /* metadata not ready */ }
        }
        audio.play().catch(function () { /* member can press play */ });
      };
      if (audio.readyState >= 1) seek();
      else audio.addEventListener("loadedmetadata", seek, { once: true });
      audio.load();
    };
  }

  function wirePlayers() {
    var p = pane(); if (!p) return;
    var media = p.querySelectorAll("audio, video");
    media.forEach(function (el) {
      el.addEventListener("play", function () {
        media.forEach(function (other) { if (other !== el && !other.paused) other.pause(); });
      });
    });
    p.querySelectorAll("audio[data-chapter]").forEach(function (audio) {
      var lastSave = 0;
      var save = function () {
        writeStore("audio", { n: Number(audio.getAttribute("data-chapter")), time: Math.floor(audio.currentTime || 0) });
      };
      audio.addEventListener("timeupdate", function () {
        if (Date.now() - lastSave > 5000) { lastSave = Date.now(); save(); }
      });
      audio.addEventListener("pause", save);
      audio.addEventListener("ended", function () {
        var next = p.querySelector('audio[data-chapter="' + (Number(audio.getAttribute("data-chapter")) + 1) + '"]');
        if (next) {
          writeStore("audio", { n: Number(next.getAttribute("data-chapter")), time: 0 });
          next.scrollIntoView({ behavior: "smooth", block: "center" });
          next.play().catch(function () { /* member can press play */ });
        }
      });
    });
    p.querySelectorAll("video[data-lesson]").forEach(function (video) {
      video.addEventListener("ended", function () {
        var box = p.querySelector('input[data-watched="' + video.getAttribute("data-lesson") + '"]');
        if (box && !box.checked) { box.checked = true; box.dispatchEvent(new Event("change")); }
      });
    });
    p.querySelectorAll("input[data-watched]").forEach(function (box) {
      box.addEventListener("change", function () {
        var watched = readStore("companion_watched", {});
        if (box.checked) watched[box.getAttribute("data-watched")] = true;
        else delete watched[box.getAttribute("data-watched")];
        writeStore("companion_watched", watched);
      });
    });
  }

  function wireBack() {
    var b = document.getElementById("lib-back");
    if (b) b.onclick = backToTraining;
  }
  function backToTraining() {
    OPEN = false;
    setNavActive(false);
    if (location.hash === "#library") history.replaceState(null, "", location.pathname + location.search);
    var active = document.querySelector(".les-btn.active") || document.querySelector(".les-btn");
    if (active) active.click();
    window.scrollTo(0, 0);
  }

  async function openLibrary(force) {
    OPEN = true;
    setNavActive(true);
    var side = document.getElementById("side");
    if (side) side.classList.remove("show");
    if (location.hash !== "#library") history.replaceState(null, "", location.pathname + location.search + "#library");
    if (!force && fresh()) { renderLibrary(); window.scrollTo(0, 0); return; }
    renderLoading();
    try {
      await fetchLibrary(false);
      if (OPEN) { renderLibrary(); window.scrollTo(0, 0); }
    } catch (e) {
      if (OPEN) renderError(e && e.message ? e.message : "Please try again.");
    }
  }

  /* ---- sidebar entry point ---- */
  function setNavActive(on) {
    var nav = document.getElementById("mfm-library-nav");
    if (nav) nav.classList.toggle("active", !!on);
  }
  function installNav() {
    var head = document.querySelector(".side-head");
    if (!head || document.getElementById("mfm-library-nav")) return false;
    injectStyles();
    var nav = document.createElement("div");
    nav.className = "lib-nav";
    nav.id = "mfm-library-nav";
    nav.innerHTML = "<h3>📚 Your Product Library</h3>"
      + '<div style="display:inline-block;margin:4px 0 6px;padding:3px 9px;border-radius:999px;background:#fef3c7;color:#92400e;font-size:11.5px;font-weight:700;letter-spacing:.01em">Book, Audiobook &amp; Companion Course (personal use)</div>'
      + "<p>Instant personal-use access to The FLIP Method eBook, Audiobook, and Companion Course, plus your Clean Master PDF for setup. Included with your membership.</p>"
      + '<button type="button" id="mfm-library-open">Open my library →</button>';
    head.insertAdjacentElement("afterend", nav);
    nav.querySelector("#mfm-library-open").onclick = function () { openLibrary(false); };
    if (location.hash === "#library" && !AUTO_OPENED) {
      AUTO_OPENED = true;
      openLibrary(false);
    }
    return true;
  }

  /* Leaving for a lesson clears the library state; the lesson pane itself is
     re-rendered by the course app's own click handler. */
  document.addEventListener("click", function (e) {
    if (OPEN && e.target.closest && e.target.closest(".les-btn")) {
      OPEN = false;
      setNavActive(false);
      if (location.hash === "#library") history.replaceState(null, "", location.pathname + location.search);
    }
  }, true);

  var observer = new MutationObserver(function () { installNav(); });
  function start() {
    var course = document.getElementById("course");
    if (course) observer.observe(course, { childList: true, subtree: true });
    installNav();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();

  window.MFMLibrary = { open: function () { return openLibrary(false); } };
})();
