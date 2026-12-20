/* Frokey rewards engine: XP + levels + ranks (Newbie … Legend), daily challenges, daily streak (with streak freezes),
   accuracy streaks (100% / 97% / 95%) and achievements.

   - Daily challenges and streaks work for everyone (stored in this browser).
   - Achievements unlock only for signed-in users. Progress is counted for everyone, so achievements
     that were already earned unlock the moment someone signs in.
   - Pages mount widgets with  data-tn="daily | streak | chart | ach | accstreaks | level".
   - Practice and test sessions arrive through the "tn:result" event fired by TM.saveResult();
     games and the puzzle report through TNR.game() / TNR.puzzle(). */
const TNR = (() => {
  "use strict";
  const KEY = "typenets_rewards_v2";
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const $ = (sel, root = document) => root.querySelector(sel);
  const fmt = (n) => Number(n).toLocaleString();

  /* ---------- dates ---------- */
  const pad = (n) => String(n).padStart(2, "0");
  const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const today = () => ymd(new Date());
  const dayNum = (s) => { const [y, m, d] = s.split("-").map(Number); return Math.round(Date.UTC(y, m - 1, d) / 86400000); };
  const shift = (s, n) => { const [y, m, d] = s.split("-").map(Number); return ymd(new Date(y, m - 1, d + n)); };
  const rng = (seed) => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

  /* ---------- state ---------- */
  const fresh = () => ({
    v: 4, xp: 0,
    c: { words: 0, secs: 0, sessions: 0, practice: 0, bestWpm: 0, perfect: 0, letters: 6, perfectDays: 0,
      run: { a100: 0, a97: 0, a95: 0 }, best: { a100: 0, a97: 0, a95: 0 },
      games: 0, plays: { invaders: 0, memory: 0, guess: 0, scramble: 0 }, scores: { invaders: 0, memory: 0, guess: 0, scramble: 0 },
      cyc: { a100: 0, a100x10: 0, a100x25: 0, a100x50: 0, d7: 0 }, bestCombo: 0, bestWave: 0, bestRound: 0, bestGuess: 0, bestScramble: 0, guessWins: 0, fastGuess: 0, puzzles: 0, puzzleStreak: 0, puzzleLast: "",
      tests: 0, cleanTests: 0, bestCleanTest: 0, bestTest: 0, testRecords: 0, fzRecords: 0, perfectTests: 0, flags: { allLetters: false, onBoard: false } },
    mp: { races: [], finished: 0, podiums: 0, wins: 0, streak: 0, bestStreak: 0, fastest: 0, cycle: 0, rockets: 0 },
    xpLog: [], day: null, seen: [], rep: {},
    daily: { date: "", tasks: [], wpm: 25, done: {}, all: false, log: [] },
    streak: { count: 0, best: 0, last: "", freezes: 0, hist: {}, saved: 0 },
    ach: {}, popup: "",
    puzzle: { date: "", solved: false, tries: 0 },
    mig: null, // set once when a pre-rank (v2) save is converted: { from, at, before, after, toast }
  });
  let S = load();
  function load() {
    let s;
    try { s = JSON.parse(localStorage.getItem(KEY)); } catch { s = null; }
    const f = fresh();
    if (!s || typeof s !== "object") {
      s = f;
      try { // carry over scores/XP from the first Fun Zone version
        const old = JSON.parse(localStorage.getItem("typenets_fun_v1") || "null");
        if (old) { s.xp = Number(old.xp) || 0; Object.assign(s.c.scores, old.scores || {}); s.c.games = Number(old.gamesPlayed) || 0; }
      } catch {}
    }
    s.c = { ...f.c, ...s.c, run: { ...f.c.run, ...(s.c || {}).run }, best: { ...f.c.best, ...(s.c || {}).best }, plays: { ...f.c.plays, ...(s.c || {}).plays }, scores: { ...f.c.scores, ...(s.c || {}).scores } };
    s.c.flags = { ...f.c.flags, ...((s.c || {}).flags || {}) };
    s.c.cyc = { ...f.c.cyc, ...((s.c || {}).cyc || {}) };
    s.rep = s.rep && typeof s.rep === "object" ? s.rep : {}; // times each repeating achievement has paid, per account
    s.mp = { ...f.mp, ...(s.mp || {}) }; if (!Array.isArray(s.mp.races)) s.mp.races = [];
    s.xpLog = Array.isArray(s.xpLog) ? s.xpLog : [];
    s.daily = { ...f.daily, ...s.daily };
    s.streak = { ...f.streak, ...s.streak };
    s.puzzle = { ...f.puzzle, ...s.puzzle };
    s.ach = s.ach || {};
    return s;
  }
  function save() { try { S.t = Date.now(); localStorage.setItem(KEY, JSON.stringify(S)); } catch {} }

  /* ---------- auth (achievements need a signed-in account) ---------- */
  let auth = { signedIn: false, uid: null };
  const readCache = () => { try { const p = JSON.parse(localStorage.getItem("typenetsProfile_v3") || "null"); return p && p.user_id ? { signedIn: true, uid: p.user_id } : { signedIn: false, uid: null }; } catch { return { signedIn: false, uid: null }; } };
  async function initAuth() {
    auth = readCache();
    const LB = window.TPLeaderboard;
    if (LB && LB.configured && LB.configured()) {
      try {
        await LB.init();
        const set = (st) => { auth = { signedIn: !!st.signedIn, uid: st.user ? st.user.id : null }; };
        set(LB.state());
        LB.onChange((st) => { set(st); afterAuth(); });
      } catch { /* offline or SDK blocked: keep the cached answer */ }
    }
    afterAuth();
  }
  function afterAuth() { evalAchievements(true); changed(); refreshServer(); }
  const signedIn = () => !!auth.signedIn && !!auth.uid;
  async function signIn() {
    const LB = window.TPLeaderboard;
    try { if (LB) await LB.signInWithGoogle(); else toast({ icon: "🔒", title: "Sign-in unavailable", text: "Open Settings to sign in." }); }
    catch (e) { toast({ icon: "⚠️", title: "Could not start sign-in", text: String((e && e.message) || e) }); }
  }

  /* ---------- levels, ranks and the XP economy ---------- */
  /* Ranks come from ranks.js (Newbie < 10k XP … Legend 500k+ XP). Level L needs 50·(L-1)·L XP in total. */
  const RK = window.TNRanks || (() => { // defensive fallback if ranks.js failed to load
    const RANKS = [{ id: "newbie", name: "Newbie", min: 0, icon: "🌱", color: "#8b95a7" }];
    const need = (L) => 50 * (L - 1) * L;
    const info = (xp) => { xp = Math.max(0, Math.floor(Number(xp) || 0)); let L = 1; while (xp >= need(L + 1)) L++; const lo = need(L), hi = need(L + 1); return { xp, level: L, into: xp - lo, span: hi - lo, pct: Math.round(((xp - lo) / (hi - lo)) * 100), rank: RANKS[0], rankIndex: 0, next: null, toNext: 0, rankPct: 100 }; };
    return { RANKS, need, info, level: (xp) => info(xp).level, rank: (xp) => info(xp).rank };
  })();
  const need = RK.need;
  function level() {
    const i = RK.info(S.xp);
    return { level: i.level, title: i.rank.name, rank: i.rank, rankIndex: i.rankIndex, next: i.next, toNext: i.toNext, rankPct: i.rankPct, into: i.into, span: i.span, pct: i.pct };
  }
  /* Every XP number lives in this table, so the economy can be tuned in one place.
     XP is a separate competitive score. When signed in, it is the SERVER's number: it comes only from typing tests the server
     verified (TPLeaderboard.beginTest / submit) and from the achievements the server grants (SRV_ACH below). The browser never
     sends XP. Races, practice and the other badges are tracked on this device and pay no leaderboard XP. Signed out, the local
     XP below is only a preview and is replaced by the server's number on sign-in. */
  const XP = {
    word: { Test: 1.4 },                                    // only completed typing tests pay per-word XP
    skill: (wpm) => Math.min(2, 0.3 + (Number(wpm) || 0) / 70),
    acc: [[99.95, 1.2], [98, 1.1], [95, 1], [90, 0.8], [80, 0.3], [0, 0]],
    minWords: 10, minSec: 8,
    dayFull: 2500, dayRate: 0.4,
    streakDay: { words: 50 },
    testRecord: { min: 20, max: 100, perWpm: 0.8, minWpm: 25, minAcc: 93, baseline: 5, perDay: 2, margin: 2 },
    gameRecord: { baseline: 5 },
    race: { dayCap: 2500, finish: 30, perWpm: 1.5, podium: 50, win: 120, cap: 500, minWpm: 20, minAcc: 85 },
    ach: { Bronze: 60, Silver: 180, Gold: 450, Platinum: 1200 },
    limits: { maxWpm: 260, dayXp: 12000 },
  };
  const accMult = (acc) => (XP.acc.find(([min]) => acc >= min) || [0, 0])[1];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  /* Daily bookkeeping for caps (reset automatically each day). */
  function dayBook() {
    const t = today();
    if (!S.day || S.day.date !== t) S.day = { date: t, textXp: 0, raceXp: 0, testRecords: 0, xp: 0 };
    return S.day;
  }
  /* Input validation for finished texts: rejects impossible values and reconciles the reported speed with the typed text. */
  function sane(e) {
    const sec = Number(e.duration) || 0, acc = Number(e.accuracy);
    let wpm = Number(e.wpm) || 0;
    if (!Number.isFinite(acc) || acc < 0 || acc > 100.0001 || !Number.isFinite(wpm) || wpm < 0 || sec < 1) return null;
    const chars = Number(e.correctChars) || 0;
    if (chars > 0 && sec > 0) {
      const calc = chars / 5 / (sec / 60);
      if (wpm > calc * 1.35 + 5) wpm = calc; // a reported speed the typed text cannot support is replaced by the computed one
    }
    if (wpm > XP.limits.maxWpm) return null; // faster than any human typist: ignore the whole result
    return { wpm: Math.round(wpm * 10) / 10, acc, sec };
  }
  const seenId = (id) => {
    if (id == null) return false;
    S.seen = Array.isArray(S.seen) ? S.seen : [];
    if (S.seen.includes(id)) return true;
    S.seen.push(id); if (S.seen.length > 120) S.seen.shift();
    return false;
  };
  /* Lower-bound XP for lifetime counters. Used once to convert old (pre-rank) saves, and mirrored in
     supabase/migrations/20260401000000_xp_ranks.sql to refresh the leaderboard for people who have not come back yet. */
  function retroXp(s) {
    const c = s.c || {}, m = s.mp || {}, st = s.streak || {}, n = (v) => Math.max(0, Number(v) || 0);
    return Math.round(
      // Practice progress, letter unlocks, daily streaks, and Fun Zone are not leaderboard XP.
      n(m.finished) * XP.race.finish + n(m.podiums) * XP.race.podium + n(m.wins) * XP.race.win);
  }
  /* gain() adds XP quietly and keeps the last few entries for the XP tab; addXp() also announces level/rank-ups. */
  function gain(n, why, uncapped) {
    n = Math.round(n); if (!(n > 0)) return 0; // XP is never removed or negative
    if (signedIn()) return 0;                   // signed in: XP is awarded by the server only (applyServer)
    const d = dayBook();
    if (!uncapped && d.xp + n > XP.limits.dayXp) n = Math.max(0, XP.limits.dayXp - d.xp); // absolute daily ceiling, whatever the source
    if (!n) return 0;
    d.xp += n;
    S.xp = (S.xp || 0) + n;
    S.xpLog = S.xpLog || []; S.xpLog.unshift({ t: Date.now(), n, why: why || "" }); if (S.xpLog.length > 14) S.xpLog.length = 14;
    return n;
  }
  /* Level-ups and rank-ups are announced once per event (finishEvent), whatever mix of XP the event paid out. */
  let seen = null;
  function announce() {
    const l = level();
    if (!seen) { seen = { level: l.level, rank: l.rankIndex }; return; }
    if (l.rankIndex > seen.rank) toast({ icon: l.rank.icon, title: `Rank up: ${l.rank.name}!`, text: `${fmt(S.xp)} XP · Level ${l.level}${l.next ? ` · next: ${l.next.name} at ${fmt(l.next.min)} XP` : " · the top rank"}`, cls: "lvl" });
    else if (l.level > seen.level) toast({ icon: "🏅", title: `Level ${l.level}`, text: `${l.title} · ${fmt(S.xp)} XP`, cls: "lvl" });
    seen = { level: l.level, rank: l.rankIndex };
  }
  function addXp(n, why) { n = gain(n, why); if (n) announce(); }
  /* big one-off rewards (records, race podiums, full alphabet): always get their own toast */
  function bonusXp(n, icon, title, why) {
    n = gain(n, why || title);
    toast({ icon, title, text: n ? `+${fmt(n)} XP` : /^Multiplayer/.test(why || "") ? "Casual race · no XP" : "", cls: "ach" });
  }
  /* ---------- daily challenges ---------- */
  const isText = (e) => e.k === "text";
  const sum = (L, f) => L.reduce((a, e) => a + (f(e) || 0), 0);
  const practice = (L) => L.filter((e) => isText(e) && e.type === "Practice" && e.words >= 10);
  function maxRun(L, thr) { let best = 0, run = 0; for (const e of practice(L)) { if (e.acc >= thr) best = Math.max(best, ++run); else run = 0; } return best; }
  const T = (id, tier, icon, title, goal, unit, fn) => ({ id, tier, icon, title, goal, unit, fn });
  const catalog = (wpm) => ({
    A: [
      T("w300", "A", "⌨️", "Type 300 words", 300, "words", (L) => sum(L, (e) => isText(e) && e.words)),
      T("w400", "A", "⌨️", "Type 400 words", 400, "words", (L) => sum(L, (e) => isText(e) && e.words)),
      T("w500", "A", "⌨️", "Type 500 words", 500, "words", (L) => sum(L, (e) => isText(e) && e.words)),
      T("w600", "A", "⌨️", "Type 600 words", 600, "words", (L) => sum(L, (e) => isText(e) && e.words)),
      T("min5", "A", "⏱️", "Type for 5 minutes", 5, "min", (L) => Math.round(sum(L, (e) => isText(e) && e.sec) / 6) / 10),
      T("tx3", "A", "📄", "Finish 3 practice texts", 3, "texts", (L) => practice(L).length),
    ],
    B: [
      T("acc100", "B", "🎯", "Finish a practice text at 100% accuracy", 1, "text", (L) => practice(L).filter((e) => e.acc >= 99.95).length),
      T("run97", "B", "🔥", "Two texts in a row at 97%+ accuracy", 2, "in a row", (L) => maxRun(L, 97)),
      T("run95", "B", "🔥", "Three texts in a row at 95%+ accuracy", 3, "in a row", (L) => maxRun(L, 95)),
      T("acc97", "B", "✨", "Finish 2 practice texts at 97%+", 2, "texts", (L) => practice(L).filter((e) => e.acc >= 97).length),
      T("wpm", "B", "⚡", `Reach ${wpm} WPM with 90%+ accuracy`, wpm, "WPM", (L) => Math.max(0, ...L.filter((e) => isText(e) && e.acc >= 90).map((e) => e.wpm))),
    ],
    C: [
      T("play", "C", "🎮", "Play any Fun Zone game", 1, "game", (L) => L.filter((e) => e.k === "game").length),
      T("puzzle", "C", "🧩", "Solve the daily word scramble", 1, "puzzle", (L) => L.filter((e) => e.k === "puzzle").length),
      T("inv80", "C", "🚀", "Score 80 in Word Invaders", 80, "pts", (L) => Math.max(0, ...L.filter((e) => e.game === "invaders").map((e) => e.score))),
      T("guess1", "C", "🔤", "Solve a word in Guess the Word", 1, "word", (L) => sum(L, (e) => e.game === "guess" && e.n)),
      T("scr6", "C", "🔀", "Unscramble 6 words in Word Scramble", 6, "words", (L) => sum(L, (e) => e.game === "scramble" && e.n)),
      T("mem4", "C", "🧠", "Reach round 4 in Memory Sprint", 4, "rounds", (L) => Math.max(0, ...L.filter((e) => e.game === "memory").map((e) => e.n))),
    ],
  });
  function wpmTarget() {
    try {
      const h = TM.history().filter((x) => x.type === "Practice" && Number(x.wpm) > 0).slice(-10);
      if (!h.length) return 20;
      const avg = h.reduce((a, x) => a + Number(x.wpm), 0) / h.length;
      return Math.max(10, Math.min(90, Math.round(avg + 2)));
    } catch { return 20; }
  }
  function ensureDay() {
    const t = today();
    if (S.daily.date === t && S.daily.tasks.length === 3) return;
    // streak bookkeeping for the days that passed since the last full day
    const st = S.streak;
    if (st.count > 0 && st.last && st.last !== t) {
      const missed = dayNum(t) - dayNum(st.last) - 1;
      if (missed > 0) {
        if (st.freezes >= missed) { st.freezes -= missed; st.last = shift(t, -1); st.saved = missed; }
        else { st.count = 0; st.saved = 0; S.c.cyc.d7 = 0; }
      }
    }
    const r = rng(dayNum(t) * 97 + 13), wpm = wpmTarget(), cat = catalog(wpm);
    // never repeat yesterday's challenge in the same slot
    const prev = S.daily.tasks || [];
    const pick = (arr) => { let a = arr.filter((x) => !prev.includes(x.id)); if (!a.length) a = arr; return a[Math.floor(r() * a.length)].id; };
    S.daily = { date: t, tasks: [pick(cat.A), pick(cat.B), pick(cat.C)], wpm, done: {}, all: false, log: [] };
    S.streak.hist[t] = 0;
    const keep = Object.keys(S.streak.hist).sort().slice(-45);
    S.streak.hist = Object.fromEntries(keep.map((k) => [k, S.streak.hist[k]]));
    save();
  }
  function tasks() {
    ensureDay();
    const cat = catalog(S.daily.wpm), all = [...cat.A, ...cat.B, ...cat.C];
    return S.daily.tasks.map((id) => {
      const d = all.find((x) => x.id === id) || cat.A[0];
      const raw = d.fn(S.daily.log), val = S.daily.done[id] ? Math.max(raw, d.goal) : raw;
      return { ...d, value: Math.min(val, d.goal), done: !!S.daily.done[id] || raw >= d.goal };
    });
  }
  /* A streak day needs real typing: a set number of words in practice or tests, or a finished race. Games alone do not count. */
  function dayQualifies() {
    const L = S.daily.log || [];
    return L.some((e) => e.k === "race") || L.reduce((a, e) => a + (e.k === "text" ? e.words || 0 : 0), 0) >= XP.streakDay.words;
  }
  function evalDaily() {
    if (!S.daily.log.length || !dayQualifies()) return 0;
    S.streak.hist[today()] = 3;
    if (!S.daily.all) {
      S.daily.all = true;
      const st = S.streak, y = shift(today(), -1);
      const cont = st.count > 0 && st.last === y;
      st.count = cont ? st.count + 1 : 1; S.c.cyc.d7 = cont ? S.c.cyc.d7 + 1 : 1;
      st.last = today(); st.best = Math.max(st.best, st.count); S.c.perfectDays++;
      let extra = "";
      // the 7-day streak XP now comes from the Week Warrior achievement (500 XP every next 7 days)
      if (st.count % 7 === 0 && st.freezes < 2) { st.freezes++; extra = "Streak freeze earned"; }
      if (st.count > 1 || extra) toast({ icon: "🔥", title: `${st.count}-day streak`, text: extra || "Keep it going tomorrow", cls: "streak" });
    }
    return 0;
  }

  /* ---------- achievements ---------- */
  /* Tiers: Bronze (quick wins) > Silver > Gold > Platinum (real dedication, but all reachable).
     Skill-focused families: Firsts, Accuracy, Goals, Speed, Multiplayer and Ranks. Fun Zone is not an achievement or XP source.
     Ids never change, so anything already unlocked stays unlocked. */
  const TIER_XP = XP.ach;
  const A = (id, tier, cat, icon, title, desc, goal, val, xp) => ({ id, tier, cat, icon, title, desc, goal, val, xp: xp == null ? TIER_XP[tier] : xp });
  const cleanTests = () => { try { return TM.history().filter((x) => x.type === "Test" && Number(x.accuracy) >= 93 && Number(x.duration) >= 25 && Number(x.wpm) > 0); } catch { return []; } };
  const practiceRuns = () => { try { return TM.history().filter((x) => x.type === "Practice" && !x.lessonId && Number(x.words) >= 10); } catch { return []; } };
  const avgOfLast = (list, n, f) => (list.length >= n ? list.slice(-n).reduce((a, x) => a + (Number(f(x)) || 0), 0) / n : 0);
  /* Achievement XP follows the Frokey table: one-time unlocks pay big (up to 5,000 XP).
     rep:true = a "#" achievement: the count restarts after every completed streak and pays again each time. */
  const rep = (a) => ((a.rep = true), a);
  const ACH = [
    /* ---- Firsts ---- */
    A("first1", "Bronze", "Firsts", "📝", "First Text", "Finish your first typing text.", 1, (c) => c.sessions, 100),
    A("firstLetter", "Bronze", "Firsts", "🔓", "First Letter Unlocked", "Unlock your first new letter in adaptive practice.", 1, (c) => c.letters - 6, 200),
    A("tst1", "Bronze", "Firsts", "⏱️", "Test Taker", "Finish your first typing test.", 1, (c) => c.tests, 100),
    A("p1", "Bronze", "Firsts", "🎯", "Bullseye", "Finish a practice text at 100% accuracy.", 1, (c) => c.perfect, 200),
    A("d1", "Bronze", "Firsts", "🌅", "Day One", "Start your daily streak.", 1, (c, s) => s.best, 500),
    A("lv2", "Bronze", "Firsts", "⬆️", "Level Up", "Reach level 2.", 2, () => level().level, 200),
    A("rhythm5", "Bronze", "Firsts", "⌨️", "Rhythm Starter", "Average at least 95% accuracy across your last 5 practice sessions.", 95, () => Math.floor(avgOfLast(practiceRuns(), 5, (x) => x.accuracy)), 200),
    A("cleanstart", "Bronze", "Firsts", "🎯", "Clean Start", "Complete a practice session with at least 95% accuracy.", 1, () => practiceRuns().filter((x) => Number(x.accuracy) >= 95).length, 150),
    A("onboard", "Bronze", "Firsts", "📋", "On the Board", "Get your first score on the leaderboard.", 1, (c) => (c.flags.onBoard ? 1 : 0), 200),
    A("mp1", "Bronze", "Firsts", "🏁", "First Lap", "Finish your first multiplayer race.", 1, (c, s, m) => m.finished, 100),
    A("mpw1", "Silver", "Firsts", "🥇", "First Victory", "Win your first multiplayer race.", 1, (c, s, m) => m.wins, 500),
    /* ---- Accuracy streaks (practice texts in a row) ---- */
    A("r97x3", "Bronze", "Accuracy", "🏹", "Steady Aim", "3 practice texts in a row at 97% or better.", 3, (c) => c.best.a97, 300),
    A("r100x3", "Silver", "Accuracy", "💎", "Flawless Trio", "3 practice texts in a row at 100%.", 3, (c) => c.best.a100, 300),
    A("r97x5", "Silver", "Accuracy", "🔥", "Precision Run", "5 practice texts in a row at 97% or better.", 5, (c) => c.best.a97, 500),
    A("p10", "Silver", "Accuracy", "🎖️", "Sharpshooter", "Finish 10 practice texts at 100% accuracy.", 10, (c) => c.perfect, 1000),
    rep(A("r100x5", "Gold", "Accuracy", "🌟", "Perfect Five", "5 practice texts in a row at 100%. The count restarts after every 5.", 5, (c) => c.cyc.a100, 500)),
    A("r95x10", "Gold", "Accuracy", "🛡️", "Consistency Machine", "10 practice texts in a row at 95% or better.", 10, (c) => c.best.a95, 200),
    A("p25", "Gold", "Accuracy", "🧿", "Perfectionist", "Finish 25 practice texts at 100% accuracy.", 25, (c) => c.perfect, 1000),
    A("acc97avg", "Gold", "Accuracy", "🎯", "Clean Typist", "Average 97% accuracy over your last 20 practice texts.", 97, () => Math.floor(avgOfLast(practiceRuns(), 20, (x) => x.accuracy)), 400),
    rep(A("r100x10", "Platinum", "Accuracy", "🏛️", "Untouchable", "10 practice texts in a row at 100%. The count restarts after every 10.", 10, (c) => c.cyc.a100x10, 1000)),
    rep(A("r100x25", "Platinum", "Accuracy", "🧊", "Flawless Quarter", "25 practice texts in a row at 100%. The count restarts after every 25.", 25, (c) => c.cyc.a100x25, 2500)),
    rep(A("r100x50", "Platinum", "Accuracy", "💠", "Absolute Precision", "50 practice texts in a row at 100%. The count restarts after every 50.", 50, (c) => c.cyc.a100x50, 5000)),
    /* ---- Goals: words, sessions, letters, daily streaks, levels ---- */
    A("w100", "Bronze", "Goals", "🌱", "Getting Started", "Type 100 words.", 100, (c) => c.words, 100),
    A("w1k", "Bronze", "Goals", "✍️", "Wordsmith", "Type 1,000 words.", 1000, (c) => c.words, 200),
    A("ses10", "Bronze", "Goals", "🔁", "Regular", "Finish 10 sessions.", 10, (c) => c.sessions, 200),
    A("d3", "Bronze", "Goals", "🔥", "On a Roll", "Reach a 3-day daily streak.", 3, (c, s) => s.best, 300),
    A("lv5", "Bronze", "Goals", "🏅", "Rising Star", "Reach level 5.", 5, () => level().level, 100),
    A("w5k", "Silver", "Goals", "📄", "Page Turner", "Type 5,000 words.", 5000, (c) => c.words, 500),
    A("ses50", "Silver", "Goals", "💪", "Dedicated", "Finish 50 sessions.", 50, (c) => c.sessions, 200),
    A("t1h", "Silver", "Goals", "⏳", "First Hour", "Type for 1 hour in total.", 3600, (c) => c.secs, 200),
    rep(A("d7", "Silver", "Goals", "📅", "Week Warrior", "Reach a 7-day daily streak, and again every next 7 days.", 7, (c, s) => c.cyc.d7, 500)),
    A("l13", "Silver", "Goals", "🔤", "Halfway There", "Unlock 13 letters in adaptive practice.", 13, (c) => c.letters, 1300),
    A("lv10", "Silver", "Goals", "🔟", "Double Digits", "Reach level 10.", 10, () => level().level, 200),
    A("w10k", "Gold", "Goals", "📚", "Wordweaver", "Type 10,000 words.", 10000, (c) => c.words, 500),
    A("d14", "Gold", "Goals", "🗓️", "Fortnight Focus", "Reach a 14-day daily streak.", 14, (c, s) => s.best, 1400),
    A("pd10", "Gold", "Goals", "🎖️", "Daily Devotee", "Complete 10 perfect days.", 10, (c) => c.perfectDays, 1000),
    A("l26", "Gold", "Goals", "🔠", "Full Alphabet", "Unlock all 26 letters.", 26, (c) => c.letters, 3000),
    A("lv25", "Gold", "Goals", "🌠", "Quarter Century", "Reach level 25.", 25, () => level().level, 500),
    A("d30", "Platinum", "Goals", "🏆", "Monthly Master", "Maintain a 30-day daily streak.", 30, (c, s) => s.best, 3000),
    A("w25k", "Platinum", "Goals", "🏔️", "Marathoner", "Type 25,000 words.", 25000, (c) => c.words, 500),
    A("w50k", "Platinum", "Goals", "🗻", "Typing Titan", "Type 50,000 words.", 50000, (c) => c.words, 500),
    A("lv50", "Platinum", "Goals", "🧭", "Halfway to 100", "Reach level 50.", 50, () => level().level, 500),
    A("d100", "Platinum", "Goals", "💯", "Centurion", "Maintain a 100-day daily streak.", 100, (c, s) => s.best, 2000),
    A("w100k", "Platinum", "Goals", "🌋", "Hundred Thousand", "Type 100,000 words.", 100000, (c) => c.words, 3000),
    /* ---- Speed ---- */
    A("s20", "Bronze", "Speed", "🐣", "Warm Hands", "Reach 20 WPM in a text with 92% accuracy or better.", 20, (c) => c.bestWpm, 200),
    A("s30", "Bronze", "Speed", "🐢", "Steady Hands", "Reach 30 WPM in a text with 92% accuracy or better.", 30, (c) => c.bestWpm, 300),
    A("s50", "Silver", "Speed", "⚡", "Fast Fingers", "Reach 50 WPM in a text with 92% accuracy or better.", 50, (c) => c.bestWpm, 500),
    A("tst10", "Silver", "Speed", "📋", "Test Regular", "Finish 10 typing tests.", 10, (c) => c.tests, 200),
    A("rec1", "Silver", "Speed", "💥", "Record Breaker", "Beat your own typing test record.", 1, (c) => c.testRecords, 50),
    A("ptest1", "Silver", "Speed", "🧊", "Flawless Test", "Finish a typing test of 25 seconds or more at 100% accuracy.", 1, (c) => c.perfectTests, 100),
    A("s70", "Gold", "Speed", "🚀", "Speed Demon", "Reach 70 WPM in a text with 92% accuracy or better.", 70, (c) => c.bestWpm, 700),
    A("rec5", "Gold", "Speed", "🎯", "Record Hunter", "Break your typing test record 5 times.", 5, (c) => c.testRecords, 100),
    A("s100", "Platinum", "Speed", "👑", "Century Typist", "Reach 100 WPM in a text with 92% accuracy or better.", 100, (c) => c.bestWpm, 2000),
    A("s120", "Platinum", "Speed", "⚡", "Beyond Limits", "Reach 120 WPM in a text with 92% accuracy or better.", 120, (c) => c.bestWpm, 300),
    A("s150", "Platinum", "Speed", "🌩️", "Lightning Hands", "Reach 150 WPM in a text with 92% accuracy or better.", 150, (c) => c.bestWpm, 5000),
    A("t80", "Platinum", "Speed", "🏎️", "Sustained Velocity", "Average 80 WPM over your last 10 typing tests (93%+ accuracy).", 80, () => Math.floor(avgOfLast(cleanTests(), 10, (x) => x.wpm)), 1000),
    A("tst100", "Platinum", "Speed", "🧾", "Test Centurion", "Finish 100 typing tests.", 100, (c) => c.tests, 1000),
    /* ---- Skill: practice quality and controlled improvement ---- */
    A("careful5", "Bronze", "Skill", "⌨️", "Careful Start", "Complete 5 practice sessions with at least 90% accuracy.", 5, () => practiceRuns().filter((x) => Number(x.accuracy) >= 90).length, 150),
    A("accuracy95x10", "Silver", "Skill", "🎯", "Accurate Typist", "Average at least 95% accuracy across your last 10 practice sessions.", 95, () => Math.floor(avgOfLast(practiceRuns(), 10, (x) => x.accuracy)), 400),
    A("key10", "Silver", "Skill", "🔤", "Key Confidence", "Unlock 10 letters through practice.", 10, (c) => c.letters, 300),
    A("practice20", "Silver", "Skill", "🧭", "Steady Practice", "Complete 20 practice sessions.", 20, (c) => c.practice, 300),
    A("accuracy97x20", "Gold", "Skill", "📈", "Growing Accuracy", "Average at least 97% accuracy across your last 20 practice sessions.", 97, () => Math.floor(avgOfLast(practiceRuns(), 20, (x) => x.accuracy)), 600),
    A("key20", "Gold", "Skill", "🔠", "Key Explorer", "Unlock 20 letters through practice.", 20, (c) => c.letters, 1000),
    /* ---- Multiplayer ---- */
    A("mpp1", "Bronze", "Multiplayer", "🥉", "Podium Finish", "Finish in the top 3 of a race.", 1, (c, s, m) => m.podiums, 150),
    A("mpf5", "Bronze", "Multiplayer", "🚦", "Regular Racer", "Finish 5 multiplayer races.", 5, (c, s, m) => m.finished, 500),
    A("mpw3", "Silver", "Multiplayer", "🎩", "Hat-trick", "Win 3 multiplayer races in a row.", 3, (c, s, m) => m.bestStreak, 600),
    A("mpf60", "Silver", "Multiplayer", "💨", "Speed Racer", "Finish a race at 60 WPM or faster for the first time.", 60, (c, s, m) => m.fastest, 600),
    A("mpf25", "Silver", "Multiplayer", "🛞", "Paddock Regular", "Finish 25 multiplayer races.", 25, (c, s, m) => m.finished, 500),
    A("mpw10", "Gold", "Multiplayer", "🏆", "Champion", "Win 10 multiplayer races.", 10, (c, s, m) => m.wins, 1000),
    rep(A("mps5", "Platinum", "Multiplayer", "👑", "Unbeatable", "Win 5 races in a row, and again for every next 5.", 5, (c, s, m) => m.cycle, 500)),
    A("mpw25", "Platinum", "Multiplayer", "🌌", "Racing Legend", "Win 25 multiplayer races.", 25, (c, s, m) => m.wins, 2500),
    /* Race Rocket pays every time: a race at 100+ WPM with 95%+ accuracy (handled in race()). */
    rep(A("mpf100", "Platinum", "Multiplayer", "🚀", "Race Rocket", "Finish a race at 100+ WPM with 95%+ accuracy, every time.", 1, (c, s, m) => m.rockets, 1000)),
  ];
  {
    const catOrder = ["Firsts", "Accuracy", "Skill", "Goals", "Speed", "Multiplayer", "Ranks"], tierOrder = ["Bronze", "Silver", "Gold", "Platinum"];
    ACH.sort((x, y) => catOrder.indexOf(x.cat) - catOrder.indexOf(y.cat) || tierOrder.indexOf(x.tier) - tierOrder.indexOf(y.tier));
  }
  /* Achievements the server can verify from its own records (keep in step with achievement_defs in supabase/schema.sql).
     They unlock and pay XP only on the server; every other achievement is a local badge that pays no leaderboard XP. */
  const SRV_ACH = new Set(["tst1", "onboard", "tst10", "tst100", "rec1", "rec5", "ptest1", "s20", "s30", "s50", "s70", "s100", "s120", "s150", "t80", "lv2", "lv5", "lv10", "lv25", "lv50"]);
  ACH.forEach((a) => { a.srv = SRV_ACH.has(a.id); if (!a.srv) a.xp = 0; if (/^s\d+$/.test(a.id)) a.desc = a.desc.replace("in a text with", "in a typing test with"); });
  const srvAch = () => (S.srv && S.srv.uid === auth.uid ? S.srv.ach || {} : {});
  const unlockedMap = () => {
    if (!signedIn()) return {};
    const loc = S.ach[auth.uid] || {}, srv = srvAch(), out = {};
    for (const a of ACH) { const t = a.srv ? srv[a.id] : loc[a.id]; if (t) out[a.id] = t; }
    return out;
  };
  const achProgress = (a) => Math.min(a.goal, Math.max(0, a.val(S.c, S.streak, S.mp) || 0));
  /* Repeating "#" achievements restart their counter every time they pay. */
  function repReset(a) {
    const c = S.c, m = S.mp;
    if (a.id === "r100x5") c.cyc.a100 = 0; else if (a.id === "r100x10") c.cyc.a100x10 = 0; else if (a.id === "r100x25") c.cyc.a100x25 = 0;
    else if (a.id === "r100x50") c.cyc.a100x50 = 0; else if (a.id === "d7") c.cyc.d7 = 0; else if (a.id === "mps5") m.cycle = 0; else if (a.id === "mpf100") m.rockets = 0;
  }
  function evalAchievements() {
    if (!signedIn()) return 0;
    const m = (S.ach[auth.uid] = S.ach[auth.uid] || {}), reps = (S.rep[auth.uid] = S.rep[auth.uid] || {}); const got = []; let total = 0;
    for (let pass = 0; pass < 4; pass++) { // level-based badges can chain off XP awarded by earlier ones
      let any = false;
      for (const a of ACH) {
        if (a.srv) continue; // the server decides these
        if (a.rep) {
          let guard = 0;
          while (achProgress(a) >= a.goal && guard++ < 50) { reps[a.id] = (reps[a.id] || 0) + 1; m[a.id] = Date.now(); repReset(a); got.push(a); total += gain(a.xp, "Achievement: " + a.title, true); any = true; }
        } else if (!m[a.id] && achProgress(a) >= a.goal) { m[a.id] = Date.now(); got.push(a); total += gain(a.xp, "Achievement: " + a.title, true); any = true; }
      }
      if (!any) break;
    }
    if (got.length) {
      save();
      if (got.length === 1) toast({ icon: got[0].icon, title: `Achievement unlocked: ${got[0].title}`, text: `${got[0].desc}${got[0].xp ? ` · +${fmt(got[0].xp)} XP` : ""}`, cls: "ach" });
      else toast({ icon: "🏆", title: `${got.length} achievements unlocked`, text: got.slice(0, 3).map((a) => a.title).join(", ") + (got.length > 3 ? "…" : "") + (total ? ` · +${fmt(total)} XP` : ""), cls: "ach" });
    }
    return got.length;
  }

  /* ---------- converting saves from before ranks (v2) ----------
     Runs once per save, as soon as the engine starts (also when the cloud copy of an old save arrives).
     XP is rebuilt from the lifetime counters, plus the new value of every achievement this account already holds,
     and never goes below what the person had. Achievements they have earned but not yet unlocked unlock on sign-in. */
  function migrateOnce() {
    if ((Number(S.v) || 1) >= 3) { if (S.v < 4) S.v = 4; return false; }
    const before = Math.max(0, Number(S.xp) || 0), act = retroXp(S);
    let owner = null;
    try { owner = readCache().uid || localStorage.getItem("typenetsCloudOwner_v1"); } catch {}
    let held = 0;
    if (owner && S.ach && S.ach[owner]) for (const a of ACH) if (S.ach[owner][a.id]) held += a.xp;
    S.c.perfectTests = Math.max(S.c.perfectTests || 0, 0);
    S.xp = Math.max(before, act + held);
    S.v = 3;
    S.mig = { from: 2, at: Date.now(), before, after: S.xp, toast: false };
    if (S.xp > before) { S.xpLog = S.xpLog || []; S.xpLog.unshift({ t: Date.now(), n: S.xp - before, why: "Progress converted to the new XP ranks" }); if (S.xpLog.length > 14) S.xpLog.length = 14; }
    save();
    return true;
  }
  migrateOnce();
  function migrationToast() {
    const g = S.mig;
    if (!g || g.toast || !g.after) return;
    g.toast = true; save();
    const l = level();
    setTimeout(() => toast({ icon: "✨", title: "XP and ranks updated", text: `Your progress was converted: ${fmt(S.xp)} XP · Level ${l.level} · ${l.title}.${signedIn() ? "" : " Sign in to unlock the achievements you have earned."}`, cls: "lvl" }), 1500);
  }

  /* ---------- recording events ---------- */
  function onText(e) {
    if (!e || !["Practice", "Test"].includes(e.type) || e.lessonId) return;
    const v = sane(e); if (!v) return;                       // impossible values are ignored completely
    if (seenId(e.id)) return;                                 // the same result can never pay twice
    const words = Math.max(0, Math.min(1500, Number(e.words) || Math.round((Number(e.correctChars) || 0) / 5))), acc = v.acc, wpm = v.wpm, sec = v.sec;
    ensureDay();
    const c = S.c, d = dayBook();
    c.words += words; c.secs += sec; c.sessions++;
    const solid = acc >= 92 && (words >= 15 || sec >= 20);   // only clean, reasonably long texts count towards speed milestones
    if (solid) c.bestWpm = Math.max(c.bestWpm, wpm);
    if (e.type === "Practice" && words >= XP.minWords) {
      c.practice++;
      if (acc >= 99.95) c.perfect++;
      for (const [k, thr] of [["a100", 99.95], ["a97", 97], ["a95", 95]]) { c.run[k] = acc >= thr ? c.run[k] + 1 : 0; c.best[k] = Math.max(c.best[k], c.run[k]); }
      // repeating "#" achievements: every counter restarts from zero after its streak pays out, or on any miss
      for (const k of ["a100", "a100x10", "a100x25", "a100x50"]) c.cyc[k] = acc >= 99.95 ? c.cyc[k] + 1 : 0;
    }
    // Letters unlock through free practice only; tests never change them.
    if (e.type === "Practice") {
      const prevLetters = c.letters;
      try { c.letters = Math.max(c.letters, TM.letterState().unlocked.length); } catch {}
      if (c.letters >= 26) c.flags.allLetters = true; // the Full Alphabet achievement tracks this milestone
    }
    if (e.type === "Test") {
      c.tests++;
      const R = XP.testRecord;
      if (acc >= 99.95 && sec >= 25) c.perfectTests++;
      if (acc >= R.minAcc && sec >= 25 && wpm > 0) {
        c.cleanTests = (c.cleanTests || 0) + 1;
        c.bestCleanTest = Math.max(c.bestCleanTest || 0, wpm);
        // A record needs a real baseline (several clean tests), a genuinely higher speed, and pays a small capped amount.
        const beaten = c.bestTest > 0 && wpm >= c.bestTest + R.margin;
        if (beaten && c.cleanTests > R.baseline && wpm >= R.minWpm) {
          c.testRecords++;
          if (d.testRecords < R.perDay) { d.testRecords++; bonusXp(clamp(Math.round(wpm * R.perWpm), R.min, R.max), "💥", `New typing test record: ${Math.round(wpm)} WPM`, "Typing test record"); }
          else toast({ icon: "💥", title: `New typing test record: ${Math.round(wpm)} WPM`, text: "Personal best", cls: "ach" });
        }
        c.bestTest = Math.max(c.bestTest, wpm);
      }
    }
    S.daily.log.push({ k: "text", type: e.type, words, acc, wpm, sec });
    if (S.daily.log.length > 150) S.daily.log.shift();
    // Practice is for learning, not grinding. Only completed typing tests award session XP.
    if (e.type === "Test" && words >= XP.minWords && sec >= XP.minSec) {
      let xp = words * XP.word.Test * XP.skill(wpm) * accMult(acc);
      const room = Math.max(0, XP.dayFull - d.textXp);
      if (xp > room) xp = room + (xp - room) * XP.dayRate;
      xp = Math.round(xp);
      d.textXp += xp;
      gain(xp, "Typing test");
    }
    finishEvent();
  }
  function game(g) {
    if (!g || !g.game || !(g.game in S.c.scores)) return 0;
    const score = Math.max(0, Math.min(100000, Number(g.score) || 0));
    ensureDay();
    const c = S.c, name = g.game;
    const prevBest = c.scores[name] || 0, plays = c.plays[name] || 0;
    const recordBroken = prevBest > 0 && score > prevBest;
    c.games++; c.plays[name] = plays + 1;
    c.scores[name] = Math.max(c.scores[name] || 0, score);
    if (name === "invaders") { c.bestCombo = Math.max(c.bestCombo, g.combo || 0); c.bestWave = Math.max(c.bestWave, g.n || 0); }
    if (name === "memory") c.bestRound = Math.max(c.bestRound, g.n || 0);
    if (name === "guess") { c.bestGuess = Math.max(c.bestGuess, g.n || 0); c.guessWins += g.n || 0; c.fastGuess += g.fast || 0; }
    if (name === "scramble") c.bestScramble = Math.max(c.bestScramble, g.n || 0);
    S.daily.log.push({ k: "game", game: name, score, n: g.n || 0 });
    // Fun Zone is deliberately outside the leaderboard XP economy.
    let total = 0;
    if (recordBroken) {
      c.fzRecords++;
      toast({ icon: "💥", title: "New personal best", text: name, cls: "ach" });
    }
    finishEvent();
    return total;
  }
  function puzzleSolved(tries) {
    ensureDay();
    const c = S.c, t = today();
    if (S.puzzle.date === t && S.puzzle.solved) return 0; // one reward per day
    c.puzzles++;
    c.puzzleStreak = c.puzzleLast === shift(t, -1) ? c.puzzleStreak + 1 : 1; c.puzzleLast = t;
    S.puzzle = { date: t, solved: true, tries };
    S.daily.log.push({ k: "puzzle" });
    finishEvent();
    return 0;
  }
  /* Multiplayer: called once per finished race by multiplayer.js. Only races against at least one other typist count. */
  function race(r) {
    if (!r) return 0;
    ensureDay();
    const m = S.mp, place = Math.max(1, Math.min(50, Number(r.place) || 1)), players = Math.max(1, Math.min(50, Number(r.players) || 1));
    if (players < 2) return 0;                             // only races against at least one other typist count
    if (!r.finished) { m.streak = 0; save(); changed(); return 0; }
    const wpm = Math.max(0, Math.min(XP.limits.maxWpm, Number(r.wpm) || 0)), acc = Math.max(0, Math.min(100, r.acc == null ? 100 : Number(r.acc)));
    if (r.id != null && seenId("race:" + r.id)) return 0;
    const R = XP.race, real = wpm >= R.minWpm && acc >= R.minAcc;  // placement rewards need a genuine run
    m.finished++; if (real) m.fastest = Math.max(m.fastest, wpm);
    m.races.push({ t: Date.now(), place, players, wpm: Math.round(wpm), acc: Math.round(acc) });
    if (m.races.length > 200) m.races.splice(0, m.races.length - 200);
    if (real && place <= 3) m.podiums++;
    if (real && place === 1) { m.wins++; m.streak++; m.cycle++; m.bestStreak = Math.max(m.bestStreak, m.streak); } else { m.streak = 0; m.cycle = 0; }
    if (real && wpm >= 100 && acc >= 95) m.rockets++;
    S.daily.log.push({ k: "race", place, wpm: Math.round(wpm) });
    const ord = ["", "1st", "2nd", "3rd"][place] || place + "th";
    let base = real ? R.finish + wpm * R.perWpm * accMult(acc) + (place <= 3 ? R.podium : 0) + (place === 1 ? R.win : 0) : Math.min(10, wpm * 0.5);
    const d = dayBook();
    base = Math.round(Math.max(0, Math.min(R.cap, base, R.dayCap - d.raceXp)));
    d.raceXp += base;
    bonusXp(base, place === 1 && real ? "🥇" : place === 2 && real ? "🥈" : place === 3 && real ? "🥉" : "🏁", place === 1 && real ? "You won the race!" : `Finished ${ord}`, "Multiplayer " + ord);
    finishEvent(); // win-streak XP now comes from the Hat-trick and Unbeatable achievements
    return base;
  }
  function finishEvent() { evalDaily(); evalAchievements(); announce(); save(); changed(); }
  /* test.js reports the leaderboard answer after a test; the first accepted score unlocks "On the Board". */
  function leaderboard(status) {
    if (!["saved", "kept"].includes(status) || S.c.flags.onBoard) return;
    S.c.flags.onBoard = true; finishEvent();
  }
  window.addEventListener("tn:result", (ev) => onText(ev.detail));

  /* ---------- toasts ---------- */
  function toast({ icon = "✨", title = "", text = "", cls = "" }) {
    let box = $("#tnToasts");
    if (!box) { box = document.createElement("div"); box.id = "tnToasts"; box.setAttribute("aria-live", "polite"); document.body.appendChild(box); }
    const el = document.createElement("div");
    el.className = "tn-toast " + cls;
    el.innerHTML = `<span class="tn-toast-ico">${icon}</span><div><b>${esc(title)}</b><small>${esc(text)}</small></div>`;
    box.appendChild(el);
    requestAnimationFrame(() => el.classList.add("in"));
    setTimeout(() => { el.classList.remove("in"); setTimeout(() => el.remove(), 400); }, 5200);
    while (box.children.length > 3) box.firstChild.remove();
  }

  /* ---------- widgets ---------- */
  const TIER_LABEL = { A: "Warm-up", B: "Precision", C: "Fun" };
  const bar = (p, cls = "") => `<div class="tn-bar ${cls}"><i style="width:${Math.max(0, Math.min(100, p))}%"></i></div>`;
  function weekDots() {
    const t = today(), out = [];
    for (let i = 6; i >= 0; i--) {
      const d = shift(t, -i), n = S.streak.hist[d] || 0, dt = new Date(d + "T00:00:00");
      out.push(`<span class="wd ${n >= 3 ? "full" : n > 0 ? "part" : ""} ${i === 0 ? "now" : ""}" title="${d}: ${n}/3 challenges"><b>${dt.toLocaleDateString(undefined, { weekday: "short" }).slice(0, 2)}</b><i>${n >= 3 ? "✓" : n > 0 ? n : ""}</i></span>`);
    }
    return `<div class="tn-week" aria-label="Last 7 days">${out.join("")}</div>`;
  }
  function hoursLeft() { const n = new Date(), e = new Date(n.getFullYear(), n.getMonth(), n.getDate() + 1); return Math.max(1, Math.round((e - n) / 3600000)); }
  const R = {
    streak(el) {
      const st = S.streak, next = (Math.floor(st.count / 7) + 1) * 7;
      el.innerHTML = `<div class="tn-head"><div><span class="eyebrow">DAILY STREAK</span><h2>${st.count ? "Keep it burning" : "Start your streak"}</h2></div></div>
      <div class="tn-streak-num"><span class="flame">🔥</span><b>${st.count}</b><small>${st.count === 1 ? "day" : "days"} in a row</small></div>
      ${weekDots()}
      <div class="tn-streak-meta"><span>Best <b>${st.best}</b></span><span>Freezes <b>${st.freezes}</b> ❄️</span><span>Next freeze at <b>${next}</b></span></div>
      ${bar(((st.count % 7) / 7) * 100, "warm")}
      ${st.saved ? `<p class="tn-note">❄️ A streak freeze saved your streak yesterday.</p>` : ""}`;
    },
    level(el) {
      const l = level();
      el.innerHTML = `<div class="tn-level"><span class="tn-lv">Lv ${l.level}</span><div><b>${l.rank.icon} ${esc(l.title)}</b>${bar(l.pct)}<small>${fmt(l.into)} / ${fmt(l.span)} XP to next level</small></div></div>`;
    },
    accstreaks(el) {
      const r = S.c.run, b = S.c.best;
      const chip = (k, lab) => `<div class="tn-acc ${r[k] > 0 ? "hot" : ""}" title="Practice texts in a row at ${lab} or better"><span class="tn-acc-pct">${lab}</span><b>${r[k]}</b><small>best ${b[k]}</small></div>`;
      el.innerHTML = `<div class="tn-acc-row"><span class="tn-acc-title">🎯 Accuracy streaks<small>practice texts in a row</small></span>${chip("a100", "100%")}${chip("a97", "97%")}${chip("a95", "95%")}</div>`;
    },
    ach(el) {
      const m = unlockedMap(), done = ACH.filter((a) => m[a.id]), recent = done.sort((a, b) => m[b.id] - m[a.id]).slice(0, 5);
      const nextUp = ACH.filter((a) => !m[a.id]).sort((a, b) => achProgress(b) / b.goal - achProgress(a) / a.goal).slice(0, 3);
      el.innerHTML = `<div class="tn-head"><div><span class="eyebrow">MILESTONES</span><h2>Achievements</h2></div><span class="tn-count">${done.length} / ${ACH.length}</span></div>
      ${signedIn() ? "" : `<div class="tn-signin"><span>🔒</span><div><b>Sign in to unlock achievements</b><small>Your progress is already being counted. Sign in and everything you have earned unlocks.</small></div><button type="button" class="btn btn-primary" data-tn-signin>Sign in</button></div>`}
      ${signedIn() && recent.length ? `<div class="tn-badges">${recent.map((a) => `<span class="tn-badge" title="${esc(a.title)}">${a.icon}</span>`).join("")}</div>` : ""}
      <div class="tn-next"><small>${signedIn() ? "CLOSEST TO UNLOCKING" : "WHAT YOU COULD UNLOCK"}</small>${nextUp.map((a) => `<div class="tn-next-row"><span>${a.icon}</span><div><strong>${esc(a.title)}</strong>${bar((achProgress(a) / a.goal) * 100)}</div><em>${fmt(Math.floor(achProgress(a)))}/${fmt(a.goal)}</em></div>`).join("")}</div>
      <button type="button" class="btn btn-secondary tn-wide" data-tn-open="ach">View all achievements</button>`;
    },
    chart(el) {
      let h = []; try { h = TM.history().filter((x) => ["Practice", "Test", "Novel"].includes(x.type) && !x.lessonId && Number(x.wpm) > 0); } catch {}
      const days = []; const t = today();
      for (let i = 13; i >= 0; i--) {
        const d = shift(t, -i), xs = h.filter((x) => ymd(new Date(x.date)) === d);
        days.push({ d, wpm: xs.length ? xs.reduce((a, x) => a + Number(x.wpm), 0) / xs.length : null, acc: xs.length ? xs.reduce((a, x) => a + (Number(x.accuracy) || 0), 0) / xs.length : null, words: xs.reduce((a, x) => a + Math.round((Number(x.correctChars) || 0) / 5), 0) });
      }
      const pts = days.filter((x) => x.wpm != null);
      const best = h.length ? Math.round(Math.max(...h.map((x) => Number(x.wpm)))) : 0, last7 = days.slice(-7).reduce((a, x) => a + x.words, 0);
      let svg;
      if (pts.length < 2) svg = `<div class="tn-empty">Finish a couple of practice sessions on different days to see your speed curve.</div>`;
      else {
        const W = 320, H = 130, pl = 28, pr = 8, pt = 10, pb = 20, max = Math.max(20, Math.ceil(Math.max(...pts.map((p) => p.wpm)) / 10) * 10), min = 0;
        const x = (i) => pl + (i * (W - pl - pr)) / 13, y = (v) => pt + (H - pt - pb) * (1 - (v - min) / (max - min));
        const line = days.map((p, i) => (p.wpm == null ? null : [x(i), y(p.wpm)])).filter(Boolean);
        const path = line.map((p, i) => `${i ? "L" : "M"}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(" ");
        const area = `${path} L${line[line.length - 1][0].toFixed(1)} ${H - pb} L${line[0][0].toFixed(1)} ${H - pb} Z`;
        const wmax = Math.max(1, ...days.map((p) => p.words));
        svg = `<svg class="tn-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="Average WPM per day, last 14 days"><defs><linearGradient id="tnG" x1="0" x2="0" y1="0" y2="1"><stop offset="0" style="stop-color:var(--ui)" stop-opacity=".35"/><stop offset="1" style="stop-color:var(--ui)" stop-opacity="0"/></linearGradient></defs>
        ${[0, 0.5, 1].map((f) => `<line x1="${pl}" x2="${W - pr}" y1="${(pt + (H - pt - pb) * f).toFixed(1)}" y2="${(pt + (H - pt - pb) * f).toFixed(1)}" class="g"/><text x="${pl - 5}" y="${(pt + (H - pt - pb) * f + 3).toFixed(1)}" text-anchor="end">${Math.round(max * (1 - f))}</text>`).join("")}
        ${days.map((p, i) => `<rect x="${(x(i) - 5).toFixed(1)}" y="${(H - pb - (p.words / wmax) * 22).toFixed(1)}" width="10" height="${((p.words / wmax) * 22).toFixed(1)}" rx="2" class="b"><title>${p.d}: ${p.words} words</title></rect>`).join("")}
        <path d="${area}" fill="url(#tnG)"/><path d="${path}" class="l"/>${line.map((p, i) => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="3" class="d"/>`).join("")}
        <text x="${pl}" y="${H - 4}">14d ago</text><text x="${W - pr}" y="${H - 4}" text-anchor="end">today</text></svg>`;
      }
      el.innerHTML = `<div class="tn-head"><div><span class="eyebrow">STATISTICS</span><h2>Your speed, last 14 days</h2></div><a class="tn-link" href="/statistics">All stats →</a></div>${svg}
      <div class="tn-mini"><span><small>BEST</small><b>${best ? best + " WPM" : "—"}</b></span><span><small>WORDS, 7 DAYS</small><b>${fmt(last7)}</b></span><span><small>AVG ACCURACY</small><b>${h.length ? (h.reduce((a, x) => a + (Number(x.accuracy) || 0), 0) / h.length).toFixed(1) + "%" : "—"}</b></span></div><p class="tn-legend"><i class="ln"></i>average WPM <i class="br"></i>words typed</p>`;
    },
  };
  function mount(root = document) {
    const sd = document.getElementById("statDaily"); if (sd) sd.textContent = S.streak.count;
    root.querySelectorAll("[data-tn]").forEach((el) => { const f = R[el.dataset.tn]; if (f) { try { f(el); } catch (e) { console.warn("TNR widget", e); } } });
  }
  /* ---------- server XP ----------
     applyServer() takes an answer from the server (my_stats or finish_test) and makes it the displayed XP and the set of
     server-granted achievements. The browser only ever receives these numbers; it never sends them. */
  let srvBusy = false;
  function applyServer(r, quiet) {
    if (!r || !signedIn()) return;
    if (!S.srv || S.srv.uid !== auth.uid) S.srv = { uid: auth.uid, ach: {} };
    const fresh = [];
    if (Array.isArray(r.achievements)) r.achievements.forEach((a) => { if (a && a.id && !S.srv.ach[a.id]) { S.srv.ach[a.id] = Date.now(); fresh.push(a); } });
    else if (r.achievements && typeof r.achievements === "object") S.srv.ach = { ...r.achievements };
    if (typeof r.xp === "number" && r.xp >= 0) {
      if (quiet) seen = null; // a plain refresh must not announce a "level up"
      S.xp = Math.round(r.xp);
    }
    S.xpLog = S.xpLog || [];
    if (r.xp_gain > 0) S.xpLog.unshift({ t: Date.now(), n: r.xp_gain, why: r.record ? "Typing test + new record" : "Typing test" });
    fresh.forEach((a) => { const d = ACH.find((x) => x.id === a.id); if (a.xp > 0) S.xpLog.unshift({ t: Date.now(), n: a.xp, why: "Achievement: " + (d ? d.title : a.id) }); });
    if (S.xpLog.length > 14) S.xpLog.length = 14;
    if (fresh.length === 1) { const d = ACH.find((x) => x.id === fresh[0].id); toast({ icon: d ? d.icon : "🏆", title: `Achievement unlocked: ${d ? d.title : fresh[0].id}`, text: `${d ? d.desc : ""} · +${fmt(fresh[0].xp)} XP`, cls: "ach" }); }
    else if (fresh.length > 1) toast({ icon: "🏆", title: `${fresh.length} achievements unlocked`, text: `+${fmt(fresh.reduce((t, a) => t + a.xp, 0))} XP`, cls: "ach" });
    if (!quiet) announce();
    save(); changed();
  }
  async function refreshServer() {
    const LB = window.TPLeaderboard;
    if (!signedIn() || srvBusy || !LB || !LB.myStats) return;
    srvBusy = true;
    try { const r = await LB.myStats(); if (r) applyServer(r, true); } catch { /* offline: the last known numbers stay */ } finally { srvBusy = false; }
  }
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") refreshServer(); });

  let pending = 0;
  function changed() {
    cancelAnimationFrame(pending);
    pending = requestAnimationFrame(() => { mount(); if (hub.el && hub.open) hubPane(); window.dispatchEvent(new Event("tn:update")); });
  }

  /* ---------- hub dialog: Daily Achievements (tabs: Today / Achievements) ---------- */
  const hub = { el: null, open: false, tab: "today", filter: "All", opener: null, onClose: null };
  function achGrid() {
    const m = unlockedMap(), cats = ["All", ...new Set(ACH.map((a) => a.cat))];
    const list = ACH.filter((a) => hub.filter === "All" || a.cat === hub.filter);
    return `${signedIn() ? "" : `<div class="tn-signin"><span>🔒</span><div><b>Sign in to unlock achievements</b><small>Everything below stays locked until you sign in. </small></div><button type="button" class="btn btn-primary" data-tn-signin>Sign in with Google</button></div>`}
    <div class="tn-filters" role="group" aria-label="Filter achievements">${cats.map((c) => `<button type="button" class="${hub.filter === c ? "on" : ""}" data-filter="${c}">${c}</button>`).join("")}</div>
    <div class="tn-ach-grid">${list.map((a) => { const on = !!m[a.id], p = achProgress(a); return `<div class="tn-ach ${on ? "on" : "off"} tier-${a.tier.toLowerCase()}"><span class="tn-ach-tier">${a.tier}</span><span class="tn-ach-ico">${a.icon}</span><strong>${esc(a.title)}</strong><small>${esc(a.desc)}</small>${on ? `<em class="got">${a.xp ? `Unlocked · +${a.xp} XP` : "Unlocked · badge"}</em>` : `${bar((p / a.goal) * 100)}<em>${fmt(Math.floor(p))} / ${fmt(a.goal)}</em>`}</div>`; }).join("")}</div>`;
  }
  /* Game stats tab: per-game best score and plays, plus personal records. */
  function gameStatsPane() {
    const c = S.c, f = (n) => fmt(n || 0);
    const games = [["🚀", "Word Invaders", "invaders", [["Best wave", c.bestWave], ["Best combo", c.bestCombo]]], ["🧠", "Memory Sprint", "memory", [["Best round", c.bestRound]]], ["🔀", "Word Scramble", "scramble", [["Best run", (c.bestScramble || 0) + " words"]]], ["🔤", "Guess the Word", "guess", [["Words guessed", c.guessWins], ["Solved in 3 or fewer", c.fastGuess]]]];
    return `<div class="tn-gs-top"><span><small>GAMES PLAYED</small><b>${f(c.games)}</b></span><span><small>DAILY WORDS SOLVED</small><b>${f(c.puzzles)}</b></span><span><small>DAILY WORD STREAK</small><b>${f(c.puzzleStreak)}</b></span></div>
    <div class="tn-gs-grid">${games.map(([ico, name, k, extra]) => `<div class="tn-gs-card"><span class="tn-gs-ico">${ico}</span><strong>${name}</strong><div class="tn-gs-row"><small>BEST SCORE</small><b>${f(c.scores[k])}</b></div><div class="tn-gs-row"><small>TIMES PLAYED</small><b>${f(c.plays[k])}</b></div>${extra.map(([l, v]) => `<div class="tn-gs-row"><small>${l.toUpperCase()}</small><b>${typeof v === "number" ? f(v) : v}</b></div>`).join("")}</div>`).join("")}</div>`;
  }
  /* XP tab: level progress, ways to earn XP, and the latest XP you earned. */
  function xpPane() {
    const l = level(), log = S.xpLog || [];
    const ago = (t) => { const m = Math.max(1, Math.round((Date.now() - t) / 60000)); return m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago`; };
    const last = RK.RANKS.length - 1;
    const ladder = RK.RANKS.map((r, i) => `<div class="tn-rank${i === l.rankIndex ? " on" : i < l.rankIndex ? " done" : ""}" style="--rk:${r.color}"><span aria-hidden="true">${r.icon}</span><b>${esc(r.name)}</b><small>${i === 0 ? `under ${fmt(RK.RANKS[1].min)} XP` : i === last ? `${fmt(r.min)}+ XP` : `${fmt(r.min)} XP`}</small></div>`).join("");
    return `<div class="tn-level tn-xp-level"><span class="tn-lv">Lv ${l.level}</span><div><b>${l.rank.icon} ${esc(l.title)} · ${fmt(S.xp)} XP</b>${bar(l.pct)}<small>${fmt(l.into)} / ${fmt(l.span)} XP to level ${l.level + 1}</small></div></div>
    <h3 class="tn-xp-h">Ranks</h3>
    <div class="tn-ranks" role="list" aria-label="Rank ladder">${ladder}</div>
    <p class="tn-note">${l.next ? `${fmt(l.toNext)} XP to ${esc(l.next.name)}.` : "You are a Legend, the top rank."} Your XP comes from typing tests the server has checked and the achievements they unlock. Races and practice are tracked on this device only. See the <a href=\"/leaderboard\">leaderboard</a>.</p>
    <h3 class="tn-xp-h">Latest XP</h3>
    ${log.length ? `<div class="tn-xp-log">${log.map((x) => `<div><b>+${fmt(x.n)}</b><span>${esc(x.why || "XP")}</span><small>${ago(x.t)}</small></div>`).join("")}</div>` : '<p class="tn-note">Finish a typing test while signed in to collect XP.</p>'}`;
  }
  function hubPane() {
    const pane = $("#tnPane", hub.el);
    const t = $("#tnHubTitle", hub.el); if (t) t.textContent = hub.tab === "stats" ? "Game stats" : hub.tab === "xp" ? "Experience points" : "Achievements";
    hub.el.querySelectorAll("[role=tab]").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.tab === hub.tab)));
    pane.innerHTML = hub.tab === "stats" ? gameStatsPane() : hub.tab === "xp" ? xpPane() : achGrid();
  }
  function ensureHub() {
    if (hub.el) return;
    const el = document.createElement("div");
    el.className = "tn-modal"; el.id = "tnHub"; el.setAttribute("role", "dialog"); el.setAttribute("aria-modal", "true"); el.setAttribute("aria-labelledby", "tnHubTitle"); el.hidden = true;
    el.innerHTML = `<div class="tn-backdrop" data-close></div><section class="tn-dialog"><header><div><span class="eyebrow">FROKEY REWARDS</span><h2 id="tnHubTitle">Achievements</h2></div><button type="button" class="tn-x" data-close aria-label="Close">✕</button></header>
    <div class="tn-tabs" role="tablist" aria-label="Rewards"><button type="button" role="tab" data-tab="ach">🏆 Achievements</button><button type="button" role="tab" data-tab="stats">📊 Game stats</button><button type="button" role="tab" data-tab="xp">⭐ XP</button></div>
    <div class="tn-pane" id="tnPane"></div><footer><span class="tn-foot-note"></span><button type="button" class="btn btn-primary" data-close>Let's type</button></footer></section>`;
    document.body.appendChild(el); hub.el = el;
    el.addEventListener("click", (e) => {
      if (e.target.closest("[data-close]")) return closeHub();
      const t = e.target.closest("[role=tab]"); if (t) { hub.tab = t.dataset.tab; return hubPane(); }
      const f = e.target.closest("[data-filter]"); if (f) { hub.filter = f.dataset.filter; return hubPane(); }
    });
    document.addEventListener("keydown", (e) => {
      if (!hub.open) return;
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); closeHub(); }
      if (e.key === "Tab") { const f = [...el.querySelectorAll("button,a[href]")].filter((x) => x.offsetParent); if (!f.length) return; const a = f[0], z = f[f.length - 1]; if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } }
    }, true);
  }
  function openHub(tab = "today", opts = {}) {
    ensureDay(); ensureHub();
    hub.tab = tab; hub.open = true; hub.opener = document.activeElement; hub.onClose = opts.onClose || null;
    hub.el.hidden = false; document.documentElement.classList.add("tn-lock");
    hubPane(); requestAnimationFrame(() => { hub.el.classList.add("in"); const b = $(".tn-x", hub.el); b && b.focus(); });
  }
  function closeHub() {
    if (!hub.open) return;
    hub.open = false; hub.el.classList.remove("in"); document.documentElement.classList.remove("tn-lock");
    setTimeout(() => { hub.el.hidden = true; }, 200);
    const cb = hub.onClose; hub.onClose = null;
    if (cb) cb(); else if (hub.opener && hub.opener.focus) try { hub.opener.focus(); } catch {}
  }
  /* The practice page opens the hub once per day, the first time it is visited. */
  function maybeOpenDaily() {
    return false;
  }
  function _unusedPopup() {
    ensureDay();
    if (S.popup === today()) return false;
    S.popup = today(); save();
    setTimeout(() => openHub("today", { onClose: () => { const c = document.getElementById("typingCapture"); if (c) c.focus(); } }), 450);
    return true;
  }

  /* ---------- wiring ---------- */
  document.addEventListener("click", (e) => {
    if (e.target.closest("[data-tn-signin]")) { e.preventDefault(); signIn(); return; }
    const o = e.target.closest("[data-tn-open]");
    if (o) { e.preventDefault(); openHub(o.dataset.tnOpen === "stats" ? "stats" : "ach"); }
  });
  function boot() {
    ensureDay(); evalDaily(); save(); announce(); mount(); migrationToast();
    if (document.body.dataset.tnDaily != null) maybeOpenDaily();
    initAuth();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot); else boot();
  window.addEventListener("storage", (e) => { if (e.key === KEY) { S = load(); seen = null; migrateOnce(); announce(); evalAchievements(); mount(); } });

  return {
    state: () => S, level, XP, retroXp, applyServer, refreshServer, addXp: (n, w) => { addXp(n, w); save(); changed(); }, game, race, puzzleSolved, leaderboard, toast, signedIn, signIn, openHub, closeHub, mount, maybeOpenDaily,
    achievements: ACH, tasks, today, shift, dayNum, rng, save, changed, ensureDay, esc,
  };
})();
window.TNR = TNR;
