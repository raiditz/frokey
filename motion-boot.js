/* Frokey motion – boot (runs synchronously in <head>, before first paint).
   Page transitions, decided by the page you are going TO:
     A · navigation pages (Home, Practice, Typing test, Fun Zone, Statistics, Settings, Help)  -> column curtain
     B · company pages (About, Contact, Privacy, Terms)                                          -> circular sheet
     other pages (Leaderboard, Multiplayer, ...)                                                  -> no transition at all
   A / B play only the FIRST time a page is opened in this browser session (sessionStorage "fk-seen", cleared when the
   tab is closed). Every later visit of an already-seen page uses the quick fade-and-glide (C).
   1) If the visitor arrived through a transition, the curtain is already closed so there is no flash.
   2) On the first visit of a session to the home page, the "connecting" loader is shown.
   Everything is skipped for people who prefer reduced motion. */
(function () {
  var d = document, root = d.documentElement, ss = null;
  try { ss = window.sessionStorage; } catch (e) {}
  var still = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  window.FK = window.FK || {};
  FK.still = still;
  if (still) { root.classList.add("fk-still"); try { ss && ss.removeItem("fk-nav"); } catch (e) {} return; }

  var path = location.pathname.replace(/\.html$/, "").replace(/\/index$/, "/").replace(/(.)\/$/, "$1") || "/";
  var nav = null;
  try { var raw = ss && ss.getItem("fk-nav"); nav = raw ? JSON.parse(raw) : null; ss && ss.removeItem("fk-nav"); } catch (e) { nav = null; }

  /* remember this page as visited (also for direct loads, reloads and the back button) */
  try {
    var seen = JSON.parse((ss && ss.getItem("fk-seen")) || "[]");
    if (seen.indexOf(path) < 0) { seen.push(path); ss && ss.setItem("fk-seen", JSON.stringify(seen)); }
  } catch (e) {}

  var isHome = path === "/";
  var boot = false;
  try { boot = isHome && !nav && ss && !ss.getItem("fk-booted"); } catch (e) {}

  function el(cls, html) { var n = d.createElement("div"); n.className = cls; if (html) n.innerHTML = html; return n; }

  if (nav && nav.k === "nav") {
    /* closed column curtain, already showing the page name; motion.js opens it once the page is ready */
    var w = el("fk-wipe fk-closed", '<div class="fk-cols"><i></i><i></i><i></i><i></i><i></i></div><div class="fk-wipe-label"><small></small><b></b></div>');
    w.querySelector("small").textContent = nav.i || "";
    w.querySelector("b").textContent = nav.n || "";
    root.appendChild(w);
    root.classList.add("fk-arrive");
    FK.arrive = true;
  } else if (nav && nav.k === "co") {
    var sh = el("fk-sheet fk-closed", '<div class="fk-sheet-bg"></div><div class="fk-sheet-label"><small>Company</small><b></b></div>');
    sh.querySelector("b").textContent = nav.n || "";
    root.appendChild(sh);
    root.classList.add("fk-arrive");
    FK.arrive = true;
  } else if (nav && nav.k === "q") {
    root.classList.add("fk-q-in");
    FK.quick = true;
  } else if (boot) {
    try { ss.setItem("fk-booted", "1"); } catch (e) {}
    var L = el("fk-loader",
      '<div class="fk-l-top"><span class="fk-l-brand">frokey</span><span class="fk-l-state" id="fkState">connecting<i>.</i><i>.</i><i>.</i></span></div>' +
      '<div class="fk-l-term" id="fkTerm" aria-hidden="true"></div>' +
      '<div class="fk-l-word" id="fkWord" aria-hidden="true"></div>' +
      '<div class="fk-l-bottom"><span class="fk-l-hint">press any key to skip</span><b class="fk-l-count" id="fkCount">000</b></div>' +
      '<div class="fk-l-bar"><i id="fkBar"></i></div>');
    L.setAttribute("role", "status");
    L.setAttribute("aria-label", "Loading Frokey");
    root.appendChild(L);
    root.classList.add("fk-loading");
    FK.loading = true;
  }
})();
