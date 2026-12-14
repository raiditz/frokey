/* Frokey typing surface: smooth gliding caret, line-by-line flow and typing themes.
   Used by the Practice page and the Typing test page.

   TNType.init(view)                    builds  view > .tt-flow > (.tt-caret + .tt-words)  inside an empty element
   TNType.render(view, target, typed, highlight)   updates only the characters that changed, then moves the caret
   TNType.sync(view)                    re-measures (call after resize / font load)
   TNType.caretState(view, "active"|"idle"|"error")
   TNType.themes / TNType.setTheme(id) / TNType.mountPicker(el)   shared theme, remembered in this browser */
window.TNType = (() => {
  "use strict";
  const KEY = "typenetsTypingTheme_v1";
  /* One site-wide theme (colour order: background, untyped/muted, text, accent). The first four are the originals; the rest are extra themes. */
  const THEMES = [
    { id: "typenets", name: "Light", c: ["#e8e8e8", "#a8a8a8", "#222222", "#222222"] },
    { id: "dark", name: "Dark", c: ["#1c1c1e", "#5c5c60", "#e6e6e6", "#e6e6e6"] },
    { id: "serika", name: "Serika", c: ["#323437", "#646669", "#d1d0c5", "#e2b714"] },
    { id: "nord", name: "Nord", c: ["#2e3440", "#4c566a", "#eceff4", "#88c0d0"] },
    { id: "dracula", name: "Dracula", c: ["#282a36", "#6f7076", "#f8f8f2", "#bd93f9"] },
    { id: "solarized-dark", name: "Solarized Dark", c: ["#002b36", "#32535a", "#93a1a1", "#b58900"] },
    { id: "solarized-light", name: "Solarized Light", c: ["#fdf6e3", "#bec2b9", "#586e75", "#268bd2"] },
    { id: "gruvbox", name: "Gruvbox", c: ["#282828", "#6a6557", "#ebdbb2", "#fabd2f"] },
    { id: "monokai", name: "Monokai", c: ["#272822", "#6e6f69", "#f8f8f2", "#a6e22e"] },
    { id: "ocean", name: "Ocean", c: ["#0f1c2e", "#536072", "#d6e4f5", "#4cc9f0"] },
    { id: "forest", name: "Forest", c: ["#1b2a22", "#5e6b62", "#dfeadf", "#7bc67e"] },
    { id: "sunset", name: "Sunset", c: ["#2b1b24", "#725f61", "#fbe4d8", "#ff8c5a"] },
    { id: "rose", name: "Rose", c: ["#fdeef2", "#bfa4ac", "#5a2a3a", "#e8567c"] },
    { id: "lavender", name: "Lavender", c: ["#efeafb", "#aaa3be", "#3a2f5b", "#7c5cd6"] },
    { id: "mint", name: "Mint", c: ["#e6f4ee", "#9ab3aa", "#1f4a3a", "#2fa17a"] },
    { id: "coffee", name: "Coffee", c: ["#2a211c", "#6b6055", "#e8d9c5", "#c8955a"] },
    { id: "midnight", name: "Midnight", c: ["#0b0d17", "#4b4e5e", "#c8cde8", "#6c7cff"] },
    { id: "cyberpunk", name: "Cyberpunk", c: ["#14101f", "#605c6b", "#f5f0ff", "#ff2bd6"] },
    { id: "sand", name: "Sand", c: ["#f3ead8", "#b3a997", "#4a3f2c", "#b5651d"] },
    { id: "terminal", name: "Terminal", c: ["#0b0f0b", "#385c38", "#8ff28f", "#39ff14"] },
    { id: "sky", name: "Sky", c: ["#eaf3fb", "#9db6cc", "#1f3a56", "#2f80d0"] },
    { id: "peach", name: "Peach", c: ["#fdf0e7", "#c4a797", "#4a2a20", "#d1541f"] },
    { id: "aurora", name: "Aurora", c: ["#0e1a21", "#4a646a", "#dcf3ee", "#4fe0c0"] },
    { id: "graphite", name: "Graphite", c: ["#18191d", "#585b65", "#e9eaee", "#ff9f43"] },
  ];
  /* Premium game themes live in theme.js (window.TNPremium) so every page can apply them before first paint. */
  const PREMIUM = window.TNPremium || [];
  const byId = (id) => THEMES.find((t) => t.id === id) || PREMIUM.find((t) => t.id === id) || THEMES[0];
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

  /* ---------- theme ----------
     Two independent themes: "test" (Typing test page) and "practice" (Practice page, chosen in Settings). */
  const theme = { id: "typenets" };
  try { theme.id = byId(localStorage.getItem(KEY)).id; } catch (_) {}
  function paintTheme() {
    document.documentElement.setAttribute("data-tt-theme", theme.id);
    document.querySelectorAll(".tt-theme, .tt-theme-grid").forEach((host) => {
      host.querySelectorAll("[data-tt-label]").forEach((el) => (el.textContent = byId(theme.id).name));
      host.querySelectorAll("[data-theme]").forEach((b) => {
        const on = b.dataset.theme === theme.id;
        b.classList.toggle("on", on);
        b.setAttribute("aria-checked", on ? "true" : "false");
      });
    });
  }
  function setTheme(id) {
    theme.id = byId(id).id;
    try { localStorage.setItem(KEY, theme.id); } catch (_) {}
    if (window.TNThemeFonts) window.TNThemeFonts(theme.id);
    paintTheme();
    document.querySelectorAll(".tt-view").forEach(sync);
  }
  const swatches = (t) =>
    `<button type="button" role="radio" data-theme="${t.id}" aria-checked="false" title="${esc(t.name)}" style="--b:${t.c[0]};--s:${t.c[1]};--t:${t.c[2]};--m:${t.c[3]}"><span class="tt-sw"><i>ty</i><i>pe</i><em></em></span><small>${esc(t.name)}</small></button>`;
  // Premium theme card: a live mini-banner in the theme's own background, font and colours.
  const premiumCard = (t) =>
    `<button type="button" role="radio" data-theme="${t.id}" aria-checked="false" title="${esc(t.name)} · ${esc(t.vibe)}" style="--pb:${t.banner};--pc:${t.c[2]};--pa:${t.c[3]};--pf:${t.head};--pf2:${t.body};--pw:${t.w || 400};--pl:${t.ls || 0};--pt:${t.tt || "none"}">` +
    `<span class="pt-banner" style="${t.dark === false ? "color:" + t.c[2] : ""}"><span class="pt-title"${t.size ? ` style="font-size:${t.size}px"` : ""}>${esc(t.name)}</span><span class="pt-sample">the <b>quick</b> brown fox</span></span>` +
    `<span class="pt-meta"><span>${esc(t.vibe)}</span><span class="pt-dots">${t.c.map((c) => `<i style="background:${c}"></i>`).join("")}</span><span class="pt-check" aria-hidden="true">✓</span></span></button>`;
  // Settings page theme card: a small "typing window" in the theme's own colours (typed text, error, caret, untyped text, palette).
  const lum = (hex) => { const n = parseInt(String(hex).replace("#", ""), 16) || 0; return (0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255; };
  const themeCard = (t) =>
    `<button type="button" class="th-card" role="radio" data-theme="${t.id}" aria-checked="false" aria-label="${esc(t.name)} theme" style="--b:${t.c[0]};--s:${t.c[1]};--t:${t.c[2]};--m:${t.c[3]}">` +
    `<span class="th-screen"><span class="th-bar"><i></i><i></i><i></i></span>` +
    `<span class="th-line"><b>the quick </b><u>x</u><em></em><span>brown fox jumps</span></span>` +
    `<span class="th-line"><span>over the lazy dog and keeps</span></span></span>` +
    `<span class="th-meta"><span class="th-name">${esc(t.name)}</span><span class="th-dots"><i style="background:${t.c[1]}"></i><i style="background:${t.c[2]}"></i><i style="background:${t.c[3]}"></i></span><span class="th-check" aria-hidden="true">✓</span></span></button>`;
  const group = (label, html) => `<div class="th-group"><h3 class="th-group-title">${label}</h3><div class="th-cards">${html}</div></div>`;
  // Inline grid of every theme (used on the Settings page). data-tt-set="premium" shows the premium game themes.
  function mountGrid(host) {
    if (!host) return;
    const premium = host.getAttribute("data-tt-set") === "premium";
    host.classList.add("tt-theme-grid");
    if (premium) { host.classList.add("pt-grid"); if (window.TNThemeFonts) window.TNThemeFonts("all"); }
    host.setAttribute("role", "radiogroup");
    if (premium) host.innerHTML = PREMIUM.map(premiumCard).join("");
    else {
      host.classList.add("th-grid");
      const light = THEMES.filter((t) => lum(t.c[0]) >= 0.55), dark = THEMES.filter((t) => lum(t.c[0]) < 0.55);
      host.innerHTML = group("Light", light.map(themeCard).join("")) + group("Dark", dark.map(themeCard).join(""));
    }
    host.addEventListener("click", (e) => { const b = e.target.closest("[data-theme]"); if (b) setTheme(b.dataset.theme); });
    paintTheme();
  }
  function mountPicker(host) {
    if (!host) return;
    if (host.hasAttribute("data-tt-grid")) return mountGrid(host);
    host.classList.add("tt-theme");
    host.innerHTML =
      '<button type="button" class="tt-theme-btn" aria-haspopup="true" aria-expanded="false"><span class="tt-theme-ico" aria-hidden="true">🎨</span><span>Theme: <b data-tt-label></b></span><span class="tt-chev" aria-hidden="true">▾</span></button>' +
      '<div class="tt-theme-pop" role="radiogroup" aria-label="Typing theme" hidden>' + THEMES.map(swatches).join("") + "</div>";
    const btn = host.querySelector(".tt-theme-btn"), pop = host.querySelector(".tt-theme-pop");
    const close = () => { pop.hidden = true; btn.setAttribute("aria-expanded", "false"); };
    btn.addEventListener("click", (e) => { e.stopPropagation(); pop.hidden = !pop.hidden; btn.setAttribute("aria-expanded", pop.hidden ? "false" : "true"); });
    pop.addEventListener("click", (e) => { const b = e.target.closest("[data-theme]"); if (!b) return; setTheme(b.dataset.theme); close(); btn.focus(); });
    document.addEventListener("click", (e) => { if (!host.contains(e.target)) close(); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !pop.hidden) { e.stopPropagation(); close(); btn.focus(); } }, true);
    paintTheme();
  }

  /* ---------- typing surface ---------- */
  const st = new WeakMap();
  function init(view) {
    if (st.has(view)) return st.get(view);
    view.classList.add("tt-view");
    view.innerHTML = '<div class="tt-flow"><div class="tt-caret blink" aria-hidden="true"></div><div class="tt-words"></div></div>';
    const s = { view, flow: view.firstChild, caret: view.querySelector(".tt-caret"), words: view.querySelector(".tt-words"), target: null, chars: [], typed: "", line: 0 };
    st.set(view, s);
    return s;
  }
  function build(s, target) {
    const parts = [], chars = [];
    let word = [], idx = 0;
    const flush = () => { if (word.length) { parts.push('<span class="tt-w">' + word.join("") + "</span>"); word = []; } };
    for (const ch of Array.from(target)) {
      if (ch === " " || ch === "\n") { word.push(`<span class="tt-c sp" data-i="${idx}">${ch === "\n" ? "↵" : " "}</span>`); flush(); }
      else word.push(`<span class="tt-c" data-i="${idx}">${esc(ch)}</span>`);
      idx++;
    }
    flush();
    s.words.innerHTML = parts.join("");
    s.chars = Array.from(s.words.querySelectorAll(".tt-c"));
    s.target = target;
    s.typed = "";
    s.line = 0;
    s.flow.style.transition = "none";
    s.flow.style.transform = "translateY(0)";
    void s.flow.offsetWidth;
    s.flow.style.transition = "";
  }
  const cls = (target, typed, i, hl) => (i < typed.length ? (typed[i] === target[i] ? "ok" : hl ? "bad" : "ok") : "");
  function render(view, target, typed, highlight = true) {
    const s = init(view);
    typed = typed || "";
    const arr = Array.from(target), t2 = arr; // characters are indexed by code point
    if (s.target !== target) build(s, target);
    const prev = s.typed;
    let from = 0;
    const lim = Math.min(prev.length, typed.length);
    while (from < lim && prev[from] === typed[from]) from++;
    const to = Math.max(prev.length, typed.length);
    for (let i = from; i < to && i < s.chars.length; i++) {
      const el = s.chars[i], c = cls(t2, typed, i, highlight);
      const base = el.classList.contains("sp") ? "tt-c sp" : "tt-c";
      el.className = c ? base + " " + c : base;
    }
    s.typed = typed;
    place(s, typed.length);
  }
  function place(s, n, instant) {
    const chars = s.chars;
    if (!chars.length) return;
    const cs = getComputedStyle(s.view), lh = parseFloat(cs.lineHeight) || 40;
    let x, y;
    const cur = chars[Math.min(n, chars.length - 1)];
    if (n >= chars.length) { x = cur.offsetLeft + cur.offsetWidth; y = cur.offsetTop; }
    else { x = cur.offsetLeft; y = cur.offsetTop; }
    const line = Math.round(y / lh);
    // keep the caret on the second visible line; the text glides up one line at a time
    const shift = s.view.dataset.fit ? 0 : Math.max(0, line - 1) * lh; /* data-fit: show the whole passage, no line scrolling */
    s.line = line;
    const ch = parseFloat(getComputedStyle(s.caret).height) || lh * 0.7;
    if (instant) { s.caret.style.transition = "none"; s.flow.style.transition = "none"; }
    s.flow.style.transform = `translateY(${-shift}px)`;
    s.caret.style.transform = `translate(${x - 1}px, ${y + (lh - ch) / 2}px)`;
    if (instant) { void s.caret.offsetWidth; s.caret.style.transition = ""; s.flow.style.transition = ""; }
  }
  /* Secondary "ghost" caret (e.g. your previous run on the same text). ghost(view, charIndex) moves it, ghost(view, null) hides it. */
  function ghost(view, n) {
    const s = init(view);
    if (n == null) { if (s.ghost) s.ghost.style.display = "none"; return; }
    if (!s.chars.length) return;
    if (!s.ghost) { s.ghost = document.createElement("div"); s.ghost.className = "tt-caret ghost"; s.ghost.setAttribute("aria-hidden", "true"); s.flow.insertBefore(s.ghost, s.words); }
    const lh = parseFloat(getComputedStyle(s.view).lineHeight) || 40, ch = parseFloat(getComputedStyle(s.ghost).height) || lh * 0.7;
    const cur = s.chars[Math.min(n, s.chars.length - 1)];
    const x = n >= s.chars.length ? cur.offsetLeft + cur.offsetWidth : cur.offsetLeft, y = cur.offsetTop;
    s.ghost.style.display = "";
    s.ghost.style.transform = `translate(${x - 1}px, ${y + (lh - ch) / 2}px)`;
  }
  function sync(view) { const s = st.get(view); if (s && s.chars.length) place(s, s.typed.length, true); }
  function caretState(view, mode) {
    const s = st.get(view); if (!s) return;
    s.caret.classList.toggle("blink", mode !== "active");
    s.caret.classList.toggle("err", mode === "error");
    if (mode === "error") setTimeout(() => s.caret.classList.remove("err"), 260);
  }
  function reset(view) { const s = st.get(view); if (s) { s.target = null; } }
  let rz = 0;
  window.addEventListener("resize", () => { cancelAnimationFrame(rz); rz = requestAnimationFrame(() => document.querySelectorAll(".tt-view").forEach(sync)); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => document.querySelectorAll(".tt-view").forEach(sync));
  document.addEventListener("DOMContentLoaded", () => { paintTheme(); document.querySelectorAll("[data-tt-picker]").forEach(mountPicker); });
  return { themes: THEMES, premium: PREMIUM, setTheme, getTheme: () => theme.id, mountPicker, mountGrid, init, render, sync, caretState, reset, paintTheme, ghost };
})();
