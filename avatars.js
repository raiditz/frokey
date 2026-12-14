/* Frokey profile pictures.
   A typist is shown by their Google photo when they have one and keep it switched on. Otherwise they get a LEVEL PICTURE:
   one of seven emblems that follows their typist level (Beginner, Novice, Intermediate, Advanced, Expert, Master, Elite).
   Nothing is uploaded or stored for it: the picture is drawn from the level number.
   - The racers' badge in a multiplayer room is the compact string "lv:<level>" (see token / parse); the typist level travels as `tl`.
   - The same global name (TPAvatars) is kept so existing pages keep working. */
(function () {
  "use strict";
  const clampLv = (n) => { n = Math.floor(Number(n)); return Number.isFinite(n) && n >= 1 && n <= 999 ? n : 1; };
  const token = (lv) => "lv:" + clampLv(lv);
  const parse = (s) => { const m = /^lv:(\d{1,3})$/.exec(String(s == null ? "" : s)); return m ? clampLv(m[1]) : null; };
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const hue = (name) => { let h = 7; const s = String(name || "typist"); for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h % 360; };
  // Other people's browsers load these pictures, so only Google account pictures are accepted (same rule as the database and the race rules).
  const safeUrl = (u) => (typeof u === "string" && u.length <= 500 && /^https:\/\/[a-z0-9-]+\.googleusercontent\.com\/[A-Za-z0-9._~%\/=?&:+-]*$/.test(u) ? u : null);
  const initial = (name) => { const t = String(name || "").replace(/^@/, "").trim(); return (t[0] || "T").toUpperCase(); };

  /* ---------- typist levels (same speed thresholds as the leaderboard) ---------- */
  const TYPIST = [
    { id: 0, name: "Beginner", min: 0, c1: "#a3b0c4", c2: "#5b6b84" },
    { id: 1, name: "Novice", min: 30, c1: "#3ddba0", c2: "#0d6e61" },
    { id: 2, name: "Intermediate", min: 45, c1: "#6aaeff", c2: "#1a47c4" },
    { id: 3, name: "Advanced", min: 60, c1: "#b69cff", c2: "#5b21b6" },
    { id: 4, name: "Expert", min: 80, c1: "#ffa04d", c2: "#b23c0a" },
    { id: 5, name: "Master", min: 100, c1: "#ff7b7b", c2: "#a31a1a" },
    { id: 6, name: "Elite", min: 120, c1: "#ffe27a", c2: "#a85a06" },
  ];
  const typistFromWpm = (w) => { w = Number(w) || 0; let i = 0; for (const t of TYPIST) if (w >= t.min) i = t.id; return i; };
  const validTl = (n) => { n = Number(n); return Number.isInteger(n) && n >= 0 && n <= 6 ? n : null; };
  // The glyph of each level, drawn in a 64 x 64 box (white shapes; c2 is the level's dark colour).
  const GLYPH = [
    (t) => '<path d="M32 49V31" stroke="#fff" stroke-width="3.4" stroke-linecap="round" fill="none"/><path d="M32 34c-1-9-8-13-16-11 1 9 7 13 16 11z" fill="#fff"/><path d="M32 29c1-8 8-12 16-10-1 9-7 12-16 10z" fill="#fff" opacity=".88"/><path d="M22 50h20" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".55"/>',
    (t) => '<path d="M11 30L53 12 40 52 30 39z" fill="#fff"/><path d="M30 39L53 12" stroke="' + t.c2 + '" stroke-width="2.2" stroke-linecap="round" opacity=".55" fill="none"/><path d="M30 39l-2 10 7-7z" fill="#fff" opacity=".7"/>',
    (t) => '<rect x="12" y="15" width="40" height="34" rx="8" fill="#fff"/><rect x="18" y="20" width="28" height="20" rx="5" fill="' + t.c2 + '" opacity=".22"/><path d="M22 28h4M30 28h4M38 28h4M24 34h16" stroke="' + t.c2 + '" stroke-width="3" stroke-linecap="round" opacity=".7"/>',
    (t) => '<path d="M37 9L17 37h12l-4 18 22-29H34z" fill="#fff"/>',
    (t) => '<path d="M32 8c3 9 15 14 15 29a15 15 0 0 1-30 0c0-8 4-12 8-16 0 6 3 9 6 9-4-8-3-15 1-22z" fill="#fff"/><path d="M32 37c5 4 7 8 7 11a7 7 0 0 1-14 0c0-3 2-6 7-11z" fill="' + t.c1 + '"/>',
    (t) => '<path d="M32 9l19 7v15c0 12-8 19-19 24-11-5-19-12-19-24V16z" fill="#fff"/><polygon points="__STAR__" fill="' + t.c2 + '"/>',
    (t) => '<path d="M13 44L10 22l13 10 9-17 9 17 13-10-3 22z" fill="#fff"/><rect x="13" y="46" width="38" height="6" rx="2.5" fill="#fff"/><circle cx="32" cy="36" r="2.6" fill="' + t.c1 + '"/><circle cx="22" cy="38" r="2" fill="' + t.c2 + '" opacity=".7"/><circle cx="42" cy="38" r="2" fill="' + t.c2 + '" opacity=".7"/><path d="M52 12l1.6 3.4 3.4 1.6-3.4 1.6L52 22l-1.6-3.4-3.4-1.6 3.4-1.6zM12 10l1.1 2.4 2.4 1.1-2.4 1.1L12 17l-1.1-2.4-2.4-1.1 2.4-1.1z" fill="#fff" opacity=".9"/>',
  ];
  const STAR = "32.0,20.5 34.6,27.4 42.0,27.8 36.2,32.4 38.2,39.5 32.0,35.4 25.8,39.5 27.8,32.4 22.0,27.8 29.4,27.4";
  function art(idx, cls) {
    const i = validTl(idx); if (i == null) return "";
    const t = TYPIST[i], g = "tlg" + i;
    const rings = i >= 2 ? '<circle cx="32" cy="32" r="29" fill="none" stroke="#fff" stroke-width="' + (i >= 5 ? 2.4 : 1.4) + '" opacity="' + (i >= 5 ? 0.55 : 0.3) + '"' + (i === 6 ? ' stroke-dasharray="3 2.4"' : "") + "/>" : "";
    return '<svg class="emb-art ' + (cls || "") + '" viewBox="0 0 64 64" role="img" aria-label="' + esc(t.name) + ' typist" data-tl="' + i + '"><defs><linearGradient id="' + g + '" x1="0" y1="0" x2="0.9" y2="1"><stop offset="0" stop-color="' + t.c1 + '"/><stop offset="1" stop-color="' + t.c2 + '"/></linearGradient><radialGradient id="' + g + 'h" cx="0.3" cy="0.2" r="0.7"><stop offset="0" stop-color="#fff" stop-opacity=".42"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient></defs><rect width="64" height="64" fill="url(#' + g + ')"/><rect width="64" height="64" fill="url(#' + g + 'h)"/>' + rings + '<g>' + GLYPH[i](t).replace("__STAR__", STAR) + "</g></svg>";
  }
  /* The typist level of THIS browser = from its best session speed. Used for the racers' badge and the signed-in profile. */
  function myTypist() {
    try {
      const h = window.TM ? TM.history() : [];
      let best = 0;
      for (const x of h) if ((x.type === "Practice" || x.type === "Test") && Number(x.duration) >= 10 && Number(x.wpm) > best) best = Number(x.wpm);
      return typistFromWpm(best);
    } catch (_) { return 0; }
  }

  /* emblem({ name, photo, level, typist, color }, cls): photo first; else the level picture when `typist` (0..6) is given; else the initial.
     level is the optional account-level badge, color (a rank colour) overrides the ring colour. */
  function emblem(o, cls) {
    o = o || {};
    const h = hue(o.name), ring = o.color ? `--ring:${esc(o.color)};` : "";
    const photo = safeUrl(o.photo), tl = validTl(o.typist);
    const lv = o.level ? `<i class="emb-lv">${clampLv(o.level)}</i>` : "";
    const inner = photo
      ? `<img class="ava-img emb-photo" src="${esc(photo)}" alt="" width="96" height="96" loading="lazy" decoding="async" referrerpolicy="no-referrer" draggable="false"${tl != null ? ` data-tl="${tl}"` : ""}>`
      : tl != null ? art(tl) : `<b>${esc(initial(o.name))}</b>`;
    return `<span class="emb ${cls || ""}${!photo && tl != null ? " has-art" : ""}" style="--h:${h};${ring}" aria-hidden="true">${inner}${lv}</span>`;
  }
  // A photo that cannot be loaded (blocked, offline, deleted) falls back to the level picture, or the initial.
  document.addEventListener("error", (e) => {
    const t = e.target;
    if (!t || t.tagName !== "IMG" || !t.classList.contains("emb-photo")) return;
    const tl = validTl(t.getAttribute("data-tl"));
    if (tl != null) { const w = document.createElement("span"); w.innerHTML = art(tl); t.replaceWith(w.firstChild); try { t.parentNode; } catch (_) {} return; }
    const b = document.createElement("b"); b.textContent = "T"; t.replaceWith(b);
  }, true);
  const html = (_ignored, cls) => emblem({ name: "" }, cls);
  const htmlForProfile = (p, cls) => emblem({
    name: p && (p.display_name || p.username || p.name), photo: p && p.photo_url, level: p && p.level, color: p && p.color,
    typist: p && (p.typist != null ? p.typist : p.tl != null ? p.tl : p.wpm != null ? typistFromWpm(p.wpm) : null),
  }, cls);
  const photo = (u, cls) => emblem({ photo: u }, cls);
  window.TPAvatars = { COUNT: 0, token, parse, random: () => null, emblem, html, htmlForProfile, photo, safeUrl, hue, TYPIST, typistFromWpm, typistName: (i) => (TYPIST[validTl(i)] || TYPIST[0]).name, art, myTypist, validTl };
})();
