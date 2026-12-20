/* About page interactions (portfolio style): hero typer, count-up stats, scroll reveals, cursor glow + keycap parallax,
   word-by-word statement, marquee that reacts to scroll, rows with a cursor-following preview, spotlight cards,
   journey progress line. No dependencies. Everything is skipped or simplified for prefers-reduced-motion. */
(function () {
  "use strict";
  var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var fine = window.matchMedia && matchMedia("(hover:hover) and (pointer:fine)").matches;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return [].slice.call((r || document).querySelectorAll(s)); };
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  var root = $(".abx");
  if (!root) return;

  /* 1 · hero typer: click it, then type the phrase ------------------------ */
  (function () {
    var box = $("#abTyper"), out = $("#abTyperText"), wpmEl = $("#abWpm"), accEl = $("#abAcc");
    if (!box || !out) return;
    var phrases = ["fast fingers, calm mind.", "every key has a story.", "practice small, race big."];
    var pi = 0, text = "", pos = 0, typed = 0, wrong = 0, start = 0, spans = [], busy = false;
    function load() {
      text = phrases[pi % phrases.length]; pos = 0; typed = 0; wrong = 0; start = 0; busy = false;
      out.textContent = "";
      spans = text.split("").map(function (ch) { var s = document.createElement("span"); s.textContent = ch; out.appendChild(s); return s; });
      spans[0].className = "cur"; wpmEl.textContent = "0"; accEl.textContent = "100%";
    }
    function stats() {
      var mins = (Date.now() - start) / 60000;
      wpmEl.textContent = mins > 0 ? Math.round((pos / 5) / mins) : 0;
      accEl.textContent = typed ? Math.round(100 * (typed - wrong) / typed) + "%" : "100%";
    }
    box.addEventListener("focus", function () { box.classList.add("on"); });
    box.addEventListener("blur", function () { box.classList.remove("on"); });
    box.addEventListener("click", function () { box.focus(); });
    box.addEventListener("keydown", function (e) {
      if (e.ctrlKey || e.metaKey || e.altKey || busy) return;
      if (e.key === "Backspace") { e.preventDefault(); if (pos > 0) { spans[pos].className = ""; pos--; spans[pos].className = "cur"; } return; }
      if (e.key.length !== 1) return;
      e.preventDefault();
      if (!start) start = Date.now();
      typed++;
      var ok = e.key === text.charAt(pos);
      if (!ok) wrong++;
      spans[pos].className = ok ? "ok" : "bad";
      pos++;
      if (pos >= text.length) { stats(); pi++; busy = true; setTimeout(load, 1400); return; }
      spans[pos].className = "cur"; stats();
    });
    load();
  })();

  /* 2 · scroll reveals + count-up ------------------------------------------ */
  function tag(sel, step) {
    $$(sel).forEach(function (el, i) { el.setAttribute("data-rv", ""); el.style.setProperty("--rd", Math.min(i, 6) * (step || 70) + "ms"); });
  }
  tag(".abx-kicker, .abx-lead, .abx-typer, .abx-cta", 90);
  tag(".abx-stats > div", 90);
  tag(".abx-head, .abx-small, .abx-eyebrow, .abx-end-sub, .abx-names", 0);
  tag(".abx-rows li", 70);
  tag(".abx-card", 80);
  tag(".abx-trio article", 90);
  tag(".abx-chips li", 60);
  tag(".abx-stack, .abx-end h2, .abx-end .abx-cta", 0);
  function countUp(el) {
    var to = parseFloat(el.getAttribute("data-count")), t0 = performance.now();
    if (!(to > 0) || reduce) return;
    (function step(now) {
      var t = clamp((now - t0) / 1300, 0, 1);
      el.textContent = Math.round(to * (1 - Math.pow(1 - t, 4)));
      if (t < 1) requestAnimationFrame(step); else el.textContent = String(to);
    })(t0);
  }
  var io = new IntersectionObserver(function (en) {
    en.forEach(function (x) {
      if (!x.isIntersecting) return;
      x.target.classList.add("in");
      $$("[data-count]", x.target).forEach(countUp);
      io.unobserve(x.target);
    });
  }, { threshold: .12, rootMargin: "0px 0px -6% 0px" });
  $$("[data-rv]").forEach(function (el) { io.observe(el); });
  setTimeout(function () { $$("[data-rv]:not(.in)").forEach(function (el) { var r = el.getBoundingClientRect(); if (r.top < innerHeight) el.classList.add("in"); }); }, 2500);

  /* 3 · cursor glow + keycap parallax --------------------------------------- */
  if (fine && !reduce) {
    var mx = 0, my = 0, kx = 0, ky = 0, kt = 0, kraf = 0, keys = $$(".abx-key");
    addEventListener("pointermove", function (e) {
      root.classList.add("has-mouse");
      root.style.setProperty("--mx", e.clientX + "px"); root.style.setProperty("--my", e.clientY + "px");
      mx = (e.clientX / innerWidth - .5) * 2; my = (e.clientY / innerHeight - .5) * 2;
      if (!kraf) kraf = requestAnimationFrame(function s() {
        kx += (mx - kx) * .08; ky += (my - ky) * .08;
        keys.forEach(function (k) { k.style.setProperty("--px", (kx * 38).toFixed(1)); k.style.setProperty("--py", (ky * 38).toFixed(1)); });
        kraf = Math.abs(mx - kx) + Math.abs(my - ky) > .003 ? requestAnimationFrame(s) : 0;
      });
    }, { passive: true });
    document.addEventListener("pointerleave", function () { root.classList.remove("has-mouse"); });
  }

  /* 4 · statement: words light up as you scroll ----------------------------- */
  var stmt = $("#abxStatement"), words = [];
  if (stmt) {
    stmt.innerHTML = stmt.textContent.trim().split(/\s+/).map(function (w) { return '<span class="w">' + w.replace(/[&<>]/g, "") + "</span>"; }).join(" ");
    words = $$(".w", stmt);
    if (reduce) words.forEach(function (w) { w.style.setProperty("--p", 1); });
  }

  /* 5 · marquee: drifts on its own, speeds up and reverses with the scroll ---- */
  var mq = $(".abx-marq"), track = $(".abx-marq-track"), pos = 0, dir = 1, sv = 0, vel = 0, lastY = scrollY, vis = false, unit = 0, copies = 1;
  if (mq && track && !reduce) {
    var base = track.innerHTML;
    while (track.scrollWidth < innerWidth * 2.6 && copies < 10) { track.insertAdjacentHTML("beforeend", base); copies++; }
    var measure = function () { unit = track.scrollWidth / copies; };
    measure(); document.fonts && document.fonts.ready.then(measure); addEventListener("resize", measure);
    new IntersectionObserver(function (en) { vis = en[0].isIntersecting; if (vis) requestAnimationFrame(run); }).observe(mq);
    var run = function () {
      if (!vis) return;
      sv += (vel - sv) * .08; vel *= .9; if (Math.abs(sv) > 1.2) dir = sv > 0 ? 1 : -1;
      pos += dir * (.8 + Math.min(Math.abs(sv), 40) * .3);
      pos = ((pos % unit) + unit) % unit;
      track.style.transform = "translate3d(" + (-pos).toFixed(1) + "px,0,0)";
      requestAnimationFrame(run);
    };
  }

  /* 6 · rows: preview image follows the cursor with a little lag and tilt ---- */
  var peek = $("#abPeek"), pimg = peek && $("img", peek), rows = $$(".abx-row");
  if (peek && fine && !reduce) {
    var tx = 0, ty = 0, cx = 0, cy = 0, praf = 0, over = false;
    var draw = function () {
      var dx = tx - cx; cx += dx * .14; cy += (ty - cy) * .14;
      peek.style.transform = "translate3d(" + (cx + 28).toFixed(1) + "px," + (cy - 90).toFixed(1) + "px,0) rotate(" + clamp(dx * .05, -9, 9).toFixed(2) + "deg) scale(" + (over ? 1 : .8) + ")";
      praf = (over || Math.abs(dx) > .5) ? requestAnimationFrame(draw) : 0;
    };
    rows.forEach(function (r) {
      r.addEventListener("pointerenter", function (e) {
        pimg.src = r.getAttribute("data-img"); tx = cx = e.clientX; ty = cy = e.clientY; over = true; peek.classList.add("on"); if (!praf) praf = requestAnimationFrame(draw);
      });
      r.addEventListener("pointermove", function (e) { tx = e.clientX; ty = e.clientY; });
      r.addEventListener("pointerleave", function () { over = false; peek.classList.remove("on"); });
    });
  }

  /* 7 · spotlight cards ----------------------------------------------------- */
  $$(".abx-card").forEach(function (c) {
    c.addEventListener("pointermove", function (e) {
      var r = c.getBoundingClientRect();
      c.style.setProperty("--cx", (e.clientX - r.left) + "px"); c.style.setProperty("--cy", (e.clientY - r.top) + "px");
    });
  });

  /* 8 · journey: progress line + the step nearest the middle of the screen --- */
  var tl = $("#abTimeline"), steps = $$(".abx-step", tl || document);

  /* one scroll frame for everything scroll-linked */
  var dirty = true;
  function frame() {
    dirty = false;
    var y = scrollY, vh = innerHeight; vel = y - lastY; lastY = y;
    if (words.length && !reduce) {
      var r = stmt.getBoundingClientRect(), p = clamp((vh * .85 - r.top) / (r.height + vh * .4), 0, 1), N = words.length;
      words.forEach(function (w, i) { w.style.setProperty("--p", clamp(p * (N + 4) - i, 0, 3) / 3); });
    }
    if (tl && steps.length) {
      var tr = tl.getBoundingClientRect();
      tl.style.setProperty("--tp", clamp((vh * .55 - tr.top) / tr.height, 0, 1).toFixed(3));
      var best = 0, bd = 1e9;
      steps.forEach(function (s, i) { var b = s.getBoundingClientRect(), d = Math.abs(b.top + b.height / 2 - vh * .55); if (d < bd) { bd = d; best = i; } });
      steps.forEach(function (s, i) { s.classList.toggle("on", reduce ? true : i <= best && tr.top < vh * .6 && (i === best)); });
    }
  }
  addEventListener("scroll", function () { if (!dirty) { dirty = true; requestAnimationFrame(frame); } }, { passive: true });
  addEventListener("resize", function () { dirty = true; requestAnimationFrame(frame); });
  frame();
})();
