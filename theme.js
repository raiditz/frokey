/* Applies the saved site-wide theme before first paint (loaded in <head> on every page).
   Also owns the list of PREMIUM game themes (window.TNPremium) and loads each one's Google Fonts on demand
   (window.TNThemeFonts). To add a premium theme: add an entry below, a CSS block in styles.css (section 17). */
(function () {
  var ids = ["typenets", "dark", "serika", "nord", "dracula", "solarized-dark", "solarized-light", "gruvbox", "monokai", "ocean", "forest", "sunset", "rose", "lavender", "mint", "coffee", "midnight", "cyberpunk", "sand", "terminal", "sky", "peach", "aurora", "graphite"], id = "typenets";
  var G = "https://fonts.googleapis.com/css2?";
  /* c = [background, untyped text, typed text, accent]; fonts = Google Fonts query; banner = Settings card preview */
  var PT = [
    { id: "pt-gta", name: "Grand Theft Auto", vibe: "Vice City neon", c: ["#12062b", "#8a67b8", "#fff1fb", "#ff4fa3"], head: "'Bungee',sans-serif", body: "'Space Mono',monospace", w: 400, fonts: "family=Bungee&family=Rubik:wght@400;500;600;700&family=Space+Mono:wght@400;700",
      banner: "radial-gradient(circle 46px at 50% 92%, #ffd66e, #ff4fa3 60%, transparent 72%), linear-gradient(180deg,#12062b,#51136b 78%,#ff4fa3)" },
    { id: "pt-genshin", name: "Genshin Impact", vibe: "Teyvat daylight", c: ["#f4efe3", "#a39f8c", "#2d3552", "#b8903f"], head: "'Marcellus',serif", body: "'Lora',serif", w: 400, ls: ".02em", fonts: "family=Marcellus&family=Nunito:wght@400;600;700&family=Lora:wght@400;500;600",
      banner: "radial-gradient(circle at 15% 15%, rgba(112,200,226,.6), transparent 50%), radial-gradient(circle at 90% 20%, rgba(255,216,140,.8), transparent 45%), linear-gradient(180deg,#f8f3e7,#dfe9ee)", dark: false },
    { id: "pt-cp2077", name: "Cyberpunk 2077", vibe: "Night City glitch", c: ["#070707", "#666439", "#f6f3d6", "#fcee0a"], head: "'Rajdhani',sans-serif", body: "'JetBrains Mono',monospace", w: 700, tt: "uppercase", ls: ".06em", fonts: "family=Rajdhani:wght@500;600;700&family=Exo+2:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500",
      banner: "repeating-linear-gradient(0deg, rgba(255,255,255,.06) 0 1px, transparent 1px 3px), radial-gradient(circle at 100% 0%, rgba(0,240,255,.35), transparent 50%), radial-gradient(circle at 0% 100%, rgba(255,0,60,.3), transparent 50%), #070707" },
    { id: "pt-elden", name: "Elden Ring", vibe: "Erdtree golden light", c: ["#0b0906", "#6c614a", "#f0e4c4", "#e8c26c"], head: "'Cormorant SC',serif", body: "'EB Garamond',serif", w: 600, ls: ".04em", fonts: "family=Cormorant+SC:wght@500;600;700&family=EB+Garamond:wght@400;500;600",
      banner: "conic-gradient(from 180deg at 50% -5%, transparent 0 8%, rgba(232,194,108,.45) 10% 12%, transparent 14% 22%, rgba(232,194,108,.3) 24% 26%, transparent 28% 72%, rgba(232,194,108,.3) 74% 76%, transparent 78% 86%, rgba(232,194,108,.45) 88% 90%, transparent 92%), #0b0906" },
    { id: "pt-roblox", name: "Roblox", vibe: "Blocky playground", c: ["#1b1d23", "#6e7686", "#f4f6fa", "#00b06f"], head: "'Fredoka',sans-serif", body: "'Nunito',sans-serif", w: 600, fonts: "family=Fredoka:wght@400;500;600;700&family=Nunito:wght@400;600;700;800",
      banner: "linear-gradient(#5a8f3c 0 9px,#7a5a3a 9px 20px) bottom/100% 20px no-repeat, linear-gradient(#2d6fd6,#2d6fd6) 66% 66%/22px 22px no-repeat, linear-gradient(#e2231a,#e2231a) 80% 66%/22px 22px no-repeat, linear-gradient(#00b06f,#00b06f) 73% 30%/22px 22px no-repeat, linear-gradient(180deg,#2f86e8,#8ec5f5 78%)" },
    { id: "pt-minecraft", name: "Minecraft", vibe: "Blocky overworld", c: ["#8cc8f4", "#4e7399", "#17202e", "#3f8a25"], head: "'Press Start 2P',monospace", body: "'Pixelify Sans',monospace", w: 400, size: 14, fonts: "family=Press+Start+2P&family=Pixelify+Sans:wght@400;500;600;700",
      banner: "linear-gradient(#5fa036 0 8px,#8a6444 8px 22px) bottom/100% 22px no-repeat, linear-gradient(#ffe84d,#ffe84d) 88% 14%/22px 22px no-repeat, linear-gradient(#fff,#fff) 18% 24%/48px 12px no-repeat, linear-gradient(180deg,#5aa9ea,#9bd0f8 70%,#d2ecfd)", dark: false },
    { id: "pt-rdr2", name: "Red Dead Redemption 2", vibe: "Frontier dusk", c: ["#1a120b", "#77674b", "#eedebb", "#dca645"], head: "'Rye',serif", body: "'Special Elite',monospace", w: 400, ls: ".03em", fonts: "family=Rye&family=Courier+Prime:wght@400;700&family=Special+Elite",
      banner: "radial-gradient(ellipse at 50% 45%, transparent 40%, rgba(0,0,0,.6) 100%), radial-gradient(ellipse 90% 40% at 50% 120%, rgba(184,100,40,.7), transparent 70%), linear-gradient(180deg,#0f0a06,#5a3219)" },
    { id: "pt-valorant", name: "Valorant", vibe: "Tactical red", c: ["#0f1923", "#5a6775", "#ece8e1", "#ff4655"], head: "'Bebas Neue',sans-serif", body: "'Roboto Mono',monospace", w: 400, tt: "uppercase", ls: ".05em", size: 22, fonts: "family=Bebas+Neue&family=Barlow:wght@400;500;600;700&family=Roboto+Mono:wght@400;500",
      banner: "repeating-linear-gradient(115deg, transparent 0 40px, rgba(255,70,85,.22) 40px 44px), linear-gradient(160deg,#0f1923,#0a121a)" }
  ];
  var byId = {};
  PT.forEach(function (t) { byId[t.id] = t; });
  window.TNPremium = PT;

  /* Loads the fonts of one premium theme (or of all of them for the Settings previews). Safe to call many times. */
  window.TNThemeFonts = function (which) {
    var list = which === "all" ? PT : byId[which] ? [byId[which]] : [];
    list.forEach(function (t) {
      // One stylesheet per font family, so a problem with one family can never block the others.
      t.fonts.split("&").forEach(function (fam, n) {
        var key = t.id + "-" + n;
        if (document.querySelector('link[data-tn-font="' + key + '"]')) return;
        var l = document.createElement("link");
        l.rel = "stylesheet";
        l.href = G + fam + "&display=swap";
        l.setAttribute("data-tn-font", key);
        // The text moves when the real font arrives: let the typing surface re-measure.
        l.onload = function () { try { window.dispatchEvent(new Event("resize")); } catch (e) {} };
        document.head.appendChild(l);
      });
    });
  };

  try { var v = localStorage.getItem("typenetsTypingTheme_v1"); if (ids.indexOf(v) > -1 || byId[v]) id = v; } catch (e) {}
  document.documentElement.setAttribute("data-tt-theme", id);
  if (byId[id]) window.TNThemeFonts(id);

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
