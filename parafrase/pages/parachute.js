/* Tombol unduh "parasut": cincin membuka jadi bar progres, panah terbang dengan kanopi, mendarat jadi centang.
   Port ke JS murni dari komponen ParachuteDownloadButton (tanpa React). Beda dari aslinya: progres mengikuti unduhan sungguhan
   (opts.job menerima setProgress(0..1) dan mengembalikan Promise); animasi minimal ~1,6 detik agar tetap terbaca.
   Pakai: Parachute.mount(el, { fileName, fileSize, accent, job, onComplete, onError }) */
(function () {
  "use strict";
  var CX = 240, RING_CY = 250, R = 62, CIRC = 2 * Math.PI * R, BAR_Y = RING_CY + R, LAND_Y = BAR_Y - 28, LAUNCH_Y = LAND_Y - 186, N = 96;
  var RING = [], LINE_X = [], i;
  for (i = 0; i <= N; i++) { var s0 = i / N, a0 = -(s0 - 0.5) * Math.PI * 2 + Math.PI / 2; RING.push([CX + R * Math.cos(a0), RING_CY + R * Math.sin(a0)]); LINE_X.push(CX + (s0 - 0.5) * CIRC); }
  function rail(morph, bow) {
    var d = "";
    for (var k = 0; k <= N; k++) {
      var s = k / N, ly = BAR_Y + bow * Math.cos((s - 0.5) * Math.PI);
      d += (k ? "L" : "M") + (RING[k][0] + (LINE_X[k] - RING[k][0]) * morph).toFixed(2) + " " + (RING[k][1] + (ly - RING[k][1]) * morph).toFixed(2);
    }
    return d;
  }
  var easeOut = function (t) { return 1 - Math.pow(1 - t, 3); };
  var easeInOut = function (t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
  var lerp = function (a, b, t) { return a + (b - a) * t; };
  var clamp = function (v) { return v < 0 ? 0 : v > 1 ? 1 : v; };
  var STIFF = 170, DAMP = 2 * Math.sqrt(STIFF), MIN_MS = 1600;
  var uid = 0;

  function idle() { return { morph: 0, bow: 0, bowV: 0, fill: 1, rigY: RING_CY, sway: 0, arrowRot: 180, arrowScale: 1, arrowOpacity: 1, canopyS: 0, canopyLift: 0, canopyOpacity: 0, checkDraw: 0 }; }

  var CSS = ".pd-root{--pd-accent:#ff8a3d;--pd-text:var(--text,#fafafa);--pd-muted:var(--muted,#a1a1aa);--pd-dim:var(--border,#26262b);--pd-focus:#ffb37a;--pd-glow:.38;--pd-ease:cubic-bezier(.22,1,.36,1);--pd-soft:cubic-bezier(.4,0,.2,1);display:flex;flex-direction:column;align-items:center;position:relative;color:var(--pd-text)}"
    + ".pd-box{position:relative;width:min(var(--pd-size,260px),86vw);aspect-ratio:1}.pd-svg{position:absolute;inset:0;display:block;width:100%;height:100%;overflow:visible;pointer-events:none}"
    + ".pd-hov{transform-box:view-box;transform-origin:240px 250px;transition:transform .4s var(--pd-ease)}.pd-rail{stroke-linecap:round;stroke-linejoin:round;stroke-width:5}.pd-track{stroke:var(--pd-dim)}"
    + ".pd-fill{stroke:var(--pd-accent);stroke-dasharray:1 1;stroke-dashoffset:0;filter:drop-shadow(0 0 7px color-mix(in srgb,var(--pd-accent) calc(var(--pd-glow)*100%),transparent))}"
    + ".pd-arrow,.pd-dome{fill:var(--pd-accent)}.pd-arrow,.pd-canopy,.pd-check{filter:drop-shadow(0 0 8px color-mix(in srgb,var(--pd-accent) calc(var(--pd-glow)*100%),transparent))}"
    + ".pd-lines{stroke:var(--pd-accent);stroke-width:2.4;stroke-linecap:round}.pd-check{stroke:var(--pd-accent);stroke-width:9;stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:1 1;stroke-dashoffset:1;opacity:0}"
    + ".pd-btn{position:absolute;z-index:1;left:50%;top:52.08%;width:30%;aspect-ratio:1;transform:translate(-50%,-50%);border:0;border-radius:50%;background:transparent;padding:0;cursor:pointer;-webkit-tap-highlight-color:transparent;outline:none;transition:top .4s var(--pd-ease),width .4s var(--pd-ease)}"
    + ".pd-btn:focus-visible{box-shadow:0 0 0 2px transparent,0 0 0 4px var(--pd-focus)}"
    + ".pd-root[data-state=idle] .pd-btn:hover~.pd-svg .pd-hov,.pd-root[data-state=idle] .pd-btn:focus-visible~.pd-svg .pd-hov{transform:scale(1.04)}.pd-root[data-state=idle] .pd-btn:active~.pd-svg .pd-hov{transform:scale(.97);transition-duration:.15s}"
    + ".pd-root[data-state=downloading] .pd-btn,.pd-root[data-state=landing] .pd-btn{cursor:default}.pd-root[data-state=complete] .pd-btn{top:55%;width:24%}"
    + ".pd-pct,.pd-state{position:absolute;left:0;right:0;margin:0;text-align:center;pointer-events:none}.pd-pct{top:73%;font:500 clamp(10px,3vw,13px) ui-monospace,SFMono-Regular,Menlo,monospace;letter-spacing:.06em;font-variant-numeric:tabular-nums;color:var(--pd-muted);opacity:0;transition:opacity .35s var(--pd-soft)}"
    + ".pd-root[data-state=downloading] .pd-pct,.pd-root[data-state=landing] .pd-pct,.pd-root[data-state=complete] .pd-pct{opacity:1}"
    + ".pd-state{top:37%;font-size:clamp(10px,3vw,13px);font-weight:600;letter-spacing:.13em;text-transform:uppercase;color:var(--pd-muted);opacity:0;transform:translateY(6px);transition:opacity .4s var(--pd-soft),transform .4s var(--pd-ease)}.pd-root[data-state=complete] .pd-state{opacity:1;transform:none}"
    + ".pd-file{margin:2px 0 0;display:flex;gap:10px;align-items:baseline;justify-content:center;font:12px ui-monospace,SFMono-Regular,Menlo,monospace;letter-spacing:.04em;color:var(--pd-muted);text-align:center;max-width:var(--pd-size,260px);word-break:break-word}.pd-size{opacity:.7}"
    + ".pd-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}"
    + "@media(prefers-reduced-motion:reduce){.pd-hov,.pd-btn,.pd-pct,.pd-state{transition-duration:.01ms}.pd-state{transform:none}}";
  function injectCss() { if (document.getElementById("pd-css")) return; var st = document.createElement("style"); st.id = "pd-css"; st.textContent = CSS; document.head.appendChild(st); }

  function mount(host, o) {
    injectCss();
    o = o || {};
    var id = "pd" + (++uid), A = idle(), tweens = [], phase = "idle", raf = 0, last = 0, clock = 0, started = 0, shown = 0, retract = 0, announced = -1;
    var target = 0, jobDone = false, jobFail = false, lastD = "";
    var mq = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };
    host.innerHTML = '<div class="pd-root" data-state="idle"' + (o.accent ? ' style="--pd-accent:' + o.accent + '"' : "") + '><p class="pd-sr" role="status" aria-live="polite"></p><div class="pd-box">'
      + '<button type="button" class="pd-btn" aria-describedby="' + id + '"></button>'
      + '<svg class="pd-svg" viewBox="0 0 480 480" aria-hidden="true"><g class="pd-hov"><path class="pd-rail pd-track" fill="none"/><path class="pd-rail pd-fill" fill="none" pathLength="1"/>'
      + '<g class="pd-rig" transform="translate(240 250)"><g class="pd-canopy" style="opacity:0"><path class="pd-dome" d="M -27 -60 A 27 21 0 0 1 27 -60 Z"/><path class="pd-lines" fill="none" d="M -27 -60 L 0 -30 M -9 -60 L 0 -30 M 9 -60 L 0 -30 M 27 -60 L 0 -30"/></g>'
      + '<path class="pd-arrow" transform="rotate(180)" d="M -9 28 H 9 V -2 H 21 L 0 -28 L -21 -2 H -9 Z"/><path class="pd-check" fill="none" pathLength="1" d="M -22 -18 L -7 -2 L 23 -35"/></g></g></svg>'
      + '<p class="pd-state" aria-hidden="true">Selesai</p><p class="pd-pct" aria-hidden="true"></p></div>'
      + '<p class="pd-file" id="' + id + '"><span></span>' + (o.fileSize ? '<span class="pd-size"></span>' : "") + "</p></div>";
    var q = function (s) { return host.querySelector(s); };
    var root = q(".pd-root"), btn = q(".pd-btn"), track = q(".pd-track"), fill = q(".pd-fill"), rig = q(".pd-rig"), canopy = q(".pd-canopy"), arrow = q(".pd-arrow"), check = q(".pd-check"), pct = q(".pd-pct"), live = q(".pd-sr"), fileEl = q(".pd-file");
    if (o.size) root.style.setProperty("--pd-size", o.size);
    fileEl.children[0].textContent = o.fileName || "";
    if (o.fileSize) fileEl.children[1].textContent = o.fileSize;
    var label = function (t) { btn.setAttribute("aria-label", t + (o.fileName ? " " + o.fileName : "")); };
    label("Unduh");

    function go(p) { phase = p; root.setAttribute("data-state", p); }
    function say(t) { live.textContent = t; }
    function tween(t) { t.t = 0; t.delay = t.delay || 0; t.ease = t.ease || easeOut; tweens.push(t); }

    function render() {
      var d = rail(A.morph, A.bow);
      if (d !== lastD) { track.setAttribute("d", d); fill.setAttribute("d", d); lastD = d; }
      fill.style.strokeDashoffset = String(1 - clamp(A.fill));
      rig.setAttribute("transform", "translate(" + CX + " " + A.rigY.toFixed(2) + ") rotate(" + A.sway.toFixed(2) + " 0 -60)");
      arrow.setAttribute("transform", "rotate(" + A.arrowRot.toFixed(2) + ") scale(" + A.arrowScale.toFixed(3) + ")");
      arrow.style.opacity = String(A.arrowOpacity);
      canopy.setAttribute("transform", "translate(0 " + (-30 + A.canopyLift).toFixed(2) + ") scale(" + A.canopyS.toFixed(3) + ") translate(0 30)");
      canopy.style.opacity = String(A.canopyOpacity);
      check.style.strokeDashoffset = String(1 - A.checkDraw);
      check.style.opacity = A.checkDraw > 0 ? "1" : "0";
    }
    function paint(p) {
      var pc = Math.round(p * 100); pct.textContent = pc + "%";
      var mile = Math.floor(pc / 25);
      if (mile > announced && pc < 100) { announced = mile; if (mile > 0) say(mile * 25 + "% terunduh"); }
    }

    function frame(now) {
      var dt = Math.min((now - last) / 1000, 1 / 24) || 0; last = now; clock += dt;
      for (var k = tweens.length - 1; k >= 0; k--) {
        var tw = tweens[k];
        if (tw.delay > 0) { tw.delay -= dt; continue; }
        tw.t = Math.min(tw.t + dt / tw.dur, 1); tw.set(lerp(tw.from, tw.to, tw.ease(tw.t)));
        if (tw.t >= 1) { tweens.splice(k, 1); if (tw.done) tw.done(); }
      }
      A.bowV += (-STIFF * A.bow - DAMP * A.bowV) * dt; A.bow += A.bowV * dt;
      if (Math.abs(A.bow) < 0.01 && Math.abs(A.bowV) < 0.05) { A.bow = 0; A.bowV = 0; }
      if (phase === "downloading") {
        var elapsed = Math.max(0, now - started);
        /* tidak boleh sampai 100% sebelum unduhan benar-benar selesai dan animasi minimal sudah berjalan */
        var tgt = jobDone ? Math.min(1, elapsed / MIN_MS) : Math.min(target, 0.97, elapsed / MIN_MS);
        if (jobDone && elapsed >= MIN_MS) tgt = 1;
        shown += (tgt - shown) * (1 - Math.exp(-dt * 9));
        if (tgt >= 1 && shown > 0.996) shown = 1;
        var p = clamp(shown);
        A.fill = Math.max(retract, p);
        var flightY = lerp(LAUNCH_Y, LAND_Y, p), riseT = clamp(elapsed / 560);
        A.rigY = riseT < 1 ? lerp(RING_CY, flightY, easeOut(riseT)) : flightY;
        A.sway = Math.sin((clock * Math.PI * 2) / 2.8) * 3.2 * (1 - p);
        paint(p);
        if (p >= 1) land();
      }
      render();
      if (phase !== "downloading" && !tweens.length && A.bow === 0 && A.bowV === 0) { raf = 0; return; }
      raf = requestAnimationFrame(frame);
    }
    function kick() { if (raf) return; last = performance.now(); raf = requestAnimationFrame(frame); }

    function start() {
      tweens = []; A = idle(); shown = 0; announced = 0; target = 0; jobDone = false; jobFail = false; started = performance.now();
      pct.textContent = "0%"; go("downloading"); label("Mengunduh"); say("Mengunduh " + (o.fileName || ""));
      if (mq.matches) { A.morph = 1; A.fill = 0; retract = 0; A.arrowOpacity = 0; A.canopyOpacity = 0; }
      else {
        retract = 1;
        tween({ from: 1, to: 0, dur: 0.3, ease: easeInOut, set: function (v) { retract = v; } });
        tween({ from: 0, to: 1, dur: 0.3, ease: easeInOut, set: function (v) { A.morph = v; }, done: function () { A.bowV = -380; } });
        tween({ from: 180, to: 360, dur: 0.5, set: function (v) { A.arrowRot = v; } });
        tween({ from: 0, to: 1, dur: 0.45, delay: 0.22, set: function (v) { A.canopyS = v; A.canopyOpacity = Math.min(1, v * 2.2); } });
      }
      kick();
      var run;
      try { run = o.job ? o.job(function (f) { target = clamp(f); }) : Promise.resolve(); } catch (e) { run = Promise.reject(e); }
      Promise.resolve(run).then(function () { jobDone = true; target = 1; }, function (e) { jobFail = true; fail(e); });
    }
    function fail(e) {
      tweens = []; A = idle(); go("idle"); label("Unduh"); pct.textContent = ""; render(); say("Unduhan gagal");
      if (o.onError) o.onError(e);
    }
    function land() {
      go("landing"); tweens = []; shown = 1; A.fill = 1; A.rigY = LAND_Y; A.sway = 0; paint(1);
      var finish = function () { go("complete"); label("Unduh lagi"); say((o.fileName || "File") + " terunduh"); if (o.onComplete) o.onComplete(); };
      if (mq.matches) { A.checkDraw = 1; finish(); return; }
      A.bowV = 260;
      tween({ from: A.canopyS, to: 0.2, dur: 0.34, set: function (v) { A.canopyS = v; } });
      tween({ from: 1, to: 0, dur: 0.3, set: function (v) { A.canopyOpacity = v; } });
      tween({ from: 0, to: -18, dur: 0.34, set: function (v) { A.canopyLift = v; } });
      tween({ from: 1, to: 0.4, dur: 0.32, delay: 0.05, set: function (v) { A.arrowScale = v; } });
      tween({ from: 1, to: 0, dur: 0.26, delay: 0.08, set: function (v) { A.arrowOpacity = v; } });
      tween({ from: 0, to: 1, dur: 0.46, delay: 0.18, set: function (v) { A.checkDraw = v; }, done: finish });
      kick();
    }
    function again() {
      go("rewind"); say("");
      if (mq.matches) { start(); return; }
      tweens = []; A.rigY = RING_CY; A.arrowRot = 180; A.arrowScale = 0.7; A.arrowOpacity = 0; A.canopyS = 0; A.canopyLift = 0;
      tween({ from: A.checkDraw, to: 0, dur: 0.22, set: function (v) { A.checkDraw = v; } });
      tween({ from: 1, to: 0, dur: 0.42, ease: easeInOut, set: function (v) { A.morph = v; } });
      tween({ from: 0.7, to: 1, dur: 0.34, delay: 0.16, set: function (v) { A.arrowScale = v; } });
      tween({ from: 0, to: 1, dur: 0.3, delay: 0.16, set: function (v) { A.arrowOpacity = v; }, done: start });
      kick();
    }
    btn.addEventListener("click", function () { if (phase === "idle") start(); else if (phase === "complete") again(); });
    render();
    return { destroy: function () { if (raf) cancelAnimationFrame(raf); raf = 0; host.innerHTML = ""; } };
  }

  /* unduh sungguhan dengan progres: dipakai sebagai opts.job. Menyimpan berkas lewat tautan sementara. */
  function download(url, fallbackName) {
    return function (setProgress) {
      return fetch(url, { credentials: "same-origin" }).then(function (r) {
        if (!r.ok) return r.json().catch(function () { return {}; }).then(function (j) { throw new Error(j.error || "Unduhan gagal."); });
        var total = +r.headers.get("Content-Length") || 0, cd = r.headers.get("Content-Disposition") || "", m = cd.match(/filename\*=UTF-8''([^;]+)|filename="?([^";]+)"?/i);
        var name = m ? decodeURIComponent(m[1] || m[2]) : fallbackName || "kisi-kisi", chunks = [], got = 0;
        if (!r.body || !r.body.getReader) return r.blob().then(function (b) { save(b, name); setProgress(1); });
        var rd = r.body.getReader();
        return (function pump() {
          return rd.read().then(function (x) {
            if (x.done) { save(new Blob(chunks, { type: r.headers.get("Content-Type") || "application/octet-stream" }), name); setProgress(1); return; }
            chunks.push(x.value); got += x.value.length; if (total) setProgress(got / total); else setProgress(Math.min(0.9, got / 3e6));
            return pump();
          });
        })();
      });
    };
  }
  function save(blob, name) {
    var u = URL.createObjectURL(blob), a = document.createElement("a");
    a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 4000);
  }
  window.Parachute = { mount: mount, download: download };
})();
