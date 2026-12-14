/* Frokey · game-style profile screens.
   profile-ui.js collects the data (XP, the four speed/accuracy stats, achievements, race history, extra stats) into one
   context object `c` and asks THIS file for the layout that belongs to the active theme:
     pt-gta, pt-genshin, pt-cp2077, pt-elden, pt-roblox, pt-minecraft, pt-rdr2, pt-valorant  -> a layout modelled on that game's own
     profile / character / advancements / career screen,   anything else (the casual themes) -> the default layout.
   Every layout shows the same real data: the XP bar with the level on top of it, four same-size tabs (average speed,
   average accuracy, top speed, top accuracy), achievements, a multiplayer race-position graph and the other key stats.
   Nothing here is random: a star, a bar or a node is always computed from the player's own numbers. Styles: profile-games.css */
(function () {
  "use strict";
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (ch) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]; }); };
  var fmt = function (n) { return Number(n).toLocaleString(); };
  var ICON = {
    gauge: '<path d="M4 17a8 8 0 1 1 16 0"/><path d="M12 17l4-5"/>',
    target: '<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/>',
    bolt: '<path d="M13 2L5 14h6l-1 8 8-12h-6z"/>',
    cup: '<path d="M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4M12 14v4M8 21h8"/>',
    flame: '<path d="M12 2c1 4 5 6 5 11a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-4-1-6 1-10z"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    check: '<circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/>',
    swords: '<path d="M4 4l9 9M20 4l-9 9M3 14l4 4M21 14l-4 4M5 20l3-3M19 20l-3-3"/>',
    star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
    flag: '<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>',
    keys: '<rect x="2" y="6" width="20" height="12" rx="2"/><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M7 14h10"/>',
    trophy: '<path d="M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4M12 14v4M8 21h8"/>'
  };
  var ico = function (n, cls) { return '<svg class="gp-i ' + (cls || "") + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICON[n] || "") + "</svg>"; };
  var nth = function (n) { var v = n % 100; return n + (["th", "st", "nd", "rd"][v > 10 && v < 14 ? 0 : [1, 2, 3].indexOf(n % 10) > -1 ? n % 10 : 0]); };
  var short = function (t) { try { return new Date(t).toLocaleDateString(undefined, { day: "numeric", month: "short" }); } catch (_) { return ""; } };
  var stars = function (ratio) { return Math.max(0, Math.min(5, Math.round((ratio || 0) * 5))); };
  var seq = 0;

  /* ====================== shared building blocks ====================== */

  /* XP bar. The level badge sits ON TOP of the bar (left), the XP numbers on top right. */
  function xpBlock(c, lvText, cls) {
    var x = c.x;
    return '<div class="px-xp ' + (cls || "") + '"><div class="px-xl"><span class="px-lv">' + lvText + '</span><span class="px-xt">' + fmt(x.into) + " / " + fmt(x.span) + ' XP</span></div>' +
      '<div class="px-bar" role="progressbar" aria-label="Experience" aria-valuemin="0" aria-valuemax="' + x.span + '" aria-valuenow="' + x.into + '"><i style="width:' + x.pct + '%"></i></div></div>';
  }

  /* One of the four stat tabs. `inner` is the layout's own markup; every layout renders all four at the same size. */
  function tabBtn(c, t, cls, inner) {
    var on = t.id === c.tab;
    return '<button type="button" role="tab" class="' + cls + (on ? " on" : "") + '" id="gpTab-' + t.id + '" data-gt="' + t.id + '" aria-selected="' + on + '" aria-controls="gpPanel" tabindex="' + (on ? 0 : -1) + '">' + inner + "</button>";
  }
  var tabs = function (c, cls, tabCls, inner, label) {
    return '<div class="' + cls + '" role="tablist" aria-label="' + (label || "Typing stats") + '">' + c.T.map(function (t) { return tabBtn(c, t, tabCls, inner(t)); }).join("") + "</div>";
  };
  var panel = function (c, cls) { return '<div class="' + cls + '" role="tabpanel" id="gpPanel" aria-labelledby="gpTab-' + c.tab + '">'; };

  /* Circular gauge (3/4 ring) used by several layouts */
  function gauge(t, r) {
    r = r || 80; var C = 2 * Math.PI * r;
    return '<svg viewBox="0 0 200 200" aria-hidden="true"><circle class="g-t" cx="100" cy="100" r="' + r + '" stroke-dasharray="' + (0.75 * C).toFixed(1) + " " + C.toFixed(1) + '"/><circle class="g-v" cx="100" cy="100" r="' + r + '" stroke-dasharray="' + (t.ratio * 0.75 * C).toFixed(1) + " " + C.toFixed(1) + '"/></svg>';
  }
  /* Full ring (RDR2 cores) */
  function ring(t, r) {
    r = r || 42; var C = 2 * Math.PI * r;
    return '<svg viewBox="0 0 100 100" aria-hidden="true"><circle class="g-t" cx="50" cy="50" r="' + r + '"/><circle class="g-v" cx="50" cy="50" r="' + r + '" stroke-dasharray="' + (t.ratio * C).toFixed(1) + " " + C.toFixed(1) + '" transform="rotate(-90 50 50)"/></svg>';
  }
  /* n-segment bar filled by ratio */
  function segs(ratio, n) {
    var on = Math.round(Math.max(0, Math.min(1, ratio || 0)) * n), o = "";
    for (var i = 0; i < n; i++) o += '<i class="' + (i < on ? "on" : "") + '"></i>';
    return '<span class="px-segs">' + o + "</span>";
  }

  /* Multiplayer race-position graph: 5 rows (1st at the top), one point per race (oldest left).
     A point is coloured by the finishing place: 1st-3rd blue, 4th gray, 5th red;
     each line segment blends from the colour of its start point to the colour of its end point. */
  function raceGraph(races, o) {
    o = o || {};
    var L = races.slice(-(o.max || 20));
    if (!L.length) return '<p class="gp-empty">' + (o.empty || "Finish a multiplayer race to draw your position graph.") + "</p>";
    var W = 640, H = 172, pl = 40, pr = 16, pt = 14, pb = 22, id = "rg" + (++seq);
    var X = function (i) { return L.length === 1 ? pl + (W - pl - pr) / 2 : pl + i * (W - pl - pr) / (L.length - 1); };
    var Y = function (p) { return pt + (Math.min(Math.max(p, 1), 5) - 1) * (H - pt - pb) / 4; };
    var kind = function (i) { return L[i].place <= 3 ? "up" : L[i].place === 4 ? "eq" : "down"; };
    var grid = "", defs = "", lines = "", dots = "", i;
    for (i = 1; i <= 5; i++) grid += '<line class="rg-gl" x1="' + pl + '" x2="' + (W - pr) + '" y1="' + Y(i).toFixed(1) + '" y2="' + Y(i).toFixed(1) + '"/><text class="rg-yl" x="' + (pl - 8) + '" y="' + (Y(i) + 4).toFixed(1) + '" text-anchor="end">' + nth(i) + "</text>";
    for (i = 1; i < L.length; i++) {
      var x0 = X(i - 1), y0 = Y(L[i - 1].place), x1 = X(i), y1 = Y(L[i].place), mx = (x0 + x1) / 2;
      defs += '<linearGradient id="' + id + "-" + i + '" gradientUnits="userSpaceOnUse" x1="' + x0.toFixed(1) + '" x2="' + x1.toFixed(1) + '" y1="0" y2="0"><stop offset="0" class="rg-s ' + kind(i - 1) + '"/><stop offset="1" class="rg-s ' + kind(i) + '"/></linearGradient>';
      lines += '<path class="rg-ln" stroke="url(#' + id + "-" + i + ')" d="M' + x0.toFixed(1) + " " + y0.toFixed(1) + " C" + mx.toFixed(1) + " " + y0.toFixed(1) + " " + mx.toFixed(1) + " " + y1.toFixed(1) + " " + x1.toFixed(1) + " " + y1.toFixed(1) + '"/>';
    }
    L.forEach(function (r, k) { dots += '<circle class="rg-pt ' + kind(k) + '" cx="' + X(k).toFixed(1) + '" cy="' + Y(r.place).toFixed(1) + '" r="4.5"><title>Race ' + (races.length - L.length + k + 1) + ": " + nth(r.place) + " of " + r.players + " · " + r.wpm + " WPM</title></circle>"; });
    return '<svg class="rg" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Your finishing position in your last ' + L.length + ' races"><defs>' + defs + "</defs>" + grid + lines + dots +
      '<text class="rg-xl" x="' + pl + '" y="' + (H - 4) + '">older</text><text class="rg-xl" x="' + (W - pr) + '" y="' + (H - 4) + '" text-anchor="end">latest</text></svg>' +
      '<div class="rg-key"><span><i class="up"></i>1st–3rd</span><span><i class="eq"></i>4th</span><span><i class="down"></i>5th</span></div>';
  }

  /* Progress line of the last sessions */
  function journey(v) {
    if (v.length < 2) return '<p class="gp-empty">Your progress line appears after a couple of sessions.</p>';
    var W = 600, H = 70, max = Math.max.apply(null, v), min = Math.min.apply(null, v), r = max - min || 1;
    var pts = v.map(function (y, i) { return [(i / (v.length - 1)) * W, H - 8 - ((y - min) / r) * (H - 16)]; });
    var line = pts.map(function (p, i) { return (i ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1); }).join(" "), last = pts[pts.length - 1];
    return '<div class="spark-w"><svg class="gp-spark" viewBox="0 0 ' + W + " " + H + '" preserveAspectRatio="none" aria-hidden="true"><path d="' + line + " L" + W + " " + H + ' L0 ' + H + 'Z" class="gp-sa"/><path d="' + line + '" class="gp-sl"/></svg><span class="gp-dot" style="left:' + (last[0] / W * 100) + "%;top:" + (last[1] / H * 100) + '%"></span></div>';
  }

  /* Achievement tiles: earned ones first (newest first), then locked ones, up to n */
  function achPick(c, n) { return c.ach.got.concat(c.ach.locked).slice(0, n); }
  function achTitle(a) { return esc(a.title) + " — " + esc(a.desc) + (a.got ? "" : " (locked)"); }

  /* Latest races, newest first */
  var recent = function (c, n) { return c.races.slice(-n).reverse(); };
  var placeWord = function (r) { return nth(r.place) + " of " + r.players; };
  var raceTitle = function (r) { return placeWord(r) + " · " + r.wpm + " WPM · " + r.acc + "%"; };

  function head(c, cls, inner) { return '<header class="' + cls + '">' + inner + "</header>"; }
  var nameBlock = function (c, tag) { return "<h2>" + esc(c.name) + "</h2><p class=\"" + (c.warn ? "is-warn" : "") + "\">" + esc(c.sub) + "</p>"; };
  var emb = function (c) { return '<div class="px-emb">' + c.emb("gp-emb") + c.pen + "</div>"; };

  var L = {};

  /* ============================ DEFAULT (casual themes) ============================
     Clean dashboard: header with the XP bar, four equal stat cards (all four values visible), then a detail gauge,
     key stats, achievements, race graph and progress line. */
  L.def = function (c) {
    var t = c.cur;
    var h = head(c, "d-head", emb(c) + '<div class="d-who">' + nameBlock(c) + "</div>" + xpBlock(c, "LV " + c.x.level, "d-xpb") + '<div class="d-act">' + c.action + "</div>");
    if (!c.full) return h;
    var tb = tabs(c, "d-tabs", "d-tab", function (x) {
      return ico(x.icon) + "<small>" + x.label + "</small><b>" + x.val + '</b><span class="d-mini"><i style="width:' + Math.round(x.ratio * 100) + '%"></i></span>';
    });
    var det = panel(c, "d-detail") + '<div class="d-gauge">' + gauge(t) + "<div><b>" + t.val + "</b><small>" + t.unit + '</small></div></div><div class="d-say"><h3>' + t.title + "</h3><p>" + t.line + "</p>" + t.chip + '</div><div class="d-wm" aria-hidden="true">' + ico(t.icon) + "</div></div>";
    var rows = '<section class="d-card d-rows"><h3>Key stats</h3>' + c.rows.map(function (r) { return '<div class="d-row">' + ico(r.icon) + "<span>" + r.label + "</span><b>" + r.val + "</b><em>" + r.note + "</em></div>"; }).join("") + "</section>";
    var ach = '<section class="d-card d-ach"><h3>Achievements <em>' + c.ach.count + " / " + c.ach.total + '</em></h3><div class="d-bdgs">' + achPick(c, 12).map(function (a) { return '<span class="gp-bdg t-' + esc(String(a.tier).toLowerCase()) + (a.got ? "" : " off") + '" title="' + achTitle(a) + '">' + esc(a.icon) + "</span>"; }).join("") + "</div><p>" + c.ach.line + "</p></section>";
    var mp = '<section class="d-card d-mp"><h3>Multiplayer history <em>' + fmt(c.o.races) + " races · " + fmt(c.o.wins) + " won</em></h3>" + raceGraph(c.races) + "</section>";
    var jr = '<section class="d-card d-jr"><h3>Your typing journey</h3>' + journey(c.spark) + "</section>";
    return h + '<div class="d-body">' + tb + '<div class="d-grid">' + det + rows + ach + mp + jr + "</div></div>";
  };

  /* ===================== GTA — the pause-menu "Stats" page + Online rank bar ===================== */
  L["pt-gta"] = function (c) {
    var t = c.cur;
    var h = head(c, "gt-top", '<div class="gt-who">' + emb(c) + "<div><small>PLAYER</small>" + nameBlock(c) + "</div></div>" + xpBlock(c, "RANK " + c.x.level, "gt-rp") + '<div class="gt-act">' + c.action + "</div>");
    if (!c.full) return h;
    var tb = tabs(c, "gt-tabs", "gt-tab", function (x) { return "<small>" + x.label.toUpperCase() + "</small><b>" + x.val + "</b>"; });
    var list = '<section class="gt-list"><h3>STATS</h3>' + c.rows.map(function (r) { return '<div class="gt-row"><span>' + r.label.toUpperCase() + "</span><b>" + r.val + "</b></div>"; }).join("") + "</section>";
    var sel = panel(c, "gt-panel") + "<h3>" + t.title.toUpperCase() + '</h3><div class="gt-big"><b>' + t.val + "</b><small>" + t.unit + "</small></div>" + segs(t.ratio, 20) + "<p>" + t.line + "</p>" + t.chip + "</div>";
    var med = '<section class="gt-medals"><h3>AWARDS <em>' + c.ach.count + "/" + c.ach.total + '</em></h3><div class="gt-mrow">' + achPick(c, 10).map(function (a) { return '<span class="gt-m t-' + esc(String(a.tier).toLowerCase()) + (a.got ? "" : " off") + '" title="' + achTitle(a) + '">' + esc(a.icon) + "</span>"; }).join("") + "</div></section>";
    var on = '<section class="gt-online"><h3>ONLINE · RACE RESULTS <em>' + fmt(c.o.races) + " races · " + fmt(c.o.wins) + " wins</em></h3>" + raceGraph(c.races) + "</section>";
    return h + '<div class="gt-body">' + tb + '<div class="gt-main"><div class="gt-left">' + list + "</div><div class=\"gt-right\">" + sel + med + "</div></div>" + on + "</div>";
  };

  /* ===================== GENSHIN — Adventure Handbook / Profile in the Paimon menu ===================== */
  L["pt-genshin"] = function (c) {
    var t = c.cur;
    var h = head(c, "gs-head", '<div class="gs-orn" aria-hidden="true"></div>' + emb(c) + '<div class="gs-who"><small>Adventurer</small>' + nameBlock(c) + "</div>" + xpBlock(c, "AR " + c.x.level, "gs-ar") + '<div class="gs-act">' + c.action + "</div>");
    if (!c.full) return h;
    var tb = tabs(c, "gs-tabs", "gs-tab", function (x) { return '<i class="gs-dia">' + ico(x.icon) + "</i><span>" + x.label + "</span><b>" + x.val + "</b>"; });
    var star = ""; for (var i = 0; i < 5; i++) star += '<i class="' + (i < stars(t.ratio) ? "on" : "") + '">★</i>';
    var show = panel(c, "gs-show") + '<div class="gs-ringw"><svg viewBox="0 0 220 220" aria-hidden="true"><circle class="gs-r1" cx="110" cy="110" r="100"/><circle class="gs-r2" cx="110" cy="110" r="86"/>' + '<circle class="g-v" cx="110" cy="110" r="93" transform="rotate(-90 110 110)" stroke-dasharray="' + (t.ratio * 2 * Math.PI * 93).toFixed(1) + " " + (2 * Math.PI * 93).toFixed(1) + '"/></svg><div class="gs-num"><b>' + t.val + "</b><small>" + t.unit + "</small></div></div>" +
      '<div class="gs-text"><h3>' + t.title + '</h3><div class="gs-stars" aria-label="' + stars(t.ratio) + ' of 5 stars">' + star + "</div><p>" + t.line + "</p>" + t.chip + "</div></div>";
    var rec = '<section class="gs-card gs-record"><h3>Adventure Record</h3>' + c.rows.map(function (r) { return '<div class="gs-row"><span>' + r.label + "</span><b>" + r.val + "</b></div>"; }).join("") + "</section>";
    var ach = '<section class="gs-card gs-ach"><h3>Achievements</h3><div class="gs-count"><b>' + c.ach.count + "</b><span>/ " + c.ach.total + '</span></div><div class="gs-bdgs">' + achPick(c, 8).map(function (a) { return '<span class="gs-b t-' + esc(String(a.tier).toLowerCase()) + (a.got ? "" : " off") + '" title="' + achTitle(a) + '">' + esc(a.icon) + "</span>"; }).join("") + "</div><p>" + c.ach.line + "</p></section>";
    var abyss = '<section class="gs-card gs-abyss"><h3>Spiral Abyss <em>★ for every podium</em></h3>' + raceGraph(c.races) + '<div class="gs-floors">' + recent(c, 4).map(function (r, k) { var s = r.place === 1 ? 3 : r.place === 2 ? 2 : r.place === 3 ? 1 : 0; return '<div class="gs-fl"><span>Chamber ' + (c.races.length - k) + "</span><em>" + raceTitle(r) + "</em><b>" + "★".repeat(s) + '<u>' + "★".repeat(3 - s) + "</u></b></div>"; }).join("") + "</div></section>";
    return h + '<div class="gs-body">' + tb + '<div class="gs-main">' + show + '<div class="gs-side">' + ach + rec + "</div></div>" + abyss + '<section class="gs-card gs-jr"><h3>Journey</h3>' + journey(c.spark) + "</section></div>";
  };

  /* ===================== CYBERPUNK 2077 — Character screen: Street Cred, attributes, perks ===================== */
  L["pt-cp2077"] = function (c) {
    var t = c.cur;
    var h = head(c, "cp-head", '<div class="cp-port">' + emb(c) + '</div><div class="cp-who"><small>// HANDLE</small>' + nameBlock(c) + "</div>" + xpBlock(c, '<i class="cp-hex">' + c.x.level + "</i>STREET CRED", "cp-xp") + '<div class="cp-act">' + c.action + "</div>");
    if (!c.full) return h;
    var tb = tabs(c, "cp-attrs", "cp-attr", function (x) { return '<span class="cp-ahex"><b>' + x.val + "</b></span><small>" + x.label.toUpperCase() + "</small>"; }, "Attributes");
    var det = panel(c, "cp-detail") + '<div class="cp-dh"><small>ATTRIBUTE</small><h3>' + t.title.toUpperCase() + '</h3></div><div class="cp-dv"><b>' + t.val + "</b><span>" + t.unit + "</span></div>" + segs(t.ratio, 24) + "<p>" + t.line + "</p>" + t.chip + "</div>";
    var perks = '<section class="cp-perks"><h3>PERKS <em>' + c.ach.count + " / " + c.ach.total + '</em></h3><div class="cp-hexes">' + achPick(c, 12).map(function (a) { return '<span class="cp-h t-' + esc(String(a.tier).toLowerCase()) + (a.got ? "" : " off") + '" title="' + achTitle(a) + '"><i>' + esc(a.icon) + "</i></span>"; }).join("") + "</div></section>";
    var skills = '<section class="cp-skills"><h3>SKILLS</h3>' + c.rows.map(function (r) { return '<div class="cp-sk"><span>' + r.label.toUpperCase() + "</span><b>" + r.val + "</b></div>"; }).join("") + "</section>";
    var gigs = '<section class="cp-gigs"><h3>GIGS · NETWATCH LOG <em>' + fmt(c.o.races) + " jobs · " + fmt(c.o.wins) + " won</em></h3>" + raceGraph(c.races) + '<div class="cp-jobs">' + recent(c, 3).map(function (r) { return '<div><span>' + (r.place === 1 ? "COMPLETED" : r.place <= 3 ? "PARTIAL" : "FAILED") + "</span><b>" + raceTitle(r) + "</b></div>"; }).join("") + "</div></section>";
    return h + '<div class="cp-body">' + tb + '<div class="cp-main">' + det + perks + "</div>" + '<div class="cp-low">' + skills + gigs + "</div></div>";
  };

  /* ===================== ELDEN RING — Status screen, Great Runes, summons ===================== */
  L["pt-elden"] = function (c) {
    var t = c.cur;
    var h = head(c, "er-head", '<div class="er-crest">' + emb(c) + '</div><div class="er-who"><small>Tarnished</small>' + nameBlock(c) + "</div>" + xpBlock(c, "Level " + c.x.level, "er-rn") + '<div class="er-act">' + c.action + "</div>");
    if (!c.full) return h;
    var tb = tabs(c, "er-tabs", "er-tab", function (x) { return "<span>" + x.label + "</span><b>" + x.val + "</b><i></i>"; });
    var st = '<section class="er-status"><div class="er-title"><span>Status</span></div>' + panel(c, "er-sel") + '<div class="er-name">' + t.title + '</div><div class="er-val"><b>' + t.val + "</b><small>" + t.unit + "</small></div><p>" + t.line + "</p>" + t.chip + "</div>" +
      '<div class="er-rows">' + c.rows.map(function (r) { return '<div class="er-row"><span>' + r.label + "</span><b>" + r.val + "</b></div>"; }).join("") + "</div></section>";
    var runes = '<section class="er-runes"><div class="er-title"><span>Great Runes <em>' + c.ach.count + " / " + c.ach.total + '</em></span></div><div class="er-rg">' + achPick(c, 12).map(function (a) { return '<span class="er-r t-' + esc(String(a.tier).toLowerCase()) + (a.got ? "" : " off") + '" title="' + achTitle(a) + '">' + esc(a.icon) + "</span>"; }).join("") + "</div><p>" + c.ach.line + "</p></section>";
    var last = c.races[c.races.length - 1];
    var sum = '<section class="er-summons"><div class="er-title"><span>Summons <em>' + fmt(c.o.races) + " battles · " + fmt(c.o.wins) + " felled</em></span></div>" + (last && last.place === 1 ? '<div class="er-felled"><span>ENEMY FELLED</span></div>' : "") + raceGraph(c.races) + "</section>";
    return h + '<div class="er-body">' + tb + '<div class="er-main">' + st + runes + "</div>" + sum + "</div>";
  };

  /* ===================== ROBLOX — web profile: header card, tabs, Badges, Statistics, Experiences ===================== */
  L["pt-roblox"] = function (c) {
    var t = c.cur;
    var cnt = '<div class="rb-counts"><div><b>' + fmt(c.o.races) + "</b><span>Races</span></div><div><b>" + fmt(c.o.wins) + "</b><span>Wins</span></div><div><b>" + fmt(c.o.podiums) + "</b><span>Podiums</span></div></div>";
    var h = head(c, "rb-head", '<div class="rb-av">' + emb(c) + '</div><div class="rb-who">' + nameBlock(c) + cnt + "</div>" + xpBlock(c, "Lv " + c.x.level, "rb-xp") + '<div class="rb-act">' + c.action + "</div>");
    if (!c.full) return h;
    var tb = tabs(c, "rb-tabs", "rb-tab", function (x) { return ico(x.icon) + "<span>" + x.label + "</span><b>" + x.val + "</b>"; });
    var about = panel(c, "rb-card rb-about") + "<h3>About</h3><div class=\"rb-big\"><b>" + t.val + "</b><small>" + t.unit + "</small></div><h4>" + t.title + "</h4><p>" + t.line + "</p>" + t.chip + "</div>";
    var bdg = '<section class="rb-card rb-badges"><h3>Badges <em>' + c.ach.count + " / " + c.ach.total + '</em></h3><div class="rb-bg">' + achPick(c, 12).map(function (a) { return '<div class="rb-b' + (a.got ? "" : " off") + '" title="' + achTitle(a) + '"><span class="t-' + esc(String(a.tier).toLowerCase()) + '">' + esc(a.icon) + "</span><em>" + esc(a.title) + "</em></div>"; }).join("") + "</div></section>";
    var stt = '<section class="rb-card rb-stats"><h3>Statistics</h3>' + c.rows.map(function (r) { return '<div class="rb-sr"><span>' + r.label + "</span><b>" + r.val + "</b></div>"; }).join("") + "</section>";
    var ex = '<section class="rb-card rb-exp"><h3>Experiences <em>recent races</em></h3>' + (c.races.length ? '<div class="rb-tiles">' + recent(c, 8).map(function (r) { return '<div class="rb-tile p' + Math.min(r.place, 4) + '"><span class="rb-th">' + (r.place === 1 ? "🏆" : r.place <= 3 ? "🏅" : "⌨") + "</span><b>" + nth(r.place) + " place</b><em>" + r.wpm + " WPM · " + r.acc + "%</em></div>"; }).join("") + "</div>" : "") + raceGraph(c.races) + "</section>";
    return h + '<div class="rb-body">' + tb + '<div class="rb-grid">' + about + stt + bdg + ex + "</div></div>";
  };

  /* ===================== MINECRAFT — hotbar tabs, Advancements window, Statistics list, server list ===================== */
  L["pt-minecraft"] = function (c) {
    var t = c.cur, x = c.x;
    var xp = '<div class="mcp-xp"><span class="mcp-lvl" aria-label="Level ' + x.level + '">' + x.level + '</span><div class="mcp-bar" role="progressbar" aria-label="Experience" aria-valuemin="0" aria-valuemax="' + x.span + '" aria-valuenow="' + x.into + '"><i style="width:' + x.pct + '%"></i></div><span class="mcp-xt">' + fmt(x.into) + " / " + fmt(x.span) + " XP</span></div>";
    var h = '<header class="mcp-head"><div class="mcp-skin"><span class="mcp-slotbox">' + c.emb("gp-emb") + "</span>" + c.pen + '</div><div class="mcp-who"><h2><span class="mcp-plate">' + esc(c.name) + '</span></h2><p class="' + (c.warn ? "is-warn" : "") + '">' + esc(c.sub) + "</p></div>" + xp + '<div class="mcp-act">' + c.action + "</div></header>";
    if (!c.full) return h;
    // Hotbar: four slots, the chosen one gets the white selector frame
    var hb = tabs(c, "mcp-hotbar", "mcp-hslot", function (q) { return '<i class="mcp-hi">' + ico(q.icon) + "</i><span>" + q.label + "</span><b>" + q.val + "</b>"; }, "Typing stats");
    var kind = function (tier) { return tier === "Bronze" ? "task" : tier === "Silver" ? "goal" : "challenge"; };
    // Advancement tree: the chosen stat is the root, achievements hang off it in rows joined by lines
    var nodes = achPick(c, 12).map(function (a) { return '<span class="mcp-n ' + kind(a.tier) + (a.got ? " done" : "") + '" title="' + achTitle(a) + '"><i>' + esc(a.icon) + "</i></span>"; }).join("");
    var tree = panel(c, "mcp-tree") + '<div class="mcp-root"><span class="mcp-n challenge done" aria-hidden="true"><i>' + ico(t.icon) + '</i></span><div class="mcp-tip"><small>Advancement Made!</small><b>' + t.title + '</b><span class="mcp-val">' + t.val + " " + t.unit + "</span><em>" + t.line.replace(/<[^>]+>/g, "") + "</em>" + (t.chip ? '<div class="mcp-chip">' + t.chip + "</div>" : "") + '</div></div><div class="mcp-branch" aria-hidden="true"></div><div class="mcp-nodes">' + nodes + '</div><div class="mcp-prog"><span>' + c.ach.count + " / " + c.ach.total + " advancements</span><u><i style=\"width:" + (c.ach.total ? Math.round((c.ach.count / c.ach.total) * 100) : 0) + '%"></i></u></div></div>';
    var stat = '<section class="mcp-box mcp-stats"><h3>Statistics</h3><div class="mcp-list">' + c.rows.map(function (r, i) { return '<div class="mcp-sr' + (i % 2 ? " alt" : "") + '"><i class="mcp-si">' + ico(r.icon) + "</i><span>" + r.label + "</span><b>" + r.val + "</b></div>"; }).join("") + "</div></section>";
    var srv = '<section class="mcp-box mcp-servers"><h3>Multiplayer</h3><div class="mcp-list">' + (c.races.length ? recent(c, 4).map(function (r) { var bars = Math.max(1, 5 - (r.place - 1)); var bs = ""; for (var i = 1; i <= 5; i++) bs += '<i class="' + (i <= bars ? "on" : "") + '"></i>'; return '<div class="mcp-srv"><span class="mcp-ic">' + nth(r.place) + '</span><div><b>Race #' + (c.races.length - recent(c, 4).indexOf(r)) + "</b><em>" + raceTitle(r) + '</em></div><span class="mcp-bars" aria-hidden="true">' + bs + "</span></div>"; }).join("") : '<p class="gp-empty mcp-none">No servers joined yet. Finish a multiplayer race to add one.</p>') + '</div><div class="mcp-rg">' + raceGraph(c.races) + "</div></section>";
    var jr = '<section class="mcp-box mcp-jr"><h3>Your typing journey</h3><div class="mcp-in">' + journey(c.spark) + "</div></section>";
    return h + '<div class="mcp-win"><div class="mcp-title">Advancements</div>' + hb + tree + '</div><div class="mcp-low">' + stat + srv + "</div>" + jr;
  };

  /* ===================== RED DEAD REDEMPTION 2 — the journal: cores, honour-style meter, compendium ===================== */
  L["pt-rdr2"] = function (c) {
    var t = c.cur;
    var h = head(c, "rd-head", '<div class="rd-photo">' + emb(c) + '</div><div class="rd-who"><small>Outlaw</small>' + nameBlock(c) + "</div>" + xpBlock(c, "Rank " + c.x.level, "rd-honor") + '<div class="rd-act">' + c.action + "</div>");
    if (!c.full) return h;
    var tb = tabs(c, "rd-cores", "rd-core", function (x) { return '<span class="rd-ring">' + ring(x) + '<b>' + x.val + "</b></span><small>" + x.label + "</small>"; }, "Cores");
    var left = panel(c, "rd-page rd-left") + "<h3>" + t.title + "</h3><div class=\"rd-val\"><b>" + t.val + "</b><small>" + t.unit + "</small></div><p class=\"rd-note\">" + t.line + "</p>" + t.chip + '<div class="rd-ledger"><h4>Ledger</h4>' + c.rows.map(function (r) { return '<div class="rd-lr"><span>' + r.label + "</span><i></i><b>" + r.val + "</b></div>"; }).join("") + "</div></div>";
    var right = '<div class="rd-page rd-right"><h3>Compendium <em>' + c.ach.count + " / " + c.ach.total + "</em></h3><ul class=\"rd-comp\">" + achPick(c, 8).map(function (a) { return '<li class="' + (a.got ? "done" : "") + '" title="' + achTitle(a) + '"><u>' + (a.got ? "✔" : "") + "</u><span>" + esc(a.title) + "</span><em>" + esc(a.tier) + "</em></li>"; }).join("") + "</ul>" + '<h4>Telegrams · posse races <em>' + fmt(c.o.races) + " · " + fmt(c.o.wins) + " won</em></h4>" + raceGraph(c.races) + "</div>";
    return h + '<div class="rd-body">' + tb + '<div class="rd-book">' + left + right + "</div></div>";
  };

  /* ===================== VALORANT — Career page: player card, act stats, match history, collection ===================== */
  L["pt-valorant"] = function (c) {
    var t = c.cur;
    var card = '<aside class="va-card"><div class="va-art" aria-hidden="true"></div>' + emb(c) + '<div class="va-name">' + nameBlock(c) + '</div><div class="va-title">' + esc(c.x.rank.name) + "</div>" + xpBlock(c, "LEVEL " + c.x.level, "va-xp") + '<div class="va-act">' + c.action + "</div></aside>";
    if (!c.full) return '<div class="va-compact">' + card + "</div>";
    var tb = tabs(c, "va-tabs", "va-tab", function (x) { return "<small>" + x.label + "</small><b>" + x.val + "</b>"; });
    var det = panel(c, "va-detail") + '<div class="va-g">' + gauge(t) + "<div><b>" + t.val + "</b><small>" + t.unit + '</small></div></div><div class="va-say"><h3>' + t.title + "</h3><p>" + t.line + "</p>" + t.chip + "</div></div>";
    var car = '<section class="va-box va-career"><h3>Career</h3><div class="va-cells">' + c.rows.slice(0, 4).map(function (r) { return "<div><b>" + r.val + "</b><span>" + r.label + "</span></div>"; }).join("") + "</div></section>";
    var mh = '<section class="va-box va-mh"><h3>Match history <em>' + fmt(c.o.races) + " played · " + fmt(c.o.wins) + " won</em></h3>" + (c.races.length ? recent(c, 5).map(function (r) { return '<div class="va-m ' + (r.place <= Math.ceil(r.players / 2) ? "w" : "l") + '"><span class="va-r">' + (r.place === 1 ? "VICTORY" : r.place <= Math.ceil(r.players / 2) ? "TOP HALF" : "DEFEAT") + "</span><b>" + nth(r.place) + " / " + r.players + "</b><em>" + r.wpm + " WPM · " + r.acc + "%</em><i>" + short(r.t) + "</i></div>"; }).join("") : "") + raceGraph(c.races) + "</section>";
    var col = '<section class="va-box va-col"><h3>Collection <em>' + c.ach.count + " / " + c.ach.total + '</em></h3><div class="va-bg">' + achPick(c, 12).map(function (a) { return '<span class="va-b t-' + esc(String(a.tier).toLowerCase()) + (a.got ? "" : " off") + '" title="' + achTitle(a) + '">' + esc(a.icon) + "</span>"; }).join("") + "</div></section>";
    return '<div class="va-wrap">' + card + '<div class="va-right">' + tb + det + '<div class="va-two">' + car + col + "</div>" + mh + "</div></div>";
  };

  window.TPGameProfiles = { layouts: L, kit: { raceGraph: raceGraph, journey: journey, ico: ico } };
})();
