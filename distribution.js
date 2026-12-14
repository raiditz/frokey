/* Frokey · "where do you stand" graphs for the profile.
   Draws the anonymous histogram of every typist on Frokey (average speed, average accuracy, top speed, top accuracy) with a pin
   on the viewer's own number and the share of typists they are ahead of.
   Data: Supabase function typist_distribution() (anyone can read it, it holds counts only). The server builds it from verified typing tests
   (accounts with at least 3), so the browser never submits its own numbers. Until enough typists have joined (MIN_N) a reference curve is drawn instead
   and labelled as such, so the graph is never empty. Styles: profile-games.css (.gp-dist). */
(function () {
  "use strict";
  var MIN_N = 40, TTL = 15 * 60 * 1000, CACHE = "frokeyDist_v1", SIG = "frokeyDistSig_v1";
  var LB = function () { return window.TPLeaderboard; };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };

  /* metric id (profile tab) -> where its numbers live */
  var M = {
    avgW: { key: "avg_wpm", kind: "speed", unit: "WPM", what: "average speed", med: 50, sig: 0.34 },
    topW: { key: "top_wpm", kind: "speed", unit: "WPM", what: "top speed", med: 62, sig: 0.33 },
    avgA: { key: "avg_acc", kind: "acc", unit: "%", what: "average accuracy", med: 5, sig: 0.55 },
    topA: { key: "top_acc", kind: "acc", unit: "%", what: "top accuracy", med: 1.4, sig: 0.8 }
  };
  var SPEED_N = 151, ACC_N = 101; // buckets: 0..150 WPM, 50.0..100.0 % in steps of 0.5

  /* ---------- reference curves (log-normal shapes of typing speed and error rate) ---------- */
  var refCache = {};
  function reference(id) {
    if (refCache[id]) return refCache[id];
    var m = M[id], out = [], i, tot = 0, mu = Math.log(m.med);
    var n = m.kind === "speed" ? SPEED_N : ACC_N;
    for (i = 0; i < n; i++) {
      var x = m.kind === "speed" ? Math.max(i, 0.5) : Math.max(50 - i / 2, 0.25); // speed, or error % for accuracy
      var v = Math.exp(-Math.pow(Math.log(x) - mu, 2) / (2 * m.sig * m.sig)) / x;
      out.push(v); tot += v;
    }
    refCache[id] = out.map(function (v) { return (v / tot) * 10000; });
    return refCache[id];
  }

  /* ---------- data ---------- */
  var data = null, loading = false, failed = false;
  function readCache() { try { var c = JSON.parse(localStorage.getItem(CACHE) || "null"); return c && c.d && Date.now() - c.t < TTL ? c.d : null; } catch (_) { return null; } }
  function ok(d) { return d && typeof d.n === "number" && Array.isArray(d.avg_wpm) && d.avg_wpm.length === SPEED_N && Array.isArray(d.avg_acc) && d.avg_acc.length === ACC_N; }
  function load() {
    if (data || loading || failed) return;
    var c = readCache(); if (ok(c)) { data = c; return; }
    if (!LB() || !LB().configured || !LB().configured() || !LB().publicRpc) return;
    loading = true;
    LB().publicRpc("typist_distribution").then(function (d) {
      loading = false;
      if (ok(d)) { data = d; try { localStorage.setItem(CACHE, JSON.stringify({ t: Date.now(), d: d })); } catch (_) {} window.dispatchEvent(new CustomEvent("tn:dist")); }
      else failed = true;
    }, function () { loading = false; failed = true; });
  }
  function counts(id) {
    load();
    var real = data && data.n >= MIN_N && data[M[id].key];
    return real ? { c: data[M[id].key], n: data.n, real: true } : { c: reference(id), n: data ? data.n : 0, real: false };
  }

  /* The community graph is built by the server from typing tests it has verified. The browser sends nothing to it: publish() stays
     only so older callers keep working. */
  function publish() {}

  /* ---------- maths ---------- */
  function bucketOf(id, v) {
    var m = M[id];
    return m.kind === "speed" ? Math.max(0, Math.min(SPEED_N - 1, Math.floor(v))) : Math.max(0, Math.min(ACC_N - 1, Math.floor((v - 50) * 2)));
  }
  /* Share of typists the viewer is ahead of. Accuracy favours the typist: everyone level with them counts as beaten, so a
     perfect 100% is ahead of 100% of typists (nobody can be "behind" others who have the same accuracy). Speed splits ties. */
  function percentile(c, b, favour) {
    var tot = 0, below = 0, i;
    for (i = 0; i < c.length; i++) { tot += c[i]; if (i < b) below += c[i]; }
    return tot ? Math.min(100, ((below + (favour ? c[b] : c[b] / 2)) / tot) * 100) : 0;
  }
  function smooth(c, r) {
    var R = Math.ceil(r * 2), out = [], w = [], i, j, s = 0;
    for (j = -R; j <= R; j++) { var g = Math.exp(-(j * j) / (2 * r * r)); w.push(g); s += g; }
    for (i = 0; i < c.length; i++) {
      var acc = 0;
      for (j = -R; j <= R; j++) acc += c[Math.min(c.length - 1, Math.max(0, i + j))] * w[j + R];
      out.push(acc / s);
    }
    return out;
  }

  /* ---------- drawing ---------- */
  var seq = 0;
  function chart(id, value) {
    var m = M[id], src = counts(id), c = src.c, speed = m.kind === "speed";
    var W = 720, H = 250, pl = 16, pr = 46, pt = 40, pb = 30, id2 = "gd" + (++seq);
    var lo = speed ? 0 : 20, hi = speed ? 150 : 100; // visible bucket range (accuracy: 60 % … 100 %)
    var i0 = lo, i1 = speed ? SPEED_N - 1 : ACC_N - 1, n = i1 - i0;
    var X = function (i) { return pl + ((i - i0) / n) * (W - pl - pr); };
    var sm = smooth(c, speed ? 2.4 : 1.6), mx = 0, tot = 0, i;
    for (i = i0; i <= i1; i++) if (sm[i] > mx) mx = sm[i];
    for (i = 0; i < c.length; i++) tot += c[i];
    mx = mx || 1;
    var Y = function (v) { return H - pb - (v / mx) * (H - pt - pb - 6); };
    var YP = function (p) { return H - pb - (p / 100) * (H - pt - pb - 6); };
    var line = "", cum = "", run = 0, k;
    for (k = 0; k < i0; k++) run += c[k];
    for (i = i0; i <= i1; i++) {
      line += (i === i0 ? "M" : "L") + X(i).toFixed(1) + " " + Y(sm[i]).toFixed(1);
      run += c[i];
      cum += (i === i0 ? "M" : "L") + X(i).toFixed(1) + " " + YP(tot ? (run / tot) * 100 : 0).toFixed(1);
    }
    var base = H - pb, area = line + "L" + X(i1).toFixed(1) + " " + base + "L" + X(i0).toFixed(1) + " " + base + "Z";
    var has = value != null && isFinite(value), b = has ? bucketOf(id, value) : 0, ux = has ? X(Math.max(i0, Math.min(i1, b)) + 0.5) : 0;
    var pct = has ? percentile(c, b, !speed) : null;
    // grid + ticks
    var grid = "", ticks = speed ? [0, 25, 50, 75, 100, 125, 150] : [60, 70, 80, 90, 100];
    ticks.forEach(function (t) {
      var bi = speed ? t : (t - 50) * 2;
      grid += '<line class="gd-v" x1="' + X(bi).toFixed(1) + '" x2="' + X(bi).toFixed(1) + '" y1="' + pt + '" y2="' + base + '"/><text class="gd-x" x="' + X(bi).toFixed(1) + '" y="' + (H - 9) + '" text-anchor="middle">' + t + (speed ? "" : "%") + "</text>";
    });
    [0, 50, 100].forEach(function (p) { grid += '<text class="gd-y" x="' + (W - pr + 8) + '" y="' + (YP(p) + 4).toFixed(1) + '">' + p + "%</text>"; });
    var pin = "";
    if (has) {
      var label = "You · " + (speed ? (Math.round(value * 10) / 10).toString().replace(/\.0$/, "") + " WPM" : value.toFixed(1) + "%"), bw = 14 + label.length * 7.2;
      var bx = Math.max(pl, Math.min(W - pr - bw, ux - bw / 2)), cy = YP(pct);
      pin = '<line class="gd-you" x1="' + ux.toFixed(1) + '" x2="' + ux.toFixed(1) + '" y1="' + (pt - 4) + '" y2="' + base + '"/>' +
        '<g class="gd-pin" transform="translate(' + bx.toFixed(1) + ' 6)"><rect width="' + bw.toFixed(0) + '" height="24" rx="12"/><text x="' + (bw / 2).toFixed(0) + '" y="16.5" text-anchor="middle">' + esc(label) + "</text></g>" +
        '<path class="gd-tip" d="M' + (ux - 5).toFixed(1) + " " + (pt - 14) + "L" + (ux + 5).toFixed(1) + " " + (pt - 14) + "L" + ux.toFixed(1) + " " + (pt - 6) + 'Z"/>' +
        '<circle class="gd-dot" cx="' + ux.toFixed(1) + '" cy="' + cy.toFixed(1) + '" r="5"/>';
    }
    var svg = '<svg class="gd" viewBox="0 0 ' + W + " " + H + '" role="img" aria-label="Where your ' + esc(m.what) + ' stands among typists">' +
      '<defs><linearGradient id="' + id2 + 'a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="gd-s1"/><stop offset="1" class="gd-s2"/></linearGradient>' +
      '<clipPath id="' + id2 + 'c"><rect x="0" y="0" width="' + (has ? ux.toFixed(1) : 0) + '" height="' + H + '"/></clipPath></defs>' + grid +
      '<path class="gd-area" d="' + area + '"/>' + (has ? '<path class="gd-ahead" clip-path="url(#' + id2 + 'c)" fill="url(#' + id2 + 'a)" d="' + area + '"/>' : "") +
      '<path class="gd-edge" d="' + line + '"/><path class="gd-cum" d="' + cum + '"/><line class="gd-base" x1="' + pl + '" x2="' + (W - pr) + '" y1="' + base + '" y2="' + base + '"/>' + pin + "</svg>";
    return { svg: svg, pct: pct, real: src.real, n: src.n };
  }

  /* One card for the selected profile tab. t = the tab model from profile-ui.js; value = the number to pin. */
  function card(tabId, value, signedIn) {
    var m = M[tabId]; if (!m) return "";
    var ch = chart(tabId, value), top = ch.pct == null ? null : Math.max(0.1, 100 - ch.pct);
    var line = ch.pct == null
      ? "Finish a session to see where you stand."
      : "Your " + m.what + " beats <b>" + ch.pct.toFixed(1) + "%</b> of typists.";
    var tag = ch.real ? "Frokey typists · " + ch.n.toLocaleString() : "Typist curve";
    return '<section class="gp-dist" aria-label="Where you stand"><div class="gd-top"><h3>Where you stand</h3><span class="gd-tag">' + esc(tag) + "</span></div>" +
      ch.svg + '<div class="gd-foot"><p>' + line + "</p>" + (top != null ? '<span class="gd-chip">Top ' + (top < 10 ? top.toFixed(1) : Math.round(top)) + "%</span>" : "") + "</div></section>";
  }

  window.TNDist = { card: card, publish: publish, load: load, percentile: function (id, v) { return percentile(counts(id).c, bucketOf(id, v), M[id].kind === "acc"); }, M: M };
  document.addEventListener("DOMContentLoaded", load);
})();
