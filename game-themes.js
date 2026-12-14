/* Frokey · game worlds.
   For every premium game theme (data-tt-theme="pt-…") this file
   1) paints a layered, animated WORLD background (SVG scenes: Vice City, the Erdtree, Teyvat, …)
   2) on the home page swaps the hero for that game's own interface (GTA phone, Elden Ring title screen, …).
   Everything is inline SVG/CSS: no images or network needed. Styles live in game-themes.css. */
(function () {
  "use strict";
  var root = document.documentElement;
  var still = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- helpers ---------- */
  function rng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function svg(vb, inner, cls) { return '<svg class="L ' + (cls || "") + '" viewBox="' + vb + '" preserveAspectRatio="xMidYMax slice" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' + inner + "</svg>"; }
  function skyline(seed, n, x0, x1, base, hMin, hMax, fill, win, wcol) {
    var r = rng(seed), x = x0, out = "";
    while (x < x1) {
      var w = 34 + r() * 70, h = hMin + r() * (hMax - hMin);
      out += '<rect x="' + x.toFixed(0) + '" y="' + (base - h).toFixed(0) + '" width="' + w.toFixed(0) + '" height="' + h.toFixed(0) + '" fill="' + fill + '"/>';
      if (r() > 0.55) out += '<rect x="' + (x + w / 2 - 2).toFixed(0) + '" y="' + (base - h - 22).toFixed(0) + '" width="4" height="22" fill="' + fill + '"/>';
      if (win) for (var k = 0; k < (w * h) / 900; k++) { if (r() > 0.45) out += '<rect x="' + (x + 5 + r() * (w - 12)).toFixed(0) + '" y="' + (base - h + 8 + r() * (h - 16)).toFixed(0) + '" width="3" height="4" fill="' + wcol[(r() * wcol.length) | 0] + '" opacity=".85"/>'; }
      x += w + 2 + r() * 8;
    }
    return out;
  }
  function palm(x, y, s, flip) {
    return '<g transform="translate(' + x + " " + y + ") scale(" + (flip ? -s : s) + " " + s + ')"><g class="sway"><path d="M0 0 C6 -90 4 -170 -8 -250 L-2 -250 C14 -170 18 -90 14 0Z" fill="#07020f"/>' +
      '<g fill="#07020f"><path d="M-6 -250 C-60 -270 -120 -250 -150 -200 C-100 -235 -60 -240 -6 -244Z"/><path d="M-6 -250 C-20 -310 -70 -330 -120 -318 C-70 -312 -34 -290 -6 -244Z"/><path d="M-4 -250 C20 -318 70 -336 120 -312 C70 -314 34 -290 -2 -244Z"/><path d="M-2 -250 C50 -270 110 -246 140 -196 C96 -232 54 -238 -2 -244Z"/><path d="M-4 -250 C-30 -250 -60 -220 -70 -170 C-50 -214 -26 -232 -4 -244Z"/><path d="M-2 -250 C30 -250 66 -214 76 -166 C54 -212 26 -232 -2 -244Z"/></g></g></g>';
  }
  function pine(x, y, s, col) { return '<g transform="translate(' + x + " " + y + ") scale(" + s + ')" fill="' + col + '"><path d="M0 -150 L22 -100 L10 -100 L32 -56 L14 -56 L40 0 L-40 0 L-14 -56 L-32 -56 L-10 -100 L-22 -100Z"/><rect x="-4" y="0" width="8" height="12"/></g>'; }
  function hill(pts, fill, extra) { return '<path d="' + pts + '" fill="' + fill + '"' + (extra || "") + "/>"; }
  function stars(seed, n, w, h, col) { var r = rng(seed), o = ""; for (var i = 0; i < n; i++) o += '<circle cx="' + (r() * w).toFixed(0) + '" cy="' + (r() * h).toFixed(0) + '" r="' + (0.5 + r() * 1.2).toFixed(1) + '" fill="' + col + '" opacity="' + (0.3 + r() * 0.7).toFixed(2) + '"/>'; return o; }
  function balloon(x, y, s, c1, c2) { return '<g transform="translate(' + x + " " + y + ") scale(" + s + ')"><g class="bob" style="--d:' + ((x % 7) + 5) + 's"><path d="M0 -70 C-46 -70 -52 -10 -14 34 L14 34 C52 -10 46 -70 0 -70Z" fill="' + c1 + '"/><path d="M0 -70 C-18 -60 -22 -10 -6 34 L6 34 C22 -10 18 -60 0 -70Z" fill="' + c2 + '"/><path d="M-12 34 L-8 54 M12 34 L8 54" stroke="#222" stroke-width="1.5"/><rect x="-10" y="54" width="20" height="12" fill="#3a2a1c"/></g></g>'; }
  function cloud(x, y, s, col) { return '<g transform="translate(' + x + " " + y + ") scale(" + s + ')" fill="' + col + '"><ellipse cx="0" cy="0" rx="90" ry="26"/><ellipse cx="-40" cy="-16" rx="46" ry="26"/><ellipse cx="22" cy="-26" rx="52" ry="30"/><ellipse cx="62" cy="-6" rx="40" ry="20"/></g>'; }
  function particles(cls, n, seed, col, rise) {
    var r = rng(seed), o = '<div class="L parts ' + cls + '">';
    for (var i = 0; i < n; i++) o += '<i style="left:' + (r() * 100).toFixed(1) + "%;top:" + (r() * 100).toFixed(1) + "%;--s:" + (2 + r() * 4).toFixed(1) + "px;--t:" + (9 + r() * 16).toFixed(1) + "s;--dl:-" + (r() * 20).toFixed(1) + "s;--dx:" + ((r() - 0.5) * 120).toFixed(0) + "px;background:" + col + ";" + (rise ? "--dir:-1" : "--dir:1") + '"></i>';
    return o + "</div>";
  }

  /* ---------- WORLD SCENES (each returns the inner HTML of #tnWorld) ---------- */
  var WORLD = {};

  WORLD["pt-gta"] = function () {
    var far = skyline(11, 0, 0, 1700, 640, 90, 300, "#2a0d4d", true, ["#ffd66e", "#ff4fa3", "#6ef2ff"]);
    var near = skyline(5, 0, -20, 1700, 700, 70, 220, "#14052b", true, ["#ffd66e", "#ff7ac0"]);
    var sun = '<defs><linearGradient id="gsun" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe066"/><stop offset=".55" stop-color="#ff7a59"/><stop offset="1" stop-color="#ff2e93"/></linearGradient><mask id="gmask"><rect width="400" height="400" fill="#fff"/>' +
      [230, 262, 290, 314, 336, 356, 374].map(function (y, i) { return '<rect x="0" y="' + y + '" width="400" height="' + (3 + i * 1.6).toFixed(1) + '" fill="#000"/>'; }).join("") + '</mask></defs>';
    return '<div class="L sky"></div>' +
      svg("0 0 1600 900", sun + '<circle cx="800" cy="520" r="200" fill="url(#gsun)" mask="url(#gmask)" class="gta-sun"/>', "sunL") +
      svg("0 0 1600 900", far, "drift-slow") + svg("0 0 1600 900", near) +
      svg("0 0 1600 900", palm(150, 900, 1.3) + palm(330, 900, 0.85, true) + palm(1450, 900, 1.35, true) + palm(1280, 900, 0.8), "front") +
      '<div class="L road"><i class="car c1"></i><i class="car c2"></i></div>';
  };

  /* Elden Ring and Genshin Impact use a real, pre-compressed game-world picture (img/bg-*.webp, ~30-60 KB each)
     instead of drawn SVG scenes: lighter to render, and a veil in game-themes.css keeps every line of text readable. */
  WORLD["pt-elden"] = function () {
    return '<div class="L sky"></div><div class="L bgimg"></div>' + (still ? "" : particles("leaves", 14, 7, "#ffd981", true)) + '<div class="L veil"></div>';
  };

  WORLD["pt-genshin"] = function () {
    return '<div class="L sky"></div><div class="L bgimg"></div>' + (still ? "" : particles("wisps", 10, 3, "#bff3ff", true)) + '<div class="L veil"></div>';
  };

  WORLD["pt-cp2077"] = function () {
    return '<div class="L sky"></div><div class="L bgimg"></div>' + (still ? "" : '<div class="L rain"></div>') + '<div class="L haze"></div><div class="L veil"></div>';
  };

  WORLD["pt-roblox"] = function () {
    return '<div class="L sky"></div><div class="L bgimg"></div>' + (still ? "" : particles("blocks", 9, 11, "#ffffff", true)) + '<div class="L veil"></div>';
  };

  WORLD["pt-minecraft"] = function () {
    var px = function (x, y, w, h, c) { return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="' + c + '"/>'; };
    var land = "", r = rng(15), h = 600, x;
    for (x = 0; x < 1600; x += 50) { h += (Math.round((r() - 0.5) * 3)) * 50; h = Math.max(500, Math.min(700, h)); land += px(x, h, 50, 12 + 0, "#5fa036") + px(x, h + 12, 50, 38, "#8a6444") + px(x, h + 50, 50, 900 - h, "#6b6b6b") + (r() > 0.8 ? px(x + 10, h + 70, 12, 12, "#2f2f2f") : "") + (r() > 0.88 ? px(x + 28, h + 110, 12, 12, "#e0b050") : ""); }
    var trees = ""; [200, 560, 980, 1340].forEach(function (tx, i) { var ty = 560 + (i % 2) * 0; trees += px(tx + 18, ty - 100, 14, 100, "#6e4f2a") + px(tx - 20, ty - 180, 90, 40, "#2f7a25") + px(tx - 2, ty - 220, 54, 40, "#3f8f2f") + px(tx - 20, ty - 140, 90, 40, "#2f7a25"); });
    var water = px(0, 840, 1600, 60, "#2f6fd1") + px(0, 840, 1600, 8, "#5b93ea");
    return '<div class="L sky"></div>' + svg("0 0 1600 900", px(1240, 70, 90, 90, "#ffe84d") + px(1252, 82, 66, 66, "#fff4a0"), "sunL") + svg("0 0 1600 900", '<g class="mc-clouds">' + px(100, 120, 240, 40, "#fff") + px(160, 90, 140, 40, "#fff") + px(700, 200, 300, 40, "#fff") + px(760, 170, 150, 40, "#fff") + px(1100, 300, 220, 40, "#fff") + "</g>", "drift-slow") + svg("0 0 1600 900", land + trees + water, "front");
  };

  WORLD["pt-rdr2"] = function () {
    var sun = '<circle cx="800" cy="560" r="130" fill="#ffb55a" opacity=".95"/><circle cx="800" cy="560" r="260" fill="#e0742a" opacity=".22"/>';
    var mesa = hill("M0 640 L70 640 L90 560 L260 560 L290 640 L520 640 L560 600 L700 600 L730 640 L1000 640 L1040 520 L1240 520 L1270 640 L1600 640 L1600 900 L0 900Z", "#4a2414") + hill("M0 720 L220 720 L240 670 L380 670 L400 720 L900 720 L930 690 L1100 690 L1130 720 L1600 720 L1600 900 L0 900Z", "#2a150b");
    var cactus = function (x, y, s) { return '<g transform="translate(' + x + " " + y + ") scale(" + s + ')" fill="#120a06"><rect x="-8" y="-120" width="16" height="120" rx="8"/><rect x="-40" y="-90" width="12" height="46" rx="6"/><rect x="-40" y="-56" width="40" height="12" rx="6"/><rect x="28" y="-100" width="12" height="52" rx="6"/><rect x="0" y="-60" width="40" height="12" rx="6"/></g>'; };
    var pole = '<g stroke="#120a06" stroke-width="4" fill="none"><path d="M1380 900 L1380 560 M1340 590 L1420 590 M1350 612 L1410 612"/><path d="M1380 596 C1200 640 1000 600 820 650" stroke-width="1.6"/></g>';
    var rider = '<g class="rider" fill="#0c0603"><path d="M0 0 C10 -20 40 -26 70 -22 L96 -40 L104 -34 L88 -14 C100 -6 104 6 108 22 L98 22 C96 10 90 4 80 2 L30 4 C24 12 22 18 20 24 L12 24 C12 14 14 8 8 2Z"/><circle cx="40" cy="-34" r="8"/><path d="M30 -28 L52 -28 L48 -6 L34 -6Z"/><path d="M26 -42 L56 -42 L50 -38 L32 -38Z"/><path d="M18 22 L16 52 M30 22 L30 52 M82 22 L84 52 M96 22 L98 52" stroke="#0c0603" stroke-width="5"/></g>';
    var fire = '<g class="fire" transform="translate(1500 860)"><ellipse cx="0" cy="0" rx="80" ry="22" fill="#ff8a2a" opacity=".18"/><path d="M0 0 C-10 -14 -6 -26 0 -40 C8 -26 12 -14 0 0Z" fill="#ffb347"/><path d="M0 0 C-5 -8 -3 -16 0 -24 C4 -16 6 -8 0 0Z" fill="#fff0b0"/></g>';
    return '<div class="L sky"></div>' + svg("0 0 1600 900", sun, "sunL") + svg("0 0 1600 900", mesa + pole + cactus(260, 760, 1.4) + cactus(1080, 790, 1) + cactus(640, 800, 0.8), "") + svg("0 0 1600 900", rider.replace("<g ", '<g transform="translate(0 720)" '), "riderL") + svg("0 0 1600 900", fire, "front") + particles("dust", 24, 12, "#e6b878", false);
  };

  WORLD["pt-valorant"] = function () {
    var blocks = '<g fill="#0a1119" stroke="#ff4655" stroke-opacity=".28" stroke-width="1.5"><path d="M120 640 L360 540 L560 600 L560 800 L320 900 L120 840Z"/><path d="M1000 600 L1220 520 L1500 580 L1500 780 L1260 860 L1000 800Z"/><path d="M640 700 L800 650 L960 700 L960 820 L800 880 L640 830Z" fill="#101c28"/></g>';
    var grid = '<g stroke="#ff4655" stroke-opacity=".08">' + Array.apply(null, Array(24)).map(function (_, i) { return '<path d="M' + (i * 70) + ' 0 L' + (i * 70) + ' 900"/><path d="M0 ' + (i * 40) + ' L1600 ' + (i * 40) + '"/>'; }).join("") + "</g>";
    var site = '<g class="site" transform="translate(800 440)"><circle r="150" fill="none" stroke="#ff4655" stroke-width="2" stroke-dasharray="6 10"/><circle r="96" fill="none" stroke="#ece8e1" stroke-opacity=".3" stroke-width="1.5"/><text y="40" font-family="Bebas Neue,sans-serif" font-size="120" text-anchor="middle" fill="#ff4655" fill-opacity=".22">A</text><path d="M-170 0 H-110 M110 0 H170 M0 -170 V-110 M0 110 V170" stroke="#ff4655" stroke-width="3"/></g>';
    return '<div class="L sky"></div>' + svg("0 0 1600 900", grid, "") + svg("0 0 1600 900", site, "") + svg("0 0 1600 900", blocks, "front") + '<div class="L slashes"></div><div class="L scan"></div>';
  };

  /* ---------- mount the world ---------- */
  function themeId() { return root.getAttribute("data-tt-theme") || ""; }
  function mountWorld() {
    var id = themeId(), old = document.getElementById("tnWorld");
    if (old) old.remove();
    root.classList.remove("tn-w");
    if (!WORLD[id] || !document.body) return;
    var d = document.createElement("div");
    d.id = "tnWorld"; d.className = "tn-world w-" + id.slice(3); d.setAttribute("aria-hidden", "true");
    d.innerHTML = WORLD[id]();
    document.body.insertBefore(d, document.body.firstChild);
    root.classList.add("tn-w");
  }


  /* hold the animated world still while someone types (keeps key-to-screen latency low), resume 1.2 s after the last key */
  (function () {
    var t = 0;
    document.addEventListener("keydown", function (e) {
      if (!root.classList.contains("tn-w") || e.ctrlKey || e.metaKey || e.key === "Tab") return;
      var el = document.activeElement, tag = el && el.tagName;
      if (!(tag === "TEXTAREA" || tag === "INPUT" || (el && el.isContentEditable) || document.querySelector(".tt-stage:not(.blurred), .typing-area:not(.idle)"))) return;
      if (!root.classList.contains("tn-typing")) root.classList.add("tn-typing");
      clearTimeout(t); t = setTimeout(function () { root.classList.remove("tn-typing"); }, 1200);
    }, { passive: true, capture: true });
  })();

  /* ---------- HOME SCREENS ---------- */
  var HOME = {};
  var LINKS = {
    practice: "/practice", test: "/typing-test", fun: "/fun-zone", multi: "/multiplayer", stats: "/statistics",
    lb: "/leaderboard", set: "/settings", help: "/help"
  };
  function A(k, cls, inner) { return '<a class="' + cls + '" href="' + LINKS[k] + '">' + inner + "</a>"; }
  function S(key, fallback) { return '<span data-s="' + key + '">' + (fallback || "—") + "</span>"; }
  function xpLevel(xp) { var L = 1; xp = Math.max(0, Number(xp) || 0); while (xp >= 50 * L * (L + 1)) L++; return L; }
  function stats() {
    var g = function (id) { var e = document.getElementById(id); return e ? e.textContent.trim() : "—"; };
    var xp = 0; try { xp = (window.TNR && TNR.state && Number(TNR.state().xp)) || 0; } catch (e) {}
    var best = parseInt(g("homeBest"), 10) || 0, acc = parseInt(g("homeAccuracy"), 10) || 0;
    return { best: best ? String(best) : "—", bestN: best, acc: acc ? acc + "%" : "—", accN: acc, time: g("homeTime"), xp: xp.toLocaleString(), lv: xpLevel(xp), xpN: xp };
  }
  function pct(n, of) { return Math.max(4, Math.min(100, Math.round((n / of) * 100))); }

  HOME["pt-gta"] = function (s) {
    var apps = [["practice", "🎯", "Practice"], ["test", "⏱", "Typing Test"], ["fun", "🎮", "Fun Zone"], ["multi", "🏁", "Street Race"], ["stats", "📊", "Stats"], ["lb", "🏆", "Leaderboard"], ["set", "⚙", "Settings"], ["help", "❓", "Help"]];
    var stars = ""; for (var i = 0; i < 5; i++) stars += '<i class="' + (s.bestN >= (i + 1) * 20 ? "on" : "") + '">★</i>';
    return '<section class="gh gh-gta"><div class="gta-left"><p class="gta-kick">Los Santos Typists · Vice City edition</p><h1 class="gta-logo"><span>FRO</span><span>KEY</span></h1>' +
      '<div class="gta-wanted" title="Wanted level = your best WPM / 20">' + stars + '</div>' +
      '<div class="gta-mission"><b>MISSION</b><span>Reach 60 WPM with 95% accuracy</span><div class="gta-bar"><i style="width:' + pct(s.bestN, 60) + '%"></i></div></div>' +
      '<div class="gta-cta">' + A("practice", "gta-go home-cta2", "▶ Start mission <kbd>Enter</kbd>") + A("fun", "gta-alt", "Side activities") + "</div></div>" +
      '<div class="gta-phone"><div class="gta-notch"></div><div class="gta-status"><span>Maze Bank</span><span>' + new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) + '</span></div><div class="gta-apps">' +
      apps.map(function (a) { return A(a[0], "gta-app", "<em>" + a[1] + "</em><span>" + a[2] + "</span>"); }).join("") + '</div><div class="gta-money">$ ' + S("xp", s.xp) + ' <small>XP</small></div></div>' +
      '<div class="gta-radar"><div class="gta-map"><i></i></div><div class="gta-hud"><div><span>HEALTH · ACC</span><b class="hp"><i style="width:' + (s.accN || 100) + '%"></i></b></div><div><span>ARMOUR · LV ' + S("lv", s.lv) + '</span><b class="ar"><i style="width:' + ((s.xpN % 100) || 12) + '%"></i></b></div></div></div></section>';
  };

  HOME["pt-elden"] = function (s) {
    var menu = [["practice", "Continue", "Resume your training"], ["test", "Load Game", "A timed trial"], ["multi", "Summon Phantoms", "Race other Tarnished"], ["fun", "Roundtable Hold", "Games and challenges"], ["lb", "Hall of Fame", "The Elden Lords"], ["set", "System", "Settings"]];
    return '<section class="gh gh-elden"><div class="el-title"><div class="el-orn"><i></i><s>◆</s><i></i></div><h1>FROKEY</h1><p>Elden Typing</p></div>' +
      '<nav class="el-menu">' + menu.map(function (m, i) { return A(m[0], "el-item" + (i === 0 ? " first" : ""), "<span class=\"el-cur\">◆</span><b>" + m[1] + "</b><small>" + m[2] + "</small>"); }).join("") + "</nav>" +
      '<div class="el-bars"><div><span>HP · accuracy</span><i class="hp"><u style="width:' + (s.accN || 100) + '%"></u></i></div><div><span>FP · best speed</span><i class="fp"><u style="width:' + pct(s.bestN, 120) + '%"></u></i></div><div><span>Stamina · practice time</span><i class="st"><u style="width:70%"></u></i></div></div>' +
      '<div class="el-runes"><span>Runes</span><b>✦ ' + S("xp", s.xp) + '</b><small>Level ' + S("lv", s.lv) + '</small></div><div class="el-grace"><span>SITE OF GRACE DISCOVERED</span></div></section>';
  };

  HOME["pt-genshin"] = function (s) {
    var q = [["practice", "Practise your fingers", "Practice"], ["test", "Take a timed trial", "Typing Test"], ["multi", "Co-op with travellers", "Multiplayer"], ["fun", "Visit the Teapot", "Fun Zone"]];
    var circ = [["stats", "📖", "Archive"], ["lb", "🏆", "Achievements"], ["set", "⚙", "Settings"], ["help", "🧭", "Tutorial"]];
    return '<section class="gh gh-genshin"><div class="gn-left"><div class="gn-ar"><b>AR ' + S("lv", s.lv) + '</b><div class="gn-xp"><i style="width:' + ((s.xpN % 100) || 10) + '%"></i></div><small>' + S("xp", s.xp) + ' primogems</small></div>' +
      '<div class="gn-emblem"><i></i><i></i><svg viewBox="0 0 100 100"><path d="M50 8 L60 40 L92 50 L60 60 L50 92 L40 60 L8 50 L40 40Z" fill="currentColor"/></svg></div>' +
      '<h1>Frokey</h1><p>Adventure begins with a single keystroke.</p>' + A("practice", "gn-go", "Begin the journey <kbd>Enter</kbd>") + '</div>' +
      '<div class="gn-right"><h2>Daily Commissions</h2>' + q.map(function (c, i) { return A(c[0], "gn-quest", "<em>" + (i + 1) + "</em><span><b>" + c[2] + "</b><small>" + c[1] + "</small></span><i>›</i>"); }).join("") +
      '<div class="gn-ring">' + circ.map(function (c) { return A(c[0], "gn-orb", "<em>" + c[1] + "</em><small>" + c[2] + "</small>"); }).join("") + '</div></div></section>';
  };

  HOME["pt-cp2077"] = function (s) {
    var hacks = [["practice", "PING", "Practice", "RAM 2"], ["test", "BREACH", "Typing test", "RAM 4"], ["multi", "NET-RACE", "Multiplayer", "RAM 6"], ["fun", "OVERHEAT", "Fun Zone", "RAM 3"]];
    return '<section class="gh gh-cp"><div class="cp-top"><span>NETWATCH // NIGHT CITY</span><span>V · LV ' + S("lv", s.lv) + '</span><span>€$ ' + S("xp", s.xp) + '</span></div>' +
      '<div class="cp-main"><div class="cp-hero"><small>> SYSTEM ONLINE_</small><h1 data-text="JACK IN.">JACK IN.</h1><p>Wake up, samurai. We have keys to burn.</p>' + A("practice", "cp-go", "[ CONNECT ] <kbd>Enter</kbd>") + A("fun", "cp-alt", "GIGS") + "</div>" +
      '<div class="cp-hacks"><h3>QUICKHACKS</h3>' + hacks.map(function (h, i) { return A(h[0], "cp-hack", "<b>" + h[1] + "</b><span>" + h[2] + "</span><i>" + h[3] + "</i>"); }).join("") + "</div></div>" +
      '<div class="cp-hud"><div><span>HP</span><b><i style="width:' + (s.accN || 100) + '%"></i></b></div><div><span>SPEED</span><b class="y"><i style="width:' + pct(s.bestN, 120) + '%"></i></b></div><div class="cp-tick"><span>▲ ' + S("best", s.best) + ' WPM</span><span>ACC ' + S("acc", s.acc) + '</span><span>TIME ' + S("time", s.time) + "</span></div></div></section>";
  };

  HOME["pt-roblox"] = function (s) {
    var tiles = [["practice", "🎯", "Practice", "Adaptive letters", "#2d6fd6"], ["test", "⏱", "Typing Test", "Beat your best", "#e2231a"], ["multi", "🏁", "Multiplayer", "Race live", "#00b06f"], ["fun", "🎮", "Fun Zone", "Arcade games", "#f5a31a"], ["stats", "📊", "Statistics", "Your progress", "#8a52e0"], ["lb", "🏆", "Leaderboard", "Top typists", "#18a9c9"]];
    return '<section class="gh gh-rb"><div class="rb-top"><span class="rb-logo">FRO<b>KEY</b></span><span class="rb-pill">◆ <b>' + S("xp", s.xp) + '</b> XP</span><span class="rb-pill">Lv <b>' + S("lv", s.lv) + '</b></span></div>' +
      '<div class="rb-hero"><div class="rb-avatar" aria-hidden="true"><i></i><i></i><i></i></div><div class="rb-welcome"><small>Welcome back!</small><h1>Ready to type?</h1><p>Choose a place to practise, test or race.</p>' + A("practice", "rb-play", "▶ Play <kbd>Enter</kbd>") + A("fun", "rb-alt", "Browse games") + '</div></div>' +
      '<h3 class="rb-h">Continue playing</h3><div class="rb-tiles">' + tiles.map(function (t) { return A(t[0], "rb-tile", '<span class="rb-thumb" style="background:' + t[4] + '">' + t[1] + "</span><b>" + t[2] + "</b><small>" + t[3] + "</small>"); }).join("") + '</div>' +
      '<div class="rb-stats"><span>⚡ <b>' + S("best", s.best) + '</b> WPM best</span><span>🎯 <b>' + S("acc", s.acc) + '</b> accuracy</span><span>⏱ <b>' + S("time", s.time) + '</b> practised</span></div></section>';
  };

  HOME["pt-minecraft"] = function (s) {
    var splash = ["Also try Fun Zone!", "100% accurate!", "Now with WPM!", "Type like a Creeper!", "Keyboard + diamonds!"][(Math.random() * 5) | 0];
    var hot = ""; for (var i = 0; i < 9; i++) hot += '<i class="' + (i === 0 ? "sel" : "") + '">' + ["⌨", "⏱", "🏁", "🎮", "📊", "🏆", "⚙", "❓", "✦"][i] + "</i>";
    return '<section class="gh gh-mc"><h1 class="mc-logo"><span>FRO</span><span>KEY</span><em>' + splash + '</em></h1><nav class="mc-menu">' +
      A("practice", "mc-btn", "Singleplayer") + A("multi", "mc-btn", "Multiplayer") + A("fun", "mc-btn", "Minecraft Realms · Fun Zone") +
      '<div class="mc-row">' + A("test", "mc-btn", "Typing test") + A("lb", "mc-btn", "Leaderboard") + '</div><div class="mc-row">' + A("set", "mc-btn", "Options…") + A("help", "mc-btn", "Help") + '</div></nav>' +
      '<div class="mc-hotbar">' + hot + '</div><div class="mc-stats"><span>♥ ' + S("acc", s.acc) + '</span><span>⚡ ' + S("best", s.best) + ' WPM</span><span>✦ Lv ' + S("lv", s.lv) + "</span></div></section>";
  };

  HOME["pt-rdr2"] = function (s) {
    var wheel = [["practice", "🎯", "Practice"], ["test", "⏱", "Test"], ["multi", "🐎", "Race"], ["fun", "🃏", "Saloon"], ["lb", "🏆", "Bounties"], ["set", "⚙", "Satchel"]];
    return '<section class="gh gh-rdr"><div class="rd-poster"><small>★ ★ ★</small><h2>WANTED</h2><div class="rd-sub">for outrageous typing speed</div><h1>FROKEY GANG</h1><div class="rd-reward">REWARD <b>$' + S("best", s.best) + '00</b></div><p>Dead or alive. Fast fingers a plus.</p>' + A("practice", "rd-go", "Ride out <kbd>Enter</kbd>") + "</div>" +
      '<div class="rd-wheel"><div class="rd-hub"><b>LV ' + S("lv", s.lv) + "</b><small>" + S("acc", s.acc) + ' honor</small></div>' + wheel.map(function (w, i) { return A(w[0], "rd-seg s" + i, "<em>" + w[1] + "</em><span>" + w[2] + "</span>"); }).join("") + "</div></section>";
  };

  HOME["pt-valorant"] = function (s) {
    var ag = [["practice", "C", "PRACTICE", "Range", "Warm up on the range"], ["test", "Q", "TYPING TEST", "Duelist", "Entry on the clock"], ["multi", "E", "MULTIPLAYER", "Controller", "Competitive queue"], ["fun", "X", "FUN ZONE", "Spike Rush", "Quick rounds"]];
    return '<section class="gh gh-val"><div class="vl-top"><span>AGENT SELECT</span><b class="vl-timer" id="vlTimer">0:30</b><span>' + S("acc", s.acc) + ' ACCURACY · RANK ' + S("lv", s.lv) + '</span></div>' +
      '<div class="vl-cards">' + ag.map(function (a, i) { return A(a[0], "vl-card c" + i, "<kbd>" + a[1] + "</kbd><small>" + a[3] + "</small><b>" + a[2] + "</b><span>" + a[4] + "</span>"); }).join("") + "</div>" +
      '<div class="vl-lock">' + A("practice", "vl-go", "LOCK IN <kbd>Enter</kbd>") + A("lb", "vl-alt", "LEADERBOARD") + '<span class="vl-score">COMBAT SCORE <b>' + S("best", s.best) + "</b></span></div></section>";
  };

  var tick = null;
  function refreshStats() {
    var s = stats();
    var m = { best: s.best, acc: s.acc, time: s.time, xp: s.xp, lv: s.lv };
    document.querySelectorAll("[data-s]").forEach(function (e) { var v = m[e.getAttribute("data-s")]; if (v != null && e.textContent !== String(v)) e.textContent = v; });
  }
  function mountHome() {
    var old = document.getElementById("tnHome");
    if (old) old.remove();
    root.classList.remove("tn-h");
    if (tick) { clearInterval(tick); tick = null; }
    var id = themeId(), main = document.querySelector("main.landing");
    if (!main || !HOME[id]) return;
    var wrap = document.createElement("div");
    wrap.id = "tnHome"; wrap.className = "tn-home";
    wrap.innerHTML = HOME[id](stats());
    var hero = main.querySelector(".hero2");
    main.insertBefore(wrap, hero || main.firstChild);
    root.classList.add("tn-h");
    tick = setInterval(refreshStats, 1500);
    var tm = document.getElementById("vlTimer");
    if (tm && !still) { var t = 30; setInterval(function () { t = t <= 0 ? 30 : t - 1; tm.textContent = "0:" + String(t).padStart(2, "0"); }, 1000); }
    var pr = wrap.querySelector("a[class*='-go'],a[class*='-start']");
    if (pr) pr.classList.add("home-cta2");
  }

  window.TNGameThemes = { WORLD: WORLD, HOME: HOME };
  function boot() { mountWorld(); mountHome(); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
  new MutationObserver(function () { boot(); }).observe(root, { attributes: true, attributeFilter: ["data-tt-theme"] });
  window.addEventListener("load", function () { setTimeout(refreshStats, 400); });
})();
