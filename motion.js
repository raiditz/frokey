/* Frokey motion layer: boot loader, page transitions, split-text, scroll effects, 3D tilt, counters.
   No dependencies. Nothing here touches the typing engines: it only adds classes and transforms around them.
   Respects prefers-reduced-motion (motion-boot.js sets FK.still). */
(function () {
  "use strict";
  var FK = (window.FK = window.FK || {}), root = document.documentElement, still = !!FK.still;
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return [].slice.call((c || document).querySelectorAll(s)); };
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var fine = window.matchMedia && matchMedia("(hover:hover) and (pointer:fine)").matches;
  var entered = false, io = null;

  /* ---------- split text: wraps words (and optionally characters) so they can slide up from a mask ---------- */
  function split(el, mode) {
    if (!el || el.classList.contains("fk-split")) return;
    var label = el.textContent.replace(/\s+/g, " ").trim(), n = 0;
    (function walk(node) {
      [].slice.call(node.childNodes).forEach(function (c) {
        if (c.nodeType === 3) {
          var frag = document.createDocumentFragment();
          c.textContent.split(/(\s+)/).forEach(function (part) {
            if (!part) return;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(" ")); return; }
            var w = document.createElement("span");
            w.className = "fk-w"; w.setAttribute("aria-hidden", "true");
            (mode === "words" ? [part] : Array.from(part)).forEach(function (chr) {
              var s = document.createElement("span");
              s.className = "fk-c"; s.style.setProperty("--i", n++); s.textContent = chr; w.appendChild(s);
            });
            frag.appendChild(w);
          });
          node.replaceChild(frag, c);
        } else if (c.nodeType === 1) walk(c);
      });
    })(el);
    el.setAttribute("aria-label", label);
    el.classList.add("fk-split");
  }

  /* ---------- reveal on scroll ---------- */
  var delayOf = function (el) { return parseInt(el.style.getPropertyValue("--d"), 10) || 0; };
  function reveal(el, i) {
    if (!el.style.getPropertyValue("--d")) el.style.setProperty("--d", Math.min(i, 6) * (FK.quick ? 24 : 80) + "ms");
    var d = delayOf(el);
    if (el.classList.contains("fk-split")) {
      el.classList.add("go");
      var n = el.querySelectorAll(".fk-c").length;
      setTimeout(function () { el.classList.add("done"); }, n * 24 + d + 1400);
    } else {
      el.classList.add("in");
      setTimeout(function () { el.classList.remove("fk-r", "in"); el.style.removeProperty("--d"); }, 1700 + d);
    }
  }
  function watch(el) { if (io) io.observe(el); else pending.push(el); }
  var pending = [];

  function tagReveals() {
    var skip = ".hero3, .tn-home, .tt-stage, .typing-area, .mp-panel, #mpPanel, .practice-panel, #soloTestView, .reveal, .fk-r, .site-footer";
    var sels = [
      ".breadcrumb", ".page-container > .eyebrow", ".page-container > .page-intro", ".page-title-row > div > :not(h1)", ".title-actions",
      ".help-hero > :not(h1)", ".legal-hero > :not(h1)", ".panel", ".metric-card", ".help-step", ".contact-card", ".fz-gcard", ".seo-about", ".help-label", ".legal > h2", ".legal-meta"
    ];
    $$(".fk-r").forEach(watch); // elements already tagged in the HTML (home hero)
    var seen = [];
    $$(sels.join(","), $("main")).forEach(function (el) {
      if (el.matches(".sr-only") || el.closest(skip) || el.querySelector(".tt-stage, .typing-area, .mp-panel, #mpPanel, #soloTestView")) return;
      if (seen.some(function (p) { return p.contains(el); })) return;
      seen.push(el); el.classList.add("fk-r"); watch(el);
    });
    $$("main h1:not(.sr-only), .section-head h2, .story-title, .fin h2, .step h3", document).forEach(function (h) {
      if (h.closest(".tn-home")) return;
      split(h, h.matches("h1") ? "chars" : "words"); watch(h);
    });
  }

  /* ---------- counters (count up once when they scroll into view) ---------- */
  function parseNum(t) {
    t = t.trim();
    if (/[:\/]/.test(t)) return null;
    var m = /^([^\d\-—]*)(\d[\d,]*(?:\.\d+)?)(\D*)$/.exec(t);
    return m ? { pre: m[1], num: m[2], suf: m[3] } : null;
  }
  function countUp(el) {
    if (el.children.length) return;
    var orig = el.textContent, p = parseNum(orig);
    if (!p) return;
    var dec = (p.num.split(".")[1] || "").length, comma = p.num.indexOf(",") > -1, to = parseFloat(p.num.replace(/,/g, ""));
    if (!(to > 0) || to > 1e7) return;
    var t0 = performance.now(), last = orig;
    function fmt(v) {
      var s = v.toFixed(dec);
      if (comma) s = Number(s).toLocaleString("en-US", { minimumFractionDigits: dec, maximumFractionDigits: dec });
      return p.pre + s + p.suf;
    }
    (function step(now) {
      if (el.textContent !== last) return; // the app changed it meanwhile: leave it alone
      var t = clamp((now - t0) / 1100, 0, 1);
      if (t >= 1) { el.textContent = orig; return; }
      last = fmt(to * (1 - Math.pow(1 - t, 4)));
      el.textContent = last;
      requestAnimationFrame(step);
    })(t0);
  }

  /* ---------- page transitions ----------
     Decided by the destination page:
       NAV  (navigation bar)      -> column curtain, once per page per session, then the quick glide
       CO   (footer "Company")    -> circular sheet, once per page per session, then the quick glide
       anything else              -> no transition (plain navigation)
     "Seen" pages live in sessionStorage ("fk-seen"), so everything resets when the tab / site is closed. */
  var NAV = { "/": ["Home", 1], "/practice": ["Practice", 2], "/typing-test": ["Typing test", 3], "/fun-zone": ["Fun Zone", 4], "/statistics": ["Statistics", 5], "/settings": ["Settings", 6], "/help": ["Help", 7] };
  var CO = { "/about": ["About", 1], "/contact": ["Contact", 2], "/privacy": ["Privacy Policy", 3], "/terms": ["Terms", 4] };
  var norm = function (p) { p = p.replace(/\.html$/, "").replace(/\/index$/, "/"); if (p.length > 1) p = p.replace(/\/$/, ""); return p || "/"; };
  var pad = function (n) { return "(" + ("0" + n).slice(-2) + ")"; };
  function getSeen() { try { return JSON.parse(sessionStorage.getItem("fk-seen") || "[]"); } catch (e) { return []; } }
  function addSeen(p) { try { var s = getSeen(); if (s.indexOf(p) < 0) { s.push(p); sessionStorage.setItem("fk-seen", JSON.stringify(s)); } } catch (e) {} }
  function ensure(cls, html) {
    var w = $("." + cls);
    if (w) return w;
    w = document.createElement("div"); w.className = cls; w.innerHTML = html; root.appendChild(w);
    return w;
  }
  var leaving = false, cancelTimer = 0;
  function save(o) { try { sessionStorage.setItem("fk-nav", JSON.stringify(o)); } catch (e) {} }
  function leave(url, kind, info, e) {
    if (leaving) return; leaving = true;
    var w = null, wait = 170;
    if (kind === "nav") {
      w = ensure("fk-wipe", '<div class="fk-cols"><i></i><i></i><i></i><i></i><i></i></div><div class="fk-wipe-label"><small></small><b></b></div>');
      $("b", w).textContent = info[0]; $("small", w).textContent = pad(info[1]);
      w.classList.remove("fk-open", "fk-closed"); w.classList.add("fk-run");
      void w.offsetWidth; w.classList.add("fk-in");
      save({ k: "nav", n: info[0], i: pad(info[1]) }); wait = 620;
    } else if (kind === "co") {
      w = ensure("fk-sheet", '<div class="fk-sheet-bg"></div><div class="fk-sheet-label"><small>Company</small><b></b></div>');
      $("b", w).textContent = info[0];
      var x = e && e.clientX >= 0 && e.clientX != null ? e.clientX : innerWidth / 2, y = e && e.clientY != null ? e.clientY : innerHeight / 2;
      if (!x && !y) { x = innerWidth / 2; y = innerHeight / 2; } // keyboard activation reports 0,0
      w.style.setProperty("--cx", x + "px"); w.style.setProperty("--cy", y + "px");
      w.classList.remove("fk-open", "fk-closed"); w.classList.add("fk-run");
      void w.offsetWidth; w.classList.add("fk-in");
      save({ k: "co", n: info[0] }); wait = 640;
    } else {
      root.classList.add("fk-q-out");
      save({ k: "q" });
    }
    setTimeout(function () { location.href = url; }, wait);
    cancelTimer = setTimeout(function () { // navigation did not happen (blocked, download ...): put the page back
      reset();
    }, 4000);
  }
  function reset() {
    leaving = false; clearTimeout(cancelTimer);
    root.classList.remove("fk-q-out", "fk-arrive", "fk-loading");
    $$(".fk-wipe, .fk-sheet").forEach(function (w) { w.remove(); });
    try { sessionStorage.removeItem("fk-nav"); } catch (x) {}
  }
  function onLinkClick(e) {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    var a = e.target.closest && e.target.closest("a[href]");
    if (!a || a.target && a.target !== "_self" || a.hasAttribute("download") || a.hasAttribute("data-no-wipe")) return;
    if (!/^https?:$/.test(a.protocol) || a.origin !== location.origin) return;
    if (norm(a.pathname) === norm(location.pathname) && a.search === location.search) return; // same page / #anchor
    if (/\.[a-z0-9]{2,5}$/i.test(a.pathname.replace(/\.html$/, ""))) return; // files (xml, png, zip ...)
    var p = norm(a.pathname), kind = NAV[p] ? "nav" : CO[p] ? "co" : null;
    if (!kind) return; // Leaderboard, Multiplayer ...: no transition, the browser just navigates
    var seen = getSeen().indexOf(p) > -1;
    e.preventDefault();
    addSeen(p);
    leave(a.href, seen ? "q" : kind, NAV[p] || CO[p], e);
  }
  /* warm the cache when a link is hovered / touched so the quick glide really is instant */
  var warmed = {};
  function warm(e) {
    var a = e.target.closest && e.target.closest("a[href]");
    if (!a || a.origin !== location.origin || a.target === "_blank") return;
    var p = norm(a.pathname);
    if (warmed[p] || (!NAV[p] && !CO[p]) || p === norm(location.pathname)) return;
    warmed[p] = 1;
    var l = document.createElement("link"); l.rel = "prefetch"; l.href = a.href; l.as = "document"; document.head.appendChild(l);
  }
  function arrive() {
    var w = $(".fk-wipe, .fk-sheet");
    if (!w) { enter(); return; }
    Promise.race([document.fonts ? document.fonts.ready : Promise.resolve(), new Promise(function (r) { setTimeout(r, 700); })]).then(function () {
      setTimeout(function () {
        void w.offsetWidth; w.classList.add("fk-open"); root.classList.remove("fk-arrive");
        setTimeout(enter, 360);
        setTimeout(function () { w.remove(); }, 1200);
      }, 80);
    });
  }
  window.addEventListener("pageshow", function (e) {
    if (!e.persisted) return;
    reset(); root.classList.remove("fk-q-in");
  });

  /* ---------- boot loader (home, first visit of the session) ---------- */
  function runLoader() {
    var L = $(".fk-loader");
    if (!L) { enter(); return; }
    if (!fine) { var hint = $(".fk-l-hint", L); if (hint) hint.textContent = "tap to skip"; }
    var term = $("#fkTerm"), count = $("#fkCount"), bar = $("#fkBar"), word = $("#fkWord"), state = $("#fkState");
    var skip = false, shown = 0, target = 0, raf = 0;
    var wait = function (ms) { return new Promise(function (r) { skip ? r() : setTimeout(r, ms); }); };
    var onKey = function (e) { if (e.metaKey || e.ctrlKey || e.altKey) return; e.stopImmediatePropagation(); skip = true; };
    addEventListener("keydown", onKey, true);
    L.addEventListener("pointerdown", function () { skip = true; });
    (function tick() {
      shown += (target - shown) * (skip ? .4 : .12);
      if (Math.abs(target - shown) < .3) shown = target;
      count.textContent = String(Math.round(shown)).padStart(3, "0");
      bar.style.transform = "scaleX(" + shown / 100 + ")";
      raf = requestAnimationFrame(tick);
    })();
    var loaded = new Promise(function (r) {
      var go = function () { r(); };
      document.readyState === "complete" ? go() : addEventListener("load", go);
      setTimeout(go, 4500);
    }).then(function () { return document.fonts ? Promise.race([document.fonts.ready, wait(1200)]) : 0; });
    function line(html, cls) {
      var d = document.createElement("div"); d.className = "fk-ln " + (cls || ""); d.innerHTML = html; term.appendChild(d);
      void d.offsetWidth; d.classList.add("on"); return d;
    }
    (async function () {
      await wait(250);
      var cmd = "frokey connect", c = line('<span class="p">$</span><span class="t"></span><i class="fk-caret"></i>', "cmd"), t = $(".t", c);
      for (var i = 0; i < cmd.length; i++) { t.textContent += cmd[i]; await wait(26); }
      $(".fk-caret", c).remove();
      var rows = ["locating your keyboard", "loading adaptive lessons", "syncing your progress", "warming up themes"];
      for (var r = 0; r < rows.length; r++) {
        var d = line('<span class="p">▸</span><span>' + rows[r] + '</span><span class="lead"></span><span class="st">···</span>');
        await wait(190 + Math.random() * 110);
        var st = $(".st", d); st.textContent = "ok"; st.classList.add("ok");
        target = (r + 1) / rows.length * 88;
      }
      await loaded;
      target = 100; state.textContent = "connected"; state.classList.add("ok");
      line('<span class="p">$</span><span>ready</span>', "cmd");
      await wait(420);
      term.classList.add("gone");
      await wait(260);
      L.classList.add("word");
      word.textContent = "Frokey"; split(word, "chars"); void word.offsetWidth; word.classList.add("go");
      await wait(1000);
      L.classList.add("out");
      await wait(520);
      removeEventListener("keydown", onKey, true);
      enter();
      await wait(600);
      cancelAnimationFrame(raf); L.remove(); root.classList.remove("fk-loading");
    })();
  }

  /* ---------- enter: everything that plays when the page becomes visible ---------- */
  function enter() {
    if (entered) return; entered = true; FK.entered = true;
    root.classList.add("fk-go");
    io = new IntersectionObserver(function (en) {
      var i = 0;
      en.forEach(function (x) { if (x.isIntersecting) { reveal(x.target, i++); io.unobserve(x.target); } });
    }, { threshold: .12, rootMargin: "0px 0px -6% 0px" });
    pending.forEach(function (el) { io.observe(el); });
    var cio = new IntersectionObserver(function (en) {
      en.forEach(function (x) { if (x.isIntersecting) { countUp(x.target); cio.unobserve(x.target); } });
    }, { threshold: .5 });
    $$(".num b, .metric-card strong, .hero-stats b").forEach(function (el) { cio.observe(el); });
    document.dispatchEvent(new Event("fk:enter"));
  }

  /* ---------- header ---------- */
  function setupHeader() {
    var bar = $(".topbar"), nav = $(".nav");
    if (!bar || !nav) return;
    $$("a", nav).forEach(function (a, i) {
      var t = a.textContent.trim();
      a.style.setProperty("--ni", i);
      a.innerHTML = '<span class="nr"><span>' + esc(t) + '</span><span aria-hidden="true">' + esc(t) + "</span></span>";
    });
    var ind = document.createElement("i"); ind.className = "nav-ind"; nav.appendChild(ind);
    var cur = $("a.active, a[aria-current='page']", nav);
    function place(a, anim) {
      if (!a) { ind.style.opacity = 0; return; }
      if (!anim) ind.style.transition = "none";
      ind.style.opacity = 1; ind.style.width = a.offsetWidth + "px"; ind.style.transform = "translateX(" + a.offsetLeft + "px)";
      if (!anim) { void ind.offsetWidth; ind.style.transition = ""; }
    }
    place(cur, false);
    document.fonts && document.fonts.ready.then(function () { place(cur, false); });
    addEventListener("resize", function () { place(cur, false); });
    $$("a", nav).forEach(function (a) { a.addEventListener("pointerenter", function () { place(a, true); }); });
    nav.addEventListener("pointerleave", function () { place(cur, true); });
    bar.addEventListener("focusin", function () { bar.classList.remove("fk-hide"); });
  }

  /* ---------- home: hero tilt, floating keycaps, magnetic buttons ---------- */
  function setupHero() {
    $$(".kc").forEach(function (k) {
      var h = ""; for (var i = 7; i >= 1; i--) h += '<i style="--l:' + i + '"></i>';
      k.innerHTML = h + '<i class="top" style="--l:0">' + esc(k.getAttribute("data-k")) + "</i>";
    });
    var card = $("#heroCard"), zone = $(".hero-bottom"), keys = $$(".kc");
    if (!card || !zone || !fine || still) return;
    var tx = 0, ty = 0, cx = 0, cy = 0, raf = 0;
    function loop() {
      if (raf) return;
      raf = requestAnimationFrame(function s() {
        cx += (tx - cx) * .1; cy += (ty - cy) * .1;
        card.style.setProperty("--rx", (-cy * 10).toFixed(2) + "deg"); card.style.setProperty("--ry", (cx * 12).toFixed(2) + "deg");
        keys.forEach(function (k) { k.style.setProperty("--px", (cx * 46).toFixed(1)); k.style.setProperty("--py", (cy * 46).toFixed(1)); });
        raf = Math.abs(tx - cx) + Math.abs(ty - cy) > .002 ? requestAnimationFrame(s) : 0;
      });
    }
    zone.addEventListener("pointermove", function (e) {
      var r = card.getBoundingClientRect();
      tx = clamp((e.clientX - (r.left + r.width / 2)) / (r.width * 1.1), -.6, .6); ty = clamp((e.clientY - (r.top + r.height / 2)) / (r.height * 1.1), -.6, .6);
      card.style.setProperty("--mx", clamp((e.clientX - r.left) / r.width * 100, 0, 100) + "%"); card.style.setProperty("--my", clamp((e.clientY - r.top) / r.height * 100, 0, 100) + "%");
      card.style.setProperty("--gl", 1); loop();
    });
    zone.addEventListener("pointerleave", function () { tx = ty = 0; card.style.setProperty("--gl", 0); loop(); });
  }
  function setupMagnets() {
    if (!fine || still) return;
    $$(".magnet").forEach(function (b) {
      b.addEventListener("pointermove", function (e) {
        var r = b.getBoundingClientRect();
        b.style.transform = "translate(" + ((e.clientX - r.left - r.width / 2) * .22).toFixed(1) + "px," + ((e.clientY - r.top - r.height / 2) * .32).toFixed(1) + "px)";
      });
      b.addEventListener("pointerleave", function () { b.style.transform = ""; });
    });
  }

  /* ---------- scroll-linked: progress bar, header, hero drift, words lighting up, story, marquee ---------- */
  function setupScroll() {
    var bar = $(".topbar"), prog = document.createElement("div"); prog.className = "fk-prog"; document.body.appendChild(prog);
    var title = $(".hero-title"), stmt = $(".stmt-text"), story = $(".story");
    var words = [];
    if (stmt) {
      stmt.innerHTML = stmt.textContent.trim().split(/\s+/).map(function (w) { return '<span class="sw">' + esc(w) + "</span>"; }).join(" ");
      words = $$(".sw", stmt);
    }
    var steps = story ? $$(".step", story) : [], shots = story ? $$(".story-shot img", story) : [], sprog = story ? $(".story-prog i", story) : null;
    var lastY = scrollY, dirty = true, vel = 0, menu = function () { var n = $(".nav"); return n && n.classList.contains("open"); };
    function frame() {
      dirty = false;
      var y = scrollY, dy = y - lastY, vh = innerHeight; lastY = y; if (dy) vel = dy;
      var max = root.scrollHeight - vh;
      prog.style.transform = "scaleX(" + (max > 0 ? clamp(y / max, 0, 1) : 0) + ")";
      if (bar) {
        bar.classList.toggle("fk-scrolled", y > 8);
        if (!menu()) { if (dy > 5 && y > 280) bar.classList.add("fk-hide"); else if (dy < -5 || y < 120) bar.classList.remove("fk-hide"); }
      }
      if (title && y < vh * 1.2 && !still) title.style.transform = "translate3d(0," + (y * .1).toFixed(1) + "px,0)";
      if (words.length) {
        var r = stmt.getBoundingClientRect(), p = clamp((vh * .82 - r.top) / (r.height + vh * .36), 0, 1), N = words.length;
        words.forEach(function (w, i) { w.style.setProperty("--p", clamp(p * (N + 4) - i, 0, 3) / 3); });
      }
      if (story && steps.length) {
        var sr = story.getBoundingClientRect(), best = 0, bd = 1e9;
        steps.forEach(function (s, i) {
          var b = s.getBoundingClientRect(), d = Math.abs(b.top + b.height / 2 - vh * .5);
          if (d < bd) { bd = d; best = i; }
        });
        if (sr.top > vh * .6) best = 0;
        steps.forEach(function (s, i) { s.classList.toggle("on", i === best); });
        shots.forEach(function (s, i) { s.classList.toggle("on", i === best); });
        story.style.setProperty("--si", best);
        if (sprog) sprog.style.transform = "scaleX(" + clamp((vh * .35 - sr.top) / (sr.height - vh * .4), 0, 1) + ")";
      }
    }
    addEventListener("scroll", function () { if (!dirty) { dirty = true; requestAnimationFrame(frame); } }, { passive: true });
    addEventListener("resize", function () { dirty = true; requestAnimationFrame(frame); });
    frame();
    /* marquee: drifts on its own, speeds up and reverses with the scroll direction */
    var mq = $(".marq"), track = mq && $(".marq-track");
    if (mq && track && !still) {
      var base = track.innerHTML, copies = 1, pos = 0, sv = 0, dir = 1, vis = false, unit = 0;
      while (track.scrollWidth < innerWidth * 2.4 && copies < 12) { track.insertAdjacentHTML("beforeend", base); copies++; }
      var measure = function () { unit = track.scrollWidth / copies; };
      measure(); document.fonts && document.fonts.ready.then(measure);
      new IntersectionObserver(function (en) { vis = en[0].isIntersecting; if (vis) requestAnimationFrame(run); }).observe(mq);
      var run = function () {
        if (!vis) return;
        sv += (vel - sv) * .08; vel *= .9; if (Math.abs(sv) > 1.2) dir = sv > 0 ? 1 : -1;
        pos += dir * (.7 + Math.min(Math.abs(sv), 40) * .3);
        pos = ((pos % unit) + unit) % unit;
        track.style.transform = "translate3d(" + (-pos).toFixed(1) + "px,0,0)";
        requestAnimationFrame(run);
      };
    }
  }

  /* ---------- footer wordmark ----------
     The hover lift is driven by the pointer's X position over the word (letters never move sideways), not by :hover on the
     letters themselves. A lifted letter used to slide out from under the pointer, un-hover, drop, re-hover ... which made
     the "y" flicker. */
  function setupFooter() {
    $$(".site-footer").forEach(function (f) {
      var base = $(".foot-base", f); if (!base || $(".foot-mark", f)) return;
      var m = document.createElement("div"); m.className = "foot-mark"; m.setAttribute("aria-hidden", "true"); m.textContent = "Frokey";
      f.insertBefore(m, base);
      if (still) return;
      split(m, "chars"); watch(m);
      if (!fine) return;
      var chars = $$(".fk-c", m), zones = [], hot = -1;
      var measure = function () { zones = chars.map(function (c) { var b = c.getBoundingClientRect(); return [b.left, b.right]; }); };
      var set = function (i) { if (i === hot) return; if (chars[hot]) chars[hot].classList.remove("hot"); hot = i; if (chars[hot]) chars[hot].classList.add("hot"); };
      m.addEventListener("pointerenter", measure);
      m.addEventListener("pointermove", function (e) {
        if (!m.classList.contains("done")) return;
        var x = e.clientX, k = -1;
        for (var i = 0; i < zones.length; i++) if (x >= zones[i][0] && x <= zones[i][1]) { k = i; break; }
        set(k);
      });
      m.addEventListener("pointerleave", function () { set(-1); });
      addEventListener("resize", measure);
    });
  }

  /* ---------- go ---------- */
  function init() {
    setupFooter();
    setupHero();
    setupScroll();
    if (still) return;
    setupHeader(); setupMagnets(); tagReveals();
    document.addEventListener("click", onLinkClick);
    document.addEventListener("pointerover", warm, { passive: true });
    document.addEventListener("touchstart", warm, { passive: true });
    if (FK.loading) runLoader();
    else if (FK.arrive) arrive();
    else if (FK.quick) { requestAnimationFrame(enter); setTimeout(function () { root.classList.remove("fk-q-in"); }, 700); }
    else requestAnimationFrame(function () { setTimeout(enter, 60); });
    setTimeout(function () { if (!entered) enter(); }, 9000); // safety net: the page can never stay hidden
  }
  init();
})();
