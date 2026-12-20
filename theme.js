/* Applies the saved site-wide theme before first paint (loaded in <head> on every page).
*/
(function () {
  var ids = ["typenets", "dark", "serika", "nord", "dracula", "solarized-dark", "solarized-light", "gruvbox", "monokai", "ocean", "forest", "sunset", "rose", "lavender", "mint", "coffee", "midnight", "cyberpunk", "sand", "terminal", "sky", "peach", "aurora", "graphite"], id = "typenets";
  var byId = {};

  try { var v = localStorage.getItem("typenetsTypingTheme_v1"); if (ids.indexOf(v) > -1 || byId[v]) id = v; } catch (e) {}
  document.documentElement.setAttribute("data-tt-theme", id);

  /* No flash of the wrong theme or of an older layout: the page stays hidden (only for a moment) until the deferred
     scripts have built the theme world and the first paint is ready. A timer guarantees it always shows. */
  try {
    var st = document.createElement("style");
    st.textContent = "html.tn-boot body{opacity:0}html.tn-ready body{opacity:1;transition:opacity .12s ease-out}";
    document.head.appendChild(st);
    var root = document.documentElement, bg = byId[id] ? byId[id].c[0] : null, done = false;
    if (bg) root.style.backgroundColor = bg;
    root.classList.add("tn-boot");
    var show = function () { if (done) return; done = true; root.classList.remove("tn-boot"); root.classList.add("tn-ready"); };
    document.addEventListener("DOMContentLoaded", function () { requestAnimationFrame(function () { requestAnimationFrame(show); }); });
    setTimeout(show, 1500);
  } catch (e) { document.documentElement.classList.remove("tn-boot"); }

})();
