/* Frokey · profile screen.
   profile-ui.js collects the data (XP, the four speed/accuracy stats, achievements, race history, extra stats) into one
   context object `c` and asks THIS file for the layout. Every number shown is computed from the player's own data.
   Styles: profile-games.css */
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

  window.TPGameProfiles = { layouts: L, kit: { raceGraph: raceGraph, journey: journey, ico: ico } };
})();
