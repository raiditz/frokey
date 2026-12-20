/* Frokey Fun Zone: daily cipher + four casual games. Games report their best scores once per run,
   including when the dialog is closed mid-run, so progress is never lost. */
(() => {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const esc = TNR.esc;
  const rand = (n) => Math.floor(Math.random() * n);
  const pick = (a) => a[rand(a.length)];
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = rand(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const WORDS = TM.WORD_LIST.filter((w) => /^[a-z]{3,8}$/.test(w));
  let BOSS = TM.WORD_LIST.filter((w) => /^[a-z]{9,12}$/.test(w));
  if (BOSS.length < 5) BOSS = ["experience", "keyboard", "yesterday", "excellent", "adventure"];
  /* Boss words are long, unfamiliar words. Early bosses draw from the shorter end, later bosses from the whole list. */
  const HARD = ["quintessential", "idiosyncratic", "onomatopoeia", "pseudonymous", "conscientious", "unconstitutional", "incomprehensible", "counterintuitive", "disproportionate", "extraordinarily", "interdisciplinary", "unpredictability", "miscellaneous", "anthropomorphic", "bureaucratically", "indistinguishable", "phenomenological", "unquestionably", "crystallography", "metamorphosis", "hypothetically", "juxtaposition", "synchronization", "irreplaceable", "misunderstanding", "acknowledgement", "claustrophobia", "mischievousness", "incontrovertible", "photosynthesis", "troubleshooting", "overwhelmingly", "internationalization", "entrepreneurship", "characteristically", "unsportsmanlike", "uncompromisingly"].sort((a, b) => a.length - b.length);
  const MID = () => [...WORDS.filter((w) => w.length >= 7), ...BOSS.filter((w) => w.length <= 10)];
  const fmt = (n) => Number(n || 0).toLocaleString();
  const small = () => window.innerWidth < 600;

  /* ======================= daily word scramble (the daily puzzle) =======================
     Every day has one longer word with its letters scrambled and a clue ("it is a thing to eat ..."). Three tries:
     the clue is shown from the start, the first miss reveals the first letter, the second reveals the last letter too. */
  const DAILY = (window.FZ_DAILY || [["keyboard", "You type on it."]]).filter((d) => /^[a-z]{6,12}$/.test(d[0]));
  const norm = (t) => String(t).toLowerCase().replace(/[^a-z]/g, "").trim();
  const pz = () => {
    const n = TNR.dayNum(TNR.today()), d = DAILY[(n * 7 + 3) % DAILY.length], plain = d[0], r = TNR.rng(n * 131 + 5);
    let a, t = 0;
    do { a = plain.split(""); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } t++; } while (a.join("") === plain && t < 20);
    return { plain, clue: d[1], scrambled: a.join(""), n };
  };
  function renderPuzzle(msg, cls) {
    const { plain, clue, scrambled } = pz(), S = TNR.state(), p = S.puzzle, same = p.date === TNR.today(), tries = same ? p.tries : 0, solved = same && p.solved, over = same && !p.solved && tries >= 3;
    const w = $("puzWord"), input = $("puzInput"), btn = $("puzForm").querySelector("button");
    w.className = "fz-cipher" + (solved ? " won" : "");
    const shown = solved || over ? plain : scrambled;
    w.innerHTML = `<span class="w">${shown.split("").map((l, i) => `<i style="animation-delay:${i * 30}ms">${esc(l)}</i>`).join("")}</span>`;
    let h = `Clue: ${clue} (${plain.length} letters)`;
    if (!solved && !over && tries >= 1) h += ` It starts with “${plain[0].toUpperCase()}”.`;
    if (!solved && !over && tries >= 2) h += ` It ends with “${plain[plain.length - 1].toUpperCase()}”.`;
    $("puzHint").textContent = over ? `Today's word was “${plain.toUpperCase()}”. A new word arrives tomorrow.` : solved ? "Unscrambled! Come back tomorrow for a new word." : h;
    $("puzTries").innerHTML = [0, 1, 2].map((i) => `<i class="${solved && i === tries - 1 ? "win" : i < tries && !(solved && i === tries - 1) ? "used" : ""}"></i>`).join("");
    input.disabled = btn.disabled = solved || over;
    const fb = $("puzFeedback");
    fb.className = "fz-feedback " + (cls || ""); fb.textContent = msg || (solved ? "Solved today ✓" : over ? "No attempts left today." : `${3 - tries} ${3 - tries === 1 ? "attempt" : "attempts"} left`);
    const ok = S.c.puzzleLast === TNR.today() || S.c.puzzleLast === TNR.shift(TNR.today(), -1);
    $("puzStreak").textContent = `🧩 ${ok ? S.c.puzzleStreak : 0} day streak`;
  }
  $("puzForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const { plain } = pz(), v = norm($("puzInput").value), S = TNR.state();
    if (!v) return;
    if (S.puzzle.date !== TNR.today()) S.puzzle = { date: TNR.today(), solved: false, tries: 0 };
    if (S.puzzle.solved || S.puzzle.tries >= 3) return;
    $("puzInput").value = "";
    if (v === plain) { const t = S.puzzle.tries + 1; TNR.puzzleSolved(t); renderPuzzle("Correct! Puzzle solved.", "good"); }
    else { S.puzzle.tries++; TNR.save(); renderPuzzle(S.puzzle.tries >= 3 ? "Out of attempts. Better luck tomorrow!" : "Not quite. Check the clue and try again.", "bad"); }
  });

  /* ======================= page widgets ======================= */
  function renderPage() {
    const c = TNR.state().c;
    document.querySelector('[data-stat="invaders"]').textContent = `Best ${fmt(c.scores.invaders)} pts · ${c.plays.invaders} plays`;
    document.querySelector('[data-stat="memory"]').textContent = `Best ${fmt(c.scores.memory)} pts · ${c.plays.memory} plays`;
    document.querySelector('[data-stat="scramble"]').textContent = `Best ${fmt(c.scores.scramble)} pts · ${c.plays.scramble} plays`;
    document.querySelector('[data-stat="guess"]').textContent = `Best ${fmt(c.scores.guess)} pts · ${c.plays.guess} plays`;
    const rec = [["Word Invaders", fmt(c.scores.invaders) + " pts"], ["Memory Sprint", fmt(c.scores.memory) + " pts"], ["Word Scramble", fmt(c.scores.scramble) + " pts"], ["Guess the Word", fmt(c.scores.guess) + " pts"], ["Best combo", c.bestCombo + " words"], ["Memory rounds", c.bestRound], ["Scrambles in a run", c.bestScramble], ["Words guessed", c.guessWins], ["Ciphers cracked", c.puzzles]];
    {const _r=$("fzRecords"); if(_r) _r.innerHTML = rec.map(([k, v]) => `<div><small>${k.toUpperCase()}</small><b>${v}</b></div>`).join("");}
  }
  window.addEventListener("tn:update", renderPage);

  /* ======================= game shell ======================= */
  const modal = $("fzModal"), mount = $("fzMount");
  let cur = null, opener = null;
  const api = {
    report(p) { const prev = TNR.state().c.scores[p.game] || 0; TNR.game(p); return { newBest: p.score > 0 && p.score > prev }; },
  };
  function openGame(name) {
    closeGame(true);
    opener = document.activeElement;
    if (opener && opener.blur) try { opener.blur(); } catch {}
    modal.hidden = false; document.documentElement.classList.add("tn-lock");
    mount.innerHTML = "";
    cur = { invaders, memory, scramble, guess }[name](mount);
  }
  function closeGame(silent) {
    if (cur) { try { cur.destroy(); } catch (e) { console.warn(e); } cur = null; }
    if (!modal.hidden) {
      modal.hidden = true; mount.innerHTML = ""; document.documentElement.classList.remove("tn-lock");
      renderPage();
      if (!silent && opener && opener.focus) try { opener.focus(); } catch {}
    }
  }
  document.querySelectorAll("[data-game]").forEach((b) => b.addEventListener("click", () => openGame(b.dataset.game)));
  modal.addEventListener("click", (e) => { if (e.target.closest("[data-fz-close]")) closeGame(); });
  document.addEventListener("keydown", (e) => {
    if (modal.hidden || e.key !== "Escape") return;
    e.preventDefault();
    if (!(cur && cur.onEsc && cur.onEsc())) closeGame();
  });
  function attachInput(stage, onChar, onBack, onEnter) {
    const inp = document.createElement("input");
    inp.className = "fz-hidden"; inp.setAttribute("autocomplete", "off"); inp.setAttribute("autocapitalize", "off"); inp.setAttribute("autocorrect", "off"); inp.setAttribute("spellcheck", "false"); inp.setAttribute("aria-label", "Type here to play");
    stage.appendChild(inp);
    inp.addEventListener("input", () => { const v = inp.value; inp.value = ""; for (const ch of v.toLowerCase()) onChar(ch); });
    inp.addEventListener("keydown", (e) => { if (e.key === "Backspace" && onBack) onBack(); if (e.key === "Enter" && onEnter) onEnter(); });
    stage.addEventListener("pointerdown", (e) => { if (!e.target.closest("button")) inp.focus({ preventScroll: true }); });
    setTimeout(() => inp.focus({ preventScroll: true }), 50);
    return inp;
  }
  function overlay(stage, html, on) {
    let ov = stage.querySelector(".fz-ov");
    if (!ov) { ov = document.createElement("div"); ov.className = "fz-ov"; stage.appendChild(ov); ov.addEventListener("click", (e) => { const b = e.target.closest("[data-act]"); if (b && ov._on) ov._on(b.dataset.act); }); }
    ov.innerHTML = `<div>${html}</div>`; ov._on = on;
    const b = ov.querySelector("button"); if (b) b.focus({ preventScroll: true });
  }
  const noOverlay = (stage) => { const ov = stage.querySelector(".fz-ov"); if (ov) ov.remove(); const i = stage.querySelector(".fz-hidden"); if (i) i.focus({ preventScroll: true }); };
  function resultHtml({ title, big, label, r, rows }) {
    return `<h3>${title}</h3><div class="fz-big">${big}</div><p style="margin:6px 0 0">${label}</p>${r.newBest ? '<span class="fz-new">★ NEW PERSONAL BEST</span>' : ""}<div class="fz-res">${rows.map(([k, v]) => `<span><small>${k}</small><b>${v}</b></span>`).join("")}</div><div class="row"><button type="button" class="btn btn-primary" data-act="again">Play again</button><button type="button" class="btn btn-secondary" data-act="close">Close</button></div>`;
  }
  const head = (icon, title, sub, hud) => `<h2 class="fz-gtitle" id="fzTitleM">${icon} ${title}</h2><p class="fz-gsub">${sub}</p><div class="fz-hud">${hud}</div>`;

  /* ======================= Word Invaders (canvas) ======================= */
  /* Game palette: every game theme (and a few casual ones) sets --g-* colours in game-themes.css so the canvas matches its panel. */
  function palette() {
    const cs = getComputedStyle(document.documentElement), v = (k, d) => (cs.getPropertyValue(k) || "").trim() || d;
    if ((cs.getPropertyValue("--g-bg1") || "").trim()) // the game themes bring their own space colours
      return { bg1: v("--g-bg1"), bg2: v("--g-bg2"), star: v("--g-star", "#ffffff"), acc: v("--g-acc", "#e8e8e8"), rgb: v("--g-acc-rgb", "232,232,232"), typed: v("--g-typed", "#8c8c8c"), text: v("--g-text", "#ffffff"), neb1: null, neb2: null };
    /* Every other theme: a space scene tinted to suit the theme (not the theme's own colours): the hue comes from its accent
       (or from its background when the accent is grey), light themes get a brighter dusk sky, dark themes a deep night sky. */
    let c = null;
    try { const t = (window.TNType && TNType.themes || []).find((x) => x.id === TNType.getTheme()); c = t && t.c; } catch (_) {}
    const hsl = (hex) => {
      const m = /^#?([0-9a-f]{6})$/i.exec(hex || ""); if (!m) return null;
      const n = parseInt(m[1], 16), r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
      const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
      let h = 0; if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
      return { h: (h * 60 + 360) % 360, s: d ? d / (1 - Math.abs(2 * l - 1)) : 0, l };
    };
    const acc = c && hsl(c[3]), bgc = c && hsl(c[0]);
    let hue = acc && acc.s > 0.2 ? acc.h : bgc && bgc.s > 0.12 ? bgc.h : 232; // grey themes get a classic blue-violet night
    const light = !!(bgc && bgc.l > 0.6);
    const L1 = light ? 17 : 5, L2 = light ? 31 : 14;
    const rgbOf = (h, s, l) => { // hsl -> "r,g,b"
      s /= 100; l /= 100; const k = (n) => (n + h / 30) % 12, a2 = s * Math.min(l, 1 - l), f = (n) => l - a2 * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
      return [Math.round(255 * f(0)), Math.round(255 * f(8)), Math.round(255 * f(4))].join(",");
    };
    const col = (h, s, l) => `hsl(${Math.round(h)},${s}%,${l}%)`;
    return { bg1: col(hue, 45, L1), bg2: col(hue + 18, 50, L2), star: col(hue, 40, 92), acc: col(hue, 90, 68), rgb: rgbOf(hue, 90, 68), typed: col(hue, 22, 62), text: "#ffffff", neb1: rgbOf(hue + 25, 75, light ? 55 : 42), neb2: rgbOf(hue - 35, 70, light ? 50 : 38) };
  }
  function invaders(root) {
    const PAL = palette();
    const W = 720, H = 440, DANGER = H - 74;
    root.innerHTML = head("🚀", "Word Invaders", "Type each falling word before it lands. Chain words for combo points, grab golden words for an extra life and survive a boss every fifth wave.",
      '<span>SCORE <b id="iScore">0</b></span><span>WAVE <b id="iWave">1</b></span><span class="hearts">LIVES <b id="iLives">♥♥♥</b></span><span>COMBO <b id="iCombo">0</b></span>') +
      `<div class="fz-stage" id="iStage"><canvas id="iCanvas" width="${W}" height="${H}" aria-label="Word Invaders game"></canvas></div><p class="fz-keys"><kbd>A–Z</kbd> type the word · <kbd>Backspace</kbd> drop target · <kbd>Esc</kbd> pause</p>`;
    const stage = $("iStage"), cv = $("iCanvas"), ctx = cv.getContext("2d");
    const FONT = '700 18px "DM Mono",ui-monospace,monospace';
    let S, raf = 0, last = 0, alive = true;
    const stars = Array.from({ length: 60 }, () => ({ x: Math.random() * W, y: Math.random() * H, s: 0.4 + Math.random() * 1.6 }));
    const reset = () => { S = { state: "ready", score: 0, combo: 0, bestCombo: 0, wave: 0, lives: 3, enemies: [], target: null, toSpawn: 0, spawnT: 0, speed: 24, gap: 2.4, boss: false, timer: 0, shake: 0, lasers: [], parts: [], pops: [], banner: "", bannerT: 0, keys: 0, hits: 0, kills: 0, reported: false }; hud(); };
    function hud() {
      $("iScore").textContent = fmt(S.score); $("iWave").textContent = Math.max(1, S.wave); $("iCombo").textContent = S.combo;
      $("iLives").textContent = "♥".repeat(Math.max(0, S.lives)) + "♡".repeat(Math.max(0, 3 - S.lives));
    }
    const rr = (x, y, w, h, r) => { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); };
    function banner(t) { S.banner = t; S.bannerT = 1.8; }
    function startWave() {
      S.wave++; S.boss = S.wave % 5 === 0;
      S.speed = Math.min(120, 24 + S.wave * 4.5 + Math.floor((S.wave - 1) / 5) * 5); /* a little faster every 5 waves */ S.gap = Math.max(0.8, 2.4 - S.wave * 0.1);
      S.toSpawn = S.boss ? 3 + Math.floor(S.wave / 3) : Math.min(22, 5 + Math.floor(S.wave * 1.4));
      S.spawnT = 0.5; S.state = "play"; banner(S.boss ? `⚠ BOSS WAVE ${S.wave}` : `Wave ${S.wave}`);
      if (S.boss) spawn(true);
      hud();
    }
    function spawn(boss) {
      const used = new Set(S.enemies.map((e) => e.word[0])); let word, t = 0;
      if (boss) { const tier = Math.floor(S.wave / 5), pool = HARD.slice(0, Math.min(HARD.length, 14 + tier * 5)).filter((w) => w !== S.lastBoss); word = pick(pool.slice(Math.max(0, pool.length - 12))); S.lastBoss = word; }
      else if (S.boss) { let tt = 0; do { word = pick(MID()); tt++; } while (used.has(word[0]) && tt < 60); if (used.has(word[0])) return; }
      else { const maxL = Math.min(8, 4 + Math.floor(S.wave / 2)); do { word = pick(WORDS); t++; } while ((word.length > maxL || used.has(word[0])) && t < 60); if (used.has(word[0])) return; }
      ctx.font = FONT; const w = ctx.measureText(word).width + 26;
      const gold = !boss && S.wave >= 2 && S.lives < 5 && Math.random() < 0.09;
      S.enemies.push({ word, x: boss ? W / 2 : w / 2 + 10 + Math.random() * (W - w - 20), y: -24, vy: S.speed * (boss ? 0.34 : 0.85 + Math.random() * 0.35), typed: 0, boss, gold, w });
      if (!boss) S.toSpawn--;
    }
    function start() { reset2(); noOverlay(stage); startWave(); }
    function reset2() { const keep = S.reported; reset(); S.reported = false; void keep; }
    function press(ch) {
      if (S.state === "ready") return start();
      if (S.state === "paused") return resume();
      if (S.state !== "play" || !/[a-z]/.test(ch)) return;
      S.keys++;
      let t = S.target;
      if (!t) { t = S.enemies.filter((e) => e.word[0] === ch).sort((a, b) => b.y - a.y)[0]; if (!t) return miss(); S.target = t; }
      if (t.word[t.typed] === ch) { t.typed++; S.hits++; S.lasers.push({ x: t.x, y: t.y + 16, t: 0.14 }); if (t.typed === t.word.length) kill(t); }
      else miss();
    }
    function miss() { S.combo = 0; S.shake = 0.18; hud(); }
    function kill(e) {
      S.enemies.splice(S.enemies.indexOf(e), 1); S.target = null;
      const pts = Math.round(e.word.length * 10 * (e.boss ? 3 : 1) + S.combo * 3);
      S.combo++; S.bestCombo = Math.max(S.bestCombo, S.combo); S.score += pts; S.kills++;
      if (e.gold && S.lives < 5) { S.lives++; S.pops.push({ x: e.x, y: e.y - 20, t: 1, txt: "+1 ♥", c: "#ff8fa3" }); }
      S.pops.push({ x: e.x, y: e.y, t: 1, txt: "+" + pts, c: e.boss ? "#ffd166" : "#e8e8e8" });
      for (let i = 0; i < (e.boss ? 34 : 16); i++) S.parts.push({ x: e.x, y: e.y + 14, vx: (Math.random() - 0.5) * 260, vy: (Math.random() - 0.5) * 260, t: 0.6 + Math.random() * 0.4, c: e.gold ? "#ffd166" : pick(["#6d5dfc", "#a855f7", "#22d3ee", "#ec4899"]) });
      hud();
    }
    function hit(e) {
      S.enemies.splice(S.enemies.indexOf(e), 1); if (S.target === e) S.target = null;
      S.lives -= e.boss ? 2 : 1; S.combo = 0; S.shake = 0.4; hud();
      if (S.lives <= 0) end();
    }
    function finalize() {
      if (S.reported || S.score <= 0) return null;
      S.reported = true; return api.report({ game: "invaders", score: S.score, combo: S.bestCombo, n: S.wave });
    }
    function end() {
      S.state = "over"; S.target = null; S.lives = Math.max(0, S.lives); hud();
      const r = finalize() || { newBest: false }, acc = S.keys ? Math.round((S.hits / S.keys) * 100) : 100;
      overlay(stage, resultHtml({ title: "Game over", big: fmt(S.score), label: "points", r, rows: [["WAVE", S.wave], ["BEST COMBO", S.bestCombo], ["ACCURACY", acc + "%"]] }), (a) => { if (a === "close") closeGame(); else { reset(); start(); } });
    }
    function pause() {
      if (S.state !== "play") return false;
      S.state = "paused";
      overlay(stage, `<h3>Paused</h3><p>Press any key or click resume to continue.</p><div class="row"><button type="button" class="btn btn-primary" data-act="resume">Resume</button><button type="button" class="btn btn-secondary" data-act="close">End run</button></div>`, (a) => (a === "close" ? closeGame() : resume()));
      return true;
    }
    function resume() { if (S.state !== "paused") return; S.state = "play"; noOverlay(stage); }
    function update(dt) {
      for (const s of stars) { s.y += s.s * 14 * dt; if (s.y > H) { s.y = 0; s.x = Math.random() * W; } }
      S.shake = Math.max(0, S.shake - dt); S.bannerT = Math.max(0, S.bannerT - dt);
      S.lasers = S.lasers.filter((l) => (l.t -= dt) > 0);
      S.parts = S.parts.filter((p) => { p.x += p.vx * dt; p.y += p.vy * dt; return (p.t -= dt) > 0; });
      S.pops = S.pops.filter((p) => { p.y -= 30 * dt; return (p.t -= dt) > 0; });
      if (S.state === "between") { S.timer -= dt; if (S.timer <= 0) startWave(); return; }
      if (S.state !== "play") return;
      if (S.toSpawn > 0 && (S.spawnT -= dt) <= 0) { spawn(false); S.spawnT = S.gap * (0.7 + Math.random() * 0.6); }
      for (const e of [...S.enemies]) { e.y += e.vy * dt; if (e.y > DANGER && S.state === "play") hit(e); }
      if (S.state === "play" && S.toSpawn <= 0 && !S.enemies.length) {
        const bonus = S.wave * 20; S.score += bonus; S.pops.push({ x: W / 2, y: H / 2, t: 1.4, txt: `Wave clear +${bonus}`, c: "#e8e8e8" }); S.state = "between"; S.timer = 1.5; hud();
      }
    }
    /* The player's ship: drawn upright, turning gently towards the word it is aiming at. */
    function drawRocket(x, y, ang) {
      const t = performance.now() / 1000, flame = 12 + 5 * Math.sin(t * 40) + 3 * Math.sin(t * 23);
      ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
      const fl = ctx.createLinearGradient(0, 14, 0, 14 + flame); fl.addColorStop(0, "#fff7c2"); fl.addColorStop(0.45, "#ffb02e"); fl.addColorStop(1, "rgba(255,80,40,0)");
      ctx.fillStyle = fl; ctx.beginPath(); ctx.moveTo(-6, 14); ctx.quadraticCurveTo(0, 14 + flame * 1.3, 6, 14); ctx.closePath(); ctx.fill();
      ctx.fillStyle = PAL.acc; // fins
      ctx.beginPath(); ctx.moveTo(-8, 4); ctx.lineTo(-17, 18); ctx.lineTo(-8, 14); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(8, 4); ctx.lineTo(17, 18); ctx.lineTo(8, 14); ctx.closePath(); ctx.fill();
      const body = ctx.createLinearGradient(-9, 0, 9, 0); body.addColorStop(0, "#c9d1dc"); body.addColorStop(0.5, "#ffffff"); body.addColorStop(1, "#a9b3c2");
      ctx.fillStyle = body; ctx.beginPath(); ctx.moveTo(0, -24); ctx.bezierCurveTo(11, -14, 10, 4, 8, 15); ctx.lineTo(-8, 15); ctx.bezierCurveTo(-10, 4, -11, -14, 0, -24); ctx.closePath(); ctx.fill();
      ctx.fillStyle = PAL.acc; ctx.beginPath(); ctx.moveTo(0, -24); ctx.bezierCurveTo(6, -19, 8, -15, 9, -12); ctx.lineTo(-9, -12); ctx.bezierCurveTo(-8, -15, -6, -19, 0, -24); ctx.closePath(); ctx.fill(); // nose
      ctx.fillStyle = "#16202e"; ctx.beginPath(); ctx.arc(0, -2, 4.6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "rgba(120,200,255,.9)"; ctx.beginPath(); ctx.arc(-1, -3, 2.4, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
    function draw() {
      ctx.save();
      if (S.shake > 0) ctx.translate((Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9);
      const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, PAL.bg1); g.addColorStop(1, PAL.bg2); ctx.fillStyle = g; ctx.fillRect(-10, -10, W + 20, H + 20);
      if (PAL.neb1) { // soft nebula clouds in colours that suit the theme
        const cloud = (x, y, r, rgb, a) => { const rg = ctx.createRadialGradient(x, y, 0, x, y, r); rg.addColorStop(0, `rgba(${rgb},${a})`); rg.addColorStop(1, `rgba(${rgb},0)`); ctx.fillStyle = rg; ctx.fillRect(x - r, y - r, r * 2, r * 2); };
        cloud(W * 0.22, H * 0.28, 230, PAL.neb1, 0.28); cloud(W * 0.8, H * 0.55, 260, PAL.neb2, 0.24); cloud(W * 0.5, H * 0.95, 200, PAL.neb1, 0.16);
      }
      const tw = performance.now() / 1000;
      ctx.fillStyle = PAL.star; for (let i = 0; i < stars.length; i++) { const s = stars[i]; ctx.globalAlpha = Math.min(1, 0.3 + s.s * 0.3 + 0.2 * Math.sin(tw * 2 + i)); ctx.fillRect(s.x, s.y, s.s, s.s); } ctx.globalAlpha = 1;
      ctx.strokeStyle = "rgba(255,90,110,.35)"; ctx.setLineDash([8, 8]); ctx.beginPath(); ctx.moveTo(0, DANGER); ctx.lineTo(W, DANGER); ctx.stroke(); ctx.setLineDash([]);
      ctx.textBaseline = "middle"; ctx.textAlign = "center";
      for (const e of S.enemies) {
        ctx.font = (e.boss ? 46 : 28) + "px system-ui,'Apple Color Emoji','Segoe UI Emoji',sans-serif"; ctx.fillText(e.boss ? "👹" : e.gold ? "⭐" : "👾", e.x, e.y - (e.boss ? 10 : 4));
        const py = e.y + (e.boss ? 20 : 12), px = e.x - e.w / 2, tgt = S.target === e;
        rr(px, py, e.w, 30, 15); ctx.fillStyle = tgt ? `rgba(${PAL.rgb},.22)` : e.gold ? "rgba(255,200,60,.28)" : "rgba(255,255,255,.14)"; ctx.fill();
        ctx.lineWidth = tgt ? 2.5 : 1; ctx.strokeStyle = tgt ? PAL.acc : e.gold ? "#ffd166" : "rgba(255,255,255,.25)"; ctx.stroke();
        ctx.font = FONT; ctx.textAlign = "left"; const tw = ctx.measureText(e.word.slice(0, e.typed)).width, full = ctx.measureText(e.word).width, tx = e.x - full / 2;
        ctx.fillStyle = PAL.typed; ctx.fillText(e.word.slice(0, e.typed), tx, py + 16); ctx.fillStyle = PAL.text; ctx.fillText(e.word.slice(e.typed), tx + tw, py + 16); ctx.textAlign = "center";
      }
      const sx = W / 2, sy = H - 34;
      for (const l of S.lasers) { ctx.strokeStyle = `rgba(${PAL.rgb},${Math.min(1, l.t * 8)})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(sx, sy - 14); ctx.lineTo(l.x, l.y); ctx.stroke(); }
      if (S.target) { ctx.strokeStyle = `rgba(${PAL.rgb},.4)`; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(sx, sy - 14); ctx.lineTo(S.target.x, S.target.y + 16); ctx.stroke(); }
      for (const p of S.parts) { ctx.globalAlpha = Math.max(0, p.t); ctx.fillStyle = p.c; ctx.fillRect(p.x, p.y, 4, 4); } ctx.globalAlpha = 1;
      drawRocket(sx, sy, S.target ? Math.max(-0.7, Math.min(0.7, Math.atan2(S.target.x - sx, sy - S.target.y))) : 0);
      ctx.font = "800 15px 'DM Sans',system-ui,sans-serif";
      for (const p of S.pops) { ctx.globalAlpha = Math.min(1, p.t * 1.5); ctx.fillStyle = p.c; ctx.fillText(p.txt, p.x, p.y); } ctx.globalAlpha = 1;
      if (S.bannerT > 0) { ctx.globalAlpha = Math.min(1, S.bannerT); ctx.font = "800 32px 'Manrope',system-ui,sans-serif"; ctx.fillStyle = PAL.text; ctx.fillText(S.banner, W / 2, H / 2 - 40); ctx.globalAlpha = 1; }
      ctx.restore();
    }
    function frame(t) { if (!alive) return; const dt = Math.min(0.05, (t - last) / 1000 || 0); last = t; update(dt); draw(); raf = requestAnimationFrame(frame); }
    const onHide = () => { if (document.hidden) pause(); };
    document.addEventListener("visibilitychange", onHide); window.addEventListener("blur", pause);
    attachInput(stage, press, () => { if (S.state === "play" && S.target) { S.target.typed = 0; S.target = null; } }, () => { if (S.state === "ready") start(); else if (S.state === "paused") resume(); });
    reset();
    overlay(stage, `<h3>Ready for launch?</h3><p>Words fall from above. Type a word to lock on and destroy it. Don't let them cross the red line!</p><button type="button" class="btn btn-primary" data-act="start">Start game</button>`, () => start());
    raf = requestAnimationFrame(frame);
    window.__fzInvaders = () => S; // used by automated tests
    return {
      onEsc: () => (S.state === "play" ? pause() : false),
      destroy() { alive = false; cancelAnimationFrame(raf); document.removeEventListener("visibilitychange", onHide); window.removeEventListener("blur", pause); if (S.state !== "over") finalize(); delete window.__fzInvaders; },
    };
  }

  /* ======================= Memory Sprint ======================= */
  function memory(root) {
    root.innerHTML = head("🧠", "Memory Sprint", "Memorise the words, then type them back in order. Every word count comes in 3 sets (3 sets of 3 words, 3 sets of 4 words, 3 sets of 5 words and so on). A wrong word costs one of your three lives.",
      '<span>SCORE <b id="mScore">0</b></span><span>ROUND <b id="mRound">1</b></span><span class="hearts">LIVES <b id="mLives">♥♥♥</b></span><span>PERFECT RUN <b id="mPerf">0</b></span>') +
      `<div class="fz-stage fz-mem" id="mStage"><div class="fz-banner" id="mStatus" aria-live="polite"></div><div class="fz-chips" id="mChips"></div><div class="fz-timer" id="mTimer"><i></i></div><input id="mInput" type="text" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="Type the next word…" aria-label="Type the next word" disabled /><div class="row" style="display:flex;gap:10px"><button type="button" class="btn btn-primary" id="mBtn">Start</button></div></div><p class="fz-keys">correct words are accepted instantly · <kbd>Space</kbd> / <kbd>Enter</kbd> submits a guess</p>`;
    const stage = $("mStage"), input = $("mInput"), btn = $("mBtn"), chips = $("mChips"), status = $("mStatus"), tbar = $("mTimer").firstElementChild;
    let round = 1, lives = 3, score = 0, perfect = 0, cleared = 0, seq = [], idx = 0, phase = "ready", timers = [], t0 = 0, reported = false, alive = true;
    const later = (f, ms) => { const t = setTimeout(() => alive && f(), ms); timers.push(t); return t; };
    const hud = () => { $("mScore").textContent = fmt(score); $("mRound").textContent = round; $("mLives").textContent = "♥".repeat(lives) + "♡".repeat(3 - lives); $("mPerf").textContent = perfect; };
    const drawChips = (mode) => { chips.innerHTML = seq.map((w, i) => { const cls = mode === "show" ? "" : i < idx ? "ok" : mode === "reveal" ? "bad" : "hide" + (i === idx ? " cur" : ""); return `<span class="fz-chip ${cls}" style="animation-delay:${i * 60}ms">${mode === "show" || i < idx || mode === "reveal" ? esc(w) : "•".repeat(Math.max(3, w.length))}</span>`; }).join(""); };
    function newRound() {
      const n = Math.min(3 + Math.floor((round - 1) / 3), 9), setNo = ((round - 1) % 3) + 1, pool = WORDS.filter((w) => w.length >= 3 && w.length <= (n < 5 ? 5 : 7));
      seq = shuffle(pool.slice()).slice(0, n); idx = 0; phase = "show";
      const ms = Math.max(2200, n * 1050 - ((round - 1) % 3) * 140);
      status.textContent = `Round ${round} · set ${setNo} of 3 · memorise ${n} words`; drawChips("show"); input.value = ""; input.disabled = true;
      btn.textContent = "I'm ready"; btn.disabled = false;
      tbar.style.transition = "none"; tbar.style.transform = "scaleX(1)"; void tbar.offsetWidth; tbar.style.transition = `transform ${ms}ms linear`; tbar.style.transform = "scaleX(0)";
      later(typePhase, ms);
    }
    function typePhase() {
      if (phase !== "show") return;
      timers.forEach(clearTimeout); timers = []; phase = "type"; t0 = Date.now();
      status.textContent = "Type the words in order"; drawChips("hide"); input.disabled = false; input.focus(); btn.disabled = true; tbar.style.transition = "none"; tbar.style.transform = "scaleX(0)";
    }
    function submit() {
      if (phase !== "type") return;
      const v = input.value.trim().toLowerCase(); if (!v) return;
      if (v === seq[idx]) { idx++; input.value = ""; drawChips("hide"); if (idx === seq.length) win(); } else fail();
    }
    function win() {
      phase = "between"; input.disabled = true;
      const n = seq.length, speed = Math.max(0, Math.ceil((n * 3000 - (Date.now() - t0)) / 1000)) * 2, gain = n * 10 * round + speed + perfect * 5;
      score += gain; perfect++; cleared++; round++; hud(); status.textContent = `Perfect! +${gain} points`; drawChips("show");
      chips.querySelectorAll(".fz-chip").forEach((c) => c.classList.add("ok"));
      later(newRound, 1300);
    }
    function fail() {
      phase = "between"; input.disabled = true; lives--; perfect = 0; hud(); drawChips("reveal");
      chips.querySelectorAll(".fz-chip").forEach((c, i) => { if (i < idx) { c.classList.remove("bad"); c.classList.add("ok"); } });
      status.textContent = lives > 0 ? "Missed! Here was the sequence" : "Out of lives";
      if (lives > 0) later(newRound, 2200); else later(end, 1800);
    }
    function finalize() { if (reported || score <= 0) return null; reported = true; return api.report({ game: "memory", score, n: cleared }); }
    function end() {
      phase = "over";
      const r = finalize() || { newBest: false };
      overlay(stage, resultHtml({ title: "Run complete", big: fmt(score), label: "points", r, rows: [["ROUNDS", cleared], ["LONGEST", Math.min(3 + Math.floor((Math.max(1, round - 1) - 1) / 3), 9) + " words"], ["LIVES LEFT", lives]] }), (a) => { if (a === "close") closeGame(); else restart(); });
    }
    function restart() { noOverlay(stage); round = 1; lives = 3; score = 0; perfect = 0; cleared = 0; reported = false; hud(); newRound(); }
    btn.addEventListener("click", () => { if (phase === "ready") restart(); else if (phase === "show") typePhase(); });
    input.addEventListener("keydown", (e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); submit(); } });
    input.addEventListener("input", () => { if (phase === "type" && input.value.trim().toLowerCase() === seq[idx]) submit(); });
    document.addEventListener("keydown", onKey);
    function onKey(e) { if (phase === "show" && (e.key === "Enter" || e.key === " ") && !modal.hidden) { e.preventDefault(); typePhase(); } }
    hud(); btn.focus(); status.textContent = "Ready when you are"; chips.innerHTML = '<span class="fz-chip hide">• • •</span>';
    return { destroy() { alive = false; timers.forEach(clearTimeout); document.removeEventListener("keydown", onKey); if (phase !== "over") finalize(); } };
  }

  /* ======================= Word Scramble ======================= */
  function scramble(root) {
    root.innerHTML = head("🔀", "Word Scramble", "Unscramble as many words as you can before the clock runs out. Every solved word adds a few seconds, chains build a streak bonus and skipping costs time.",
      '<span>SCORE <b id="sScore">0</b></span><span>SOLVED <b id="sSolved">0</b></span><span>TIME <b id="sTime">60s</b></span><span>STREAK <b id="sStreak">0</b></span>') +
      `<div class="fz-stage fz-scr" id="sStage"><div class="fz-banner" id="sMsg" aria-live="polite">Press Start when you are ready</div><div class="fz-tiles" id="sTiles" aria-label="Scrambled word"></div><div class="fz-timer" id="sBar"><i></i></div><input id="sInput" type="text" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="Type the word…" aria-label="Your answer" disabled /><div class="row" style="display:flex;gap:10px;flex-wrap:wrap;justify-content:center"><button type="button" class="btn btn-primary" id="sStart">Start</button><button type="button" class="btn btn-secondary" id="sSkip" disabled>Skip (−4s)</button></div></div><p class="fz-keys">correct words are accepted instantly · <kbd>Enter</kbd> submits · <kbd>Tab</kbd> skips</p>`;
    const stage = $("sStage"), input = $("sInput"), tiles = $("sTiles"), msg = $("sMsg"), startBtn = $("sStart"), skipBtn = $("sSkip"), bar = $("sBar").firstElementChild;
    const LIMIT = 60, MAXT = 75;
    let word = "", seen = [], score = 0, solved = 0, streak = 0, bestStreak = 0, skips = 0, left = LIMIT, tick = 0, state = "ready", reported = false, alive = true, pool = [], last = 0;
    const hud = () => { $("sScore").textContent = fmt(score); $("sSolved").textContent = solved; $("sTime").textContent = Math.max(0, Math.ceil(left)) + "s"; $("sStreak").textContent = streak; bar.style.transform = `scaleX(${Math.max(0, Math.min(1, left / LIMIT))})`; };
    const scr = (w) => { let a, t = 0; do { a = shuffle(w.split("")); t++; } while (a.join("") === w && t < 20); return a; };
    function nextWord() {
      const lo = 4, hi = Math.min(9, 5 + Math.floor(solved / 4));
      let cand = WORDS.filter((w) => w.length >= lo && w.length <= hi && w !== word);
      if (!cand.length) cand = WORDS;
      word = pick(cand); seen.push({ w: word, s: "left" });
      tiles.innerHTML = scr(word).map((l, i) => `<span class="fz-tile" style="animation-delay:${i * 35}ms">${esc(l)}</span>`).join("");
      input.value = "";
    }
    function submit() {
      if (state !== "play") return;
      const v = input.value.trim().toLowerCase(); if (!v) return;
      if (v === word) {
        streak++; bestStreak = Math.max(bestStreak, streak); solved++; seen[seen.length - 1].s = "solved";
        const gain = word.length * 10 + Math.min(10, streak) * 5; score += gain; left = Math.min(MAXT, left + 3);
        msg.textContent = `Correct! +${gain}${streak > 1 ? ` · ${streak} in a row` : ""}`; msg.className = "fz-banner good"; hud(); nextWord();
      } else {
        streak = 0; msg.textContent = "Not that one. Try again or skip."; msg.className = "fz-banner bad"; hud();
        tiles.classList.remove("fz-shake"); void tiles.offsetWidth; tiles.classList.add("fz-shake");
      }
    }
    function skip() {
      if (state !== "play") return;
      skips++; seen[seen.length - 1].s = "skipped"; streak = 0; left -= 4; msg.textContent = `It was “${word}”. Next word!`; msg.className = "fz-banner"; hud();
      if (left <= 0) return end(); nextWord(); input.focus();
    }
    function finalize() { if (reported || (score <= 0 && solved === 0)) return null; reported = true; return api.report({ game: "scramble", score, n: solved }); }
    function end() {
      state = "over"; clearInterval(tick); input.disabled = true; skipBtn.disabled = true;
      const r = finalize() || { newBest: false };
      overlay(stage, resultHtml({ title: "Time's up!", big: fmt(score), label: "points", r, rows: [["WORDS SOLVED", solved], ["BEST STREAK", bestStreak], ["SKIPS", skips]] }).replace('data-act="close">Close</button></div>', 'data-act="close">Close</button><button type="button" class="btn btn-secondary" data-act="reveal">Reveal words</button></div>'), (a) => { if (a === "close") closeGame(); else if (a === "reveal") showWords(); else restart(); });
    }
    function showWords() {
      const mark = { solved: "✓ solved", skipped: "skipped", left: "not solved" };
      overlay(stage, `<h3>All words</h3><div class="fz-res" style="flex-wrap:wrap;max-height:240px;overflow:auto">${seen.map((x) => `<span><small>${mark[x.s]}</small><b>${esc(x.w)}</b></span>`).join("")}</div><div class="row"><button type="button" class="btn btn-primary" data-act="again">Play again</button><button type="button" class="btn btn-secondary" data-act="close">Close</button></div>`, (a) => { if (a === "close") closeGame(); else restart(); });
    }
    function countdown() { const now = performance.now(), dt = Math.min(0.5, (now - last) / 1000); last = now; left -= dt; hud(); if (left <= 0) { left = 0; hud(); end(); } }
    function restart() {
      noOverlay(stage); score = 0; solved = 0; streak = 0; bestStreak = 0; skips = 0; left = LIMIT; reported = false; state = "play"; word = ""; seen = [];
      msg.textContent = "Unscramble the letters!"; msg.className = "fz-banner"; startBtn.hidden = true; input.disabled = false; skipBtn.disabled = false;
      hud(); nextWord(); input.focus(); clearInterval(tick); last = performance.now(); tick = setInterval(countdown, 100);
    }
    startBtn.addEventListener("click", restart);
    skipBtn.addEventListener("click", skip);
    input.addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); submit(); } if (e.key === "Tab") { e.preventDefault(); skip(); } });
    input.addEventListener("input", () => { if (state === "play" && input.value.trim().toLowerCase() === word) submit(); });
    hud(); startBtn.focus();
    window.__fzScramble = () => ({ word, state, solved, score });
    return { destroy() { alive = false; clearInterval(tick); if (state !== "over") finalize(); delete window.__fzScramble; void alive; void pool; } };
  }

  /* ======================= Guess the Word ======================= */
  const ANSWERS = [...new Set(String(window.FZ_ANSWERS || "").split(/\s+/).filter((w) => /^[a-z]{5}$/.test(w)))];
  const VALID = new Set([...ANSWERS, ...String(window.FZ_VALID || "").split(/\s+/).filter((w) => /^[a-z]{5}$/.test(w)), ...TM.WORD_LIST.filter((w) => /^[a-z]{5}$/.test(w))]);
  if (ANSWERS.length < 20) ["apple", "plane", "crane", "light", "water", "house", "music", "river", "storm", "dream"].forEach((w) => { ANSWERS.push(w); VALID.add(w); });
  function guess(root) {
    root.innerHTML = head("🔤", "Guess the Word", "Find the hidden five-letter word in six tries. On your third try you get a clue about the word. Green means right letter, right place. Gold means the letter is in the word but elsewhere. Grey means it is not in the word. Three lives per run.",
      '<span>SCORE <b id="gScore">0</b></span><span>SOLVED <b id="gSolved">0</b></span><span class="hearts">LIVES <b id="gLives">♥♥♥</b></span><span>STREAK <b id="gStreak">0</b></span>') +
      `<div class="fz-stage fz-guess" id="gStage"><div class="fz-banner" id="gMsg" aria-live="polite">Type a five-letter word</div><div class="fz-clue" id="gClue" hidden></div><div class="fz-board" id="gBoard" aria-label="Guess board"></div><div class="fz-kb" id="gKb"></div><button type="button" class="btn btn-secondary" id="gReveal" hidden>👁 Reveal word (−1 ♥)</button></div><p class="fz-keys"><kbd>A–Z</kbd> type · <kbd>Enter</kbd> guess · <kbd>Backspace</kbd> delete</p>`;
    const stage = $("gStage"), board = $("gBoard"), kb = $("gKb"), msg = $("gMsg"), revealBtn = $("gReveal"), clueEl = $("gClue");
    const clueFor = (w) => (window.FZ_CLUES && window.FZ_CLUES[w]) || `It starts with “${w[0].toUpperCase()}”, ends with “${w[4].toUpperCase()}” and has ${w.split("").filter((c) => "aeiou".includes(c)).length} vowel${w.split("").filter((c) => "aeiou".includes(c)).length === 1 ? "" : "s"}.`;
    const ROWS = 6, COLS = 5;
    let answer = "", row = 0, cur = "", score = 0, solved = 0, fast = 0, lives = 3, streak = 0, bestStreak = 0, locked = true, reported = false, state = "ready", deck = [], status = {}, timers = [];
    const later = (f, ms) => { const t = setTimeout(f, ms); timers.push(t); };
    const hud = () => { $("gScore").textContent = fmt(score); $("gSolved").textContent = solved; $("gLives").textContent = "♥".repeat(Math.max(0, lives)) + "♡".repeat(Math.max(0, 3 - lives)); $("gStreak").textContent = streak; };
    const ROWSK = ["qwertyuiop", "asdfghjkl", "zxcvbnm"];
    kb.innerHTML = ROWSK.map((r, i) => `<div class="fz-kbrow">${i === 2 ? '<button type="button" class="fz-key wide" data-k="enter">Enter</button>' : ""}${r.split("").map((l) => `<button type="button" class="fz-key" data-k="${l}">${l}</button>`).join("")}${i === 2 ? '<button type="button" class="fz-key wide" data-k="back" aria-label="Backspace">⌫</button>' : ""}</div>`).join("");
    kb.addEventListener("click", (e) => { const b = e.target.closest("[data-k]"); if (!b) return; key(b.dataset.k); });
    const cells = () => board.children;
    function buildBoard() {
      board.innerHTML = Array.from({ length: ROWS }, () => `<div class="fz-brow">${'<span class="fz-bc"></span>'.repeat(COLS)}</div>`).join("");
    }
    function paintRow() {
      const rowEl = board.children[row]; if (!rowEl) return;
      [...rowEl.children].forEach((c, i) => { c.textContent = cur[i] ? cur[i].toUpperCase() : ""; c.classList.toggle("fill", !!cur[i]); });
    }
    function newWord() {
      if (!deck.length) deck = shuffle(ANSWERS.slice());
      answer = deck.pop(); row = 0; cur = ""; status = {}; locked = false; revealBtn.hidden = true; clueEl.hidden = true; buildBoard();
      kb.querySelectorAll(".fz-key").forEach((k) => { k.className = "fz-key" + (k.dataset.k.length > 1 ? " wide" : ""); });
      msg.textContent = "Type a five-letter word"; msg.className = "fz-banner"; hud();
    }
    function evaluate(g, a) {
      const res = Array(COLS).fill("x"), left = {};
      for (let i = 0; i < COLS; i++) { if (g[i] === a[i]) res[i] = "g"; else left[a[i]] = (left[a[i]] || 0) + 1; }
      for (let i = 0; i < COLS; i++) if (res[i] !== "g" && left[g[i]] > 0) { res[i] = "y"; left[g[i]]--; }
      return res;
    }
    function key(k) {
      if (state === "ready") return start();
      if (state !== "play" || locked) return;
      if (k === "enter") return submit();
      if (k === "back") { cur = cur.slice(0, -1); paintRow(); return; }
      if (/^[a-z]$/.test(k) && cur.length < COLS) { cur += k; paintRow(); }
    }
    function submit() {
      if (cur.length < COLS) { msg.textContent = "Not enough letters"; msg.className = "fz-banner bad"; return shake(); }
      if (!VALID.has(cur)) { msg.textContent = "Not in the word list"; msg.className = "fz-banner bad"; return shake(); }
      locked = true;
      const res = evaluate(cur, answer), rowEl = board.children[row], g = cur;
      [...rowEl.children].forEach((c, i) => { later(() => { c.classList.add("flip", "r" + res[i]); }, i * 130); });
      later(() => {
        const rank = { x: 1, y: 2, g: 3 };
        for (let i = 0; i < COLS; i++) { const cl = res[i]; if (!status[g[i]] || rank[cl] > rank[status[g[i]]]) status[g[i]] = cl; }
        kb.querySelectorAll(".fz-key[data-k]").forEach((b) => { const st = status[b.dataset.k]; if (st) b.classList.add("k" + st); });
        if (g === answer) return win(row + 1);
        row++; cur = "";
        if (row >= ROWS) return lose();
        locked = false; revealBtn.hidden = row < 4; if (row >= 2) { clueEl.textContent = "💡 Clue: " + clueFor(answer); clueEl.hidden = false; } msg.textContent = `${ROWS - row} ${ROWS - row === 1 ? "guess" : "guesses"} left`; msg.className = "fz-banner";
      }, COLS * 130 + 150);
    }
    revealBtn.addEventListener("click", () => {
      if (state !== "play" || locked || row < 4) return;
      locked = true; cur = ""; paintRow(); lose(); // revealing costs one life, then the next word follows
    });
    function shake() { const el = board.children[row]; if (!el) return; el.classList.remove("fz-shake"); void el.offsetWidth; el.classList.add("fz-shake"); }
    function win(tries) {
      revealBtn.hidden = true; streak++; bestStreak = Math.max(bestStreak, streak); solved++; if (tries <= 3) fast++;
      const gain = 100 + (ROWS + 1 - tries) * 40 + Math.min(10, streak) * 15; score += gain;
      msg.textContent = `${["Genius!", "Magnificent!", "Impressive!", "Splendid!", "Great!", "Phew!"][tries - 1]} +${gain}`; msg.className = "fz-banner good"; hud();
      later(newWord, 1400);
    }
    function lose() {
      revealBtn.hidden = true; lives--; streak = 0; hud(); msg.textContent = `The word was “${answer.toUpperCase()}”`; msg.className = "fz-banner bad";
      if (lives <= 0) later(end, 1800); else later(newWord, 2200);
    }
    function finalize() { if (reported || (score <= 0 && solved === 0)) return null; reported = true; return api.report({ game: "guess", score, n: solved, fast }); }
    function end() {
      state = "over"; locked = true; revealBtn.hidden = true;
      const r = finalize() || { newBest: false };
      overlay(stage, resultHtml({ title: "Run complete", big: fmt(score), label: "points", r, rows: [["WORDS SOLVED", solved], ["BEST STREAK", bestStreak], ["IN 3 OR FEWER", fast]] }), (a) => { if (a === "close") closeGame(); else restart(); });
    }
    function restart() { timers.forEach(clearTimeout); timers = []; noOverlay(stage); score = 0; solved = 0; fast = 0; lives = 3; streak = 0; bestStreak = 0; reported = false; state = "play"; newWord(); }
    function start() { if (state === "ready") restart(); }
    const onKey = (e) => {
      if (modal.hidden || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === "Enter") { if (document.activeElement && document.activeElement.closest("[data-act],button")) return; e.preventDefault(); return key("enter"); }
      if (e.key === "Backspace") { e.preventDefault(); return key("back"); }
      if (/^[a-zA-Z]$/.test(e.key)) { e.preventDefault(); key(e.key.toLowerCase()); }
    };
    document.addEventListener("keydown", onKey);
    buildBoard(); hud();
    overlay(stage, `<h3>Ready to guess?</h3><p>A new hidden word appears every round. Solve it in as few guesses as you can, and keep a streak going for bonus points.</p><button type="button" class="btn btn-primary" data-act="start">Start game</button>`, () => { noOverlay(stage); start(); });
    window.__fzGuess = () => ({ answer, row, cur, state, solved, lives, score });
    return { destroy() { timers.forEach(clearTimeout); document.removeEventListener("keydown", onKey); if (state !== "over") finalize(); delete window.__fzGuess; } };
  }

  /* ======================= boot ======================= */
  renderPage(); renderPuzzle();
  const params = new URLSearchParams(location.search), want = params.get("game");
  if (want && ["invaders", "memory", "scramble", "guess"].includes(want)) { try { history.replaceState(null, "", location.pathname + location.hash); } catch {} setTimeout(() => openGame(want), 300); }
})();
