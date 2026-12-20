/* Frokey practice engine: guided lesson engine.
   Core rules:
     - Target / confidence      confidence = (time per key at the goal speed) / (the key's time to type)
     - LessonKey / LessonKeys   included / focused / forced keys
     - GuidedLesson.update()    the letter-unlocking rules (six starting letters, alphabet size, recover keys)
     - GuidedLesson.generate()  real words first (about 85% contain the focused letter), phonetic words as the fallback, unique words
     - LearningRate             polynomial fit of the recent speeds, certainty, lessons left to the goal
   Three helper parts (key statistics, phonetic model, math) are
   built here: an exponential filter over each key's per-lesson time to type, an n-gram letter model
   trained on Frokey's own word list, and a least-squares polynomial fit. Frokey's interface, themes and settings screens are unchanged. */
(function () {
  "use strict";

  /* ---------- constants ---------- */
  // Frokey's letter order: the order in which letters are introduced (chosen so every step can still make everyday words).
  const ORDER = "enitrlsauodychgmpkbfvwjqxz";
  const MIN_SIZE = 6; // the alphabet always starts with at least six letters
  const ALPHA = 0.1; // smoothing of a key's time to type across lessons
  const MAX_SAMPLES = 120; // per-key samples kept on this device
  const speedToTime = (cpm) => 60000 / cpm; // characters per minute -> milliseconds per character
  const timeToSpeed = (ms) => 60000 / ms;
  const cfg = () => {
    const s = TM.settings();
    return {
      targetCpm: Math.max(75, Math.min(750, (Number(s.targetWpm) || 35) * 5)), // the target is stored in characters per minute
      alphabetSize: Math.max(0, Math.min(1, (Number(s.alphabetSize) || 0) > 1 ? Number(s.alphabetSize) / 100 : Number(s.alphabetSize) || 0)), // the settings slider is 0-100
      adaptive: true, // the focused letter is the core of practice and cannot be switched off
      recoverKeys: s.recoverKeys != null ? !!s.recoverKeys : s.unlockMode === "strict",
      naturalWords: true, // real words first; made-up words only as the last resort
      unlock: true, // letters always unlock one by one
      capitals: 0, // Capitals / Punctuation are Typing test settings now; practice text stays plain lowercase words
      punctuators: 0,
      advanced: s.proficiency === "advanced",
    };
  };

  /* ---------- key samples: one sample per practice lesson and key ---------- */
  // A key's record on this device: kb = { s: [[timeStamp, hits, misses, timeToType, filteredTimeToType], ...], best, n }
  function emptyKb() { return { s: [], best: null, n: 0 }; }
  // Older Frokey data only has the last sessions per key ({a,c,t,n}); turn them into samples so nobody starts from zero.
  function seedFromRecent(v) {
    const kb = emptyKb();
    const rec = Array.isArray(v && v.recent) ? v.recent : [];
    const now = Date.now();
    rec.forEach((q, i) => {
      const hits = Number(q.c) || 0, att = Number(q.a) || 0, n = Number(q.n) || 0, t = Number(q.t) || 0;
      if (hits > 0 && n > 0 && t > 0) pushSample(kb, now - (rec.length - i) * 60000, hits, Math.max(0, att - hits), t / n);
    });
    return kb;
  }
  function pushSample(kb, ts, hits, misses, ttt) {
    const last = kb.s.length ? kb.s[kb.s.length - 1][4] : null;
    const f = last == null ? ttt : ALPHA * ttt + (1 - ALPHA) * last;
    kb.s.push([ts, hits, misses, ttt, f]);
    if (kb.s.length > MAX_SAMPLES) kb.s.splice(0, kb.s.length - MAX_SAMPLES);
    kb.n = (kb.n || 0) + 1;
    kb.best = kb.best == null ? f : Math.min(kb.best, f);
    return kb;
  }
  function kbOf(v) {
    if (v && v.kb && Array.isArray(v.kb.s)) return v.kb;
    return v && Array.isArray(v.recent) && v.recent.length ? seedFromRecent(v) : emptyKb();
  }
  /* Called once per finished practice session for every letter typed in it (q = {a: keystrokes, c: correct, t: ms, n: timed hits}). */
  function recordSample(entry, letter, q, ts) {
    if (!ORDER.includes(letter) || !(q.c > 0) || !(q.n > 0) || !(q.t > 0)) return;
    const kb = entry.kb && Array.isArray(entry.kb.s) ? entry.kb : (entry.kb = kbOf(entry));
    pushSample(kb, ts || Date.now(), q.c, Math.max(0, q.a - q.c), q.t / q.n);
  }

  /* ---------- Target ---------- */
  function Target(c) { this.targetSpeed = c.targetCpm; }
  Target.prototype.confidence = function (timeToType) {
    if (timeToType == null) return null;
    if (!Number.isFinite(timeToType) || timeToType === 0) return null;
    return speedToTime(this.targetSpeed) / timeToType;
  };

  /* ---------- LessonKey / LessonKeys ---------- */
  function LessonKey(o) { Object.assign(this, { isIncluded: false, isFocused: false, isForced: false }, o); }
  LessonKey.from = function (stats, target) {
    const timeToType = stats.timeToType, bestTimeToType = stats.bestTimeToType;
    return new LessonKey({
      letter: stats.letter, samples: stats.samples, timeToType, bestTimeToType,
      confidence: target.confidence(timeToType), bestConfidence: target.confidence(bestTimeToType),
    });
  };
  const withFlags = (k, f) => new LessonKey(Object.assign({}, k, f));
  LessonKey.prototype.asIncluded = function () { return withFlags(this, { isIncluded: true }); };
  LessonKey.prototype.asExcluded = function () { return withFlags(this, { isIncluded: false, isFocused: false, isForced: false }); };
  LessonKey.prototype.asForced = function () { return withFlags(this, { isIncluded: true, isForced: true }); };
  LessonKey.prototype.asFocused = function () { return withFlags(this, { isIncluded: true, isFocused: true }); };

  function LessonKeys(keys) {
    this.letters = keys.map((k) => k.letter);
    this.map = new Map(keys.map((k) => [k.letter, k]));
  }
  LessonKeys.prototype.all = function () { return [...this.map.values()]; };
  LessonKeys.prototype.findIncludedKeys = function () { return this.all().filter((k) => k.isIncluded); };
  LessonKeys.prototype.findExcludedKeys = function () { return this.all().filter((k) => !k.isIncluded); };
  LessonKeys.prototype.findFocusedKey = function () { return this.all().find((k) => k.isFocused) || null; };
  LessonKeys.prototype.include = function (l) { this.map.set(l, this.map.get(l).asIncluded()); };
  LessonKeys.prototype.exclude = function (l) { this.map.set(l, this.map.get(l).asExcluded()); };
  LessonKeys.prototype.force = function (l) { this.map.set(l, this.map.get(l).asForced()); };
  LessonKeys.prototype.focus = function (l) { this.map.set(l, this.map.get(l).asFocused()); };
  LessonKeys.prototype.find = function (l) { return this.map.get(l) || null; };

  /* ---------- key statistics for one letter ---------- */
  function statsOf(letter, ks) {
    const v = (ks || TM.keyStats())[letter];
    const kb = kbOf(v);
    const s = kb.s;
    return {
      letter,
      samples: s.map((x, i) => ({ index: (kb.n || s.length) - s.length + i, timeStamp: x[0], hitCount: x[1], missCount: x[2], timeToType: x[3], filteredTimeToType: x[4] })),
      timeToType: s.length ? s[s.length - 1][4] : null,
      bestTimeToType: kb.best != null ? kb.best : s.length ? Math.min(...s.map((x) => x[4])) : null,
    };
  }

  /* ---------- GuidedLesson.update() ---------- */
  function updateKeys(c, ks, letterOrder) {
    const letters = letterOrder || ORDER.split("");
    const target = new Target(c);
    const lessonKeys = new LessonKeys(letters.map((l) => LessonKey.from(statsOf(l, ks), target)));
    if (!c.unlock) { letters.forEach((l) => lessonKeys.include(l)); return lessonKeys; }
    const minSize = MIN_SIZE;
    const maxSize = minSize + Math.round((letters.length - minSize) * c.alphabetSize);
    for (const key of lessonKeys.all()) {
      const includedKeys = lessonKeys.findIncludedKeys();
      if (includedKeys.length < minSize) { lessonKeys.include(key.letter); continue; } // the minimal alphabet size
      if (includedKeys.length < maxSize) { lessonKeys.force(key.letter); continue; } // the alphabet size chosen in settings
      if ((key.bestConfidence ?? 0) >= 1) { lessonKeys.include(key.letter); continue; } // every confident key stays included
      if (c.recoverKeys) {
        // a new key only when all the previous keys are above the target speed right now
        if (includedKeys.every((k) => (k.confidence ?? 0) >= 1)) { lessonKeys.include(key.letter); continue; }
      } else if (includedKeys.every((k) => (k.bestConfidence ?? 0) >= 1)) {
        // ...or were once above the target speed
        lessonKeys.include(key.letter); continue;
      }
    }
    // the least confident included key becomes the focus of the lesson
    const confidenceOf = (k) => (c.recoverKeys ? (k.confidence ?? 0) : (k.bestConfidence ?? 0));
    const weakest = lessonKeys.findIncludedKeys().filter((k) => confidenceOf(k) < 1).sort((a, b) => confidenceOf(a) - confidenceOf(b));
    if (weakest.length) lessonKeys.focus(weakest[0].letter);
    return lessonKeys;
  }

  /* ---------- state in the shape the Frokey screens already use ---------- */
  function keyInfo(k) {
    const c = cfg(), ks = TM.keyStats(), v = ks[k] || {};
    const isLetter = ORDER.includes(k);
    const attempts = Number(v.attempts) || 0, correct = Number(v.correct) || 0;
    const base = {
      key: k, attempts, errors: Number(v.errors) || 0, sessions: Math.max(Number(v.sessions) || 0, Array.isArray(v.recent) ? v.recent.length : 0),
      clicks: Number(v.clicks) || 0, badClicks: Number(v.badClicks) || 0, trackedClicks: Number(v.trackedClicks) || 0,
      accuracy: attempts ? (correct / attempts) * 100 : 0, allAcc: attempts ? (correct / attempts) * 100 : 0, lifeAcc: attempts ? (correct / attempts) * 100 : 0,
      tW: c.targetCpm / 5, tA: 0, passed: false,
    };
    if (!isLetter) { // digits and punctuation are measured by the old per-key average; lessons only cover letters
      const sp = TM.keySpeed(v) || 0;
      return Object.assign(base, { speed: sp, allSpeed: sp, lifeSpeed: sp, recentSpeed: sp, recentAcc: base.accuracy, ready: false, relearn: false, mastery: attempts ? Math.max(0, Math.min(1, sp / base.tW)) : 0, recentMastery: 0, confidence: null, bestConfidence: null, bestSpeed: 0 });
    }
    const target = new Target(c), st = statsOf(k, ks);
    const confidence = target.confidence(st.timeToType), best = target.confidence(st.bestTimeToType);
    const gate = c.recoverKeys ? confidence : best;
    const speed = st.timeToType ? timeToSpeed(st.timeToType) / 5 : 0; // words per minute
    const bestSpeed = st.bestTimeToType ? timeToSpeed(st.bestTimeToType) / 5 : 0;
    return Object.assign(base, {
      speed, allSpeed: speed, lifeSpeed: speed, recentSpeed: speed, recentAcc: base.accuracy, bestSpeed,
      confidence, bestConfidence: best,
      ready: (gate ?? 0) >= 1,
      mastery: Math.max(0, Math.min(1, gate ?? 0)), recentMastery: Math.max(0, Math.min(1, confidence ?? 0)),
      relearn: c.recoverKeys && (best ?? 0) >= 1 && (confidence ?? 0) < 1,
      samples: st.samples.length,
    });
  }

  function state() {
    const c = cfg(), ks = TM.keyStats();
    const lk = updateKeys(c, ks);
    const incl = lk.findIncludedKeys().map((k) => k.letter);
    const unlockedSet = new Set(incl);
    const unlocked = ORDER.split("").filter((l) => unlockedSet.has(l)).join("");
    const next = c.unlock ? (ORDER.split("").find((l) => !unlockedSet.has(l)) || null) : null;
    const focusKey = lk.findFocusedKey();
    const keys = ORDER.split("").map((k) => Object.assign(keyInfo(k), { unlocked: unlockedSet.has(k), next: k === next, forced: !!(lk.find(k) && lk.find(k).isForced) }));
    const relearn = keys.filter((k) => k.unlocked && k.relearn).map((k) => k.key);
    const ready = keys.filter((k) => k.unlocked && k.ready).length;
    return {
      enabled: c.unlock, order: ORDER, unlocked, next, focus: c.unlock ? (focusKey ? focusKey.letter : null) : null, relearn,
      progress: incl.length ? (ready / incl.length) * 100 : 0, ready, total: incl.length, keys, lessonKeys: lk,
    };
  }

  /* ---------- LearningRate ---------- */
  function polyFit(xs, ys, degree) {
    const n = degree + 1, A = Array.from({ length: n }, () => new Array(n + 1).fill(0));
    for (let i = 0; i < xs.length; i++) {
      const pw = [1];
      for (let p = 1; p <= 2 * degree; p++) pw[p] = pw[p - 1] * xs[i];
      for (let r = 0; r < n; r++) { for (let q = 0; q < n; q++) A[r][q] += pw[r + q]; A[r][n] += pw[r] * ys[i]; }
    }
    for (let col = 0; col < n; col++) { // Gaussian elimination with partial pivoting
      let piv = col;
      for (let r = col + 1; r < n; r++) if (Math.abs(A[r][col]) > Math.abs(A[piv][col])) piv = r;
      [A[col], A[piv]] = [A[piv], A[col]];
      const d = A[col][col] || 1e-12;
      for (let r = 0; r < n; r++) if (r !== col) { const f = A[r][col] / d; for (let q = col; q <= n; q++) A[r][q] -= f * A[col][q]; }
    }
    const coef = A.map((row, i) => row[n] / (row[i] || 1e-12)); // coef[i] multiplies x^i
    const evalAt = (x) => coef.reduce((s, c, i) => s + c * Math.pow(x, i), 0);
    const derAt = (x) => coef.reduce((s, c, i) => (i ? s + i * c * Math.pow(x, i - 1) : s), 0);
    return { eval: evalAt, derivative: derAt };
  }
  const r2 = (xs, ys, f) => {
    const mean = ys.reduce((a, b) => a + b, 0) / ys.length;
    let res = 0, tot = 0;
    for (let i = 0; i < xs.length; i++) { res += (ys[i] - f.eval(xs[i])) ** 2; tot += (ys[i] - mean) ** 2; }
    return tot === 0 ? 1 : 1 - res / tot;
  };
  function findSession(samples) {
    const length = samples.length;
    for (let i = length - 1; i > 0; i--) {
      const a = samples[i - 1], b = samples[i];
      if (b.timeStamp - a.timeStamp > 3600000) return samples.slice(i); // a break of an hour or more
      if (b.filteredTimeToType > a.filteredTimeToType && length - i + 1 >= 5) return samples.slice(i);
    }
    return samples.slice(0);
  }
  const hasData = (a) => a.length >= 5;
  function learningRate(samples, targetCpm) {
    const recent = samples.slice(-30);
    if (!hasData(recent)) return null;
    let use = recent;
    const session = findSession(recent);
    if (hasData(session)) use = session;
    const length = use.length, vIndex = [], vSpeed = [];
    for (const s of use) { vIndex.push(s.index + 1); vSpeed.push(timeToSpeed(s.filteredTimeToType)); }
    const degree = length > 20 ? 3 : length > 10 ? 2 : 1;
    const model = polyFit(vIndex, vSpeed, degree);
    const out = { certainty: NaN, learningRate: NaN, remainingLessons: NaN, model, vIndex, vSpeed };
    const certainty = r2(vIndex, vSpeed, model);
    if (certainty >= 0.5) {
      const last = use[length - 1].index + 1;
      out.certainty = certainty;
      out.learningRate = model.derivative(last);
      for (let i = 1; i <= 50; i++) if (model.eval(last + i) >= targetCpm) { out.remainingLessons = i; break; }
    }
    return out;
  }

  // For a key's card: how fast its speed is changing per lesson, and roughly how many lessons are left to the goal.
  function keyLearning(k) {
    const c = cfg(), lr = learningRate(statsOf(k).samples, c.targetCpm);
    return lr && Number.isFinite(lr.certainty) ? { certainty: lr.certainty, rate: lr.learningRate / 5, remaining: lr.remainingLessons } : null;
  }

  /* ---------- phonetic model: an n-gram letter model trained on the word list ---------- */
  let dict = null, model = null;
  const readWords = (name) => String(window[name] || "").split(/\s+/).filter((w) => /^[a-z]{3,18}$/.test(w));
  let extra = [];
  function build() {
    if (dict) return;
    dict = readWords("PRACTICE_WORDS"); // everyday words, most familiar first
    extra = readWords("PRACTICE_WORDS_EXTRA"); // less common but real words, used only while very few common words fit
    const trainOn = dict.concat(extra);
    const N = 3; // the letter context
    const grams = new Map();
    const add = (ctx, ch, w) => { let m = grams.get(ctx); if (!m) grams.set(ctx, (m = new Map())); m.set(ch, (m.get(ch) || 0) + w); };
    trainOn.forEach((word, rank) => {
      const w = 1 / Math.sqrt(1 + rank / 40); // frequent words count more
      const s = "^" + word + "$"; // ^ marks the start of a word, $ its end
      for (let i = 1; i < s.length; i++) for (let n = 0; n <= N; n++) if (n === 0 || i - n >= 0) add(n ? s.slice(i - n, i) : "", s[i], w);
    });
    // Letter chunks that really occur in English words (boundary-marked 4-grams). A made-up word is only used when every chunk of it is
    // one of these, so the practice words look like words people know instead of random letter strings.
    const quad = new Set(), quint = new Set();
    trainOn.forEach((word) => { const s = "^" + word + "$"; for (let i = 0; i + 4 <= s.length; i++) quad.add(s.slice(i, i + 4)); for (let i = 0; i + 5 <= s.length; i++) quint.add(s.slice(i, i + 5)); });
    model = { grams, N, quad, quint };
  }
  const familiar = (w, m) => {
    if (w.length < 4 || !/[aeiouy]/.test(w) || /(.)\1\1/.test(w)) return false;
    const s = "^" + w + "$", n = w.length >= 6 ? 5 : 4, set = n === 5 ? m.quint : m.quad;
    for (let i = 0; i + n <= s.length; i++) if (!set.has(s.slice(i, i + n))) return false;
    return true;
  };
  // PhoneticModel.nextWord(filter, random): only included letters, and the focused letter if there is one.
  function phoneticWord(allowed, focus, rng, minLen, maxLen) {
    build();
    if (!model) return null;
    const { grams, N } = model;
    let fallback = null;
    for (let attempt = 0; attempt < 250; attempt++) {
      let w = "^";
      for (let step = 0; step < maxLen + 1; step++) {
        const len = w.length - 1;
        let cand = null;
        for (let n = Math.min(N, w.length); n >= 0 && !cand; n--) {
          const m = grams.get(n ? w.slice(-n) : "");
          if (!m) continue;
          const list = [];
          let sum = 0;
          for (const [ch, wt] of m) {
            let ww = wt;
            if (ch === "$") { if (len < minLen) continue; ww = wt * (len >= maxLen ? 50 : 1); }
            else if (!allowed.has(ch)) continue;
            else if (focus && ch === focus && !w.includes(focus)) ww *= 4; // lean towards the focused letter
            list.push([ch, ww]); sum += ww;
          }
          if (list.length) cand = { list, sum };
        }
        if (!cand) break;
        let r = rng() * cand.sum, pick = cand.list[cand.list.length - 1][0];
        for (const [ch, ww] of cand.list) { r -= ww; if (r <= 0) { pick = ch; break; } }
        if (pick === "$") break;
        w += pick;
      }
      w = w.slice(1);
      if (w.length >= minLen && w.length <= maxLen) {
        const ok = familiar(w, model);
        if (ok && (!focus || w.includes(focus))) return w;
        if (ok) fallback = fallback || w;
        else if (attempt >= 200) fallback = fallback || w; // last resort only: nothing familiar was found
      }
    }
    return fallback;
  }

  /* ---------- word generators ---------- */
  const recent = [], recentSet = new Set();
  const remember = (w) => { if (recentSet.has(w)) return; recentSet.add(w); recent.push(w); while (recent.length > 400) recentSet.delete(recent.shift()); };
  const pickFrom = (list, rng, avoid) => {
    for (let i = 0; i < 8; i++) { const w = list[Math.floor(rng() * list.length)]; if (!avoid || !avoid.has(w)) return w; }
    return list[Math.floor(rng() * list.length)];
  };
  function uniqueWords(next) {
    let last = "";
    return () => {
      let n = 0, word = null;
      while (n < 3) {
        word = next();
        if (word == null || word === "") return null;
        if (word !== last) { last = word; return word; }
        n++;
      }
      return word;
    };
  }
  const PUNCT = [[44, 30], [46, 25], [63, 6], [33, 4], [45, 5], [59, 3], [58, 3], [34, 4], [39, 4]]; // comma, period, ? ! hyphen ; : " '
  function mangledWords(next, withCapitals, withPunctuators, rng) {
    return () => {
      let word = next();
      if (word == null || word === "") return null;
      if (withCapitals > 0 && withCapitals >= rng()) word = word.charAt(0).toUpperCase() + word.slice(1);
      if (withPunctuators > 0 && withPunctuators >= rng()) {
        const total = PUNCT.reduce((a, p) => a + p[1], 0);
        let r = rng() * total, cp = 44;
        for (const [c, f] of PUNCT) { r -= f; if (r <= 0) { cp = c; break; } }
        switch (cp) {
          case 33: word += "!"; break;
          case 34: word = '"' + word + '"'; break;
          case 39: word = "'" + word + "'"; break;
          case 44: word += ","; break;
          case 45: { const w2 = next(); word = w2 ? word + "-" + w2 : word; break; }
          case 46: word += "."; break;
          case 58: word += ":"; break;
          case 59: word += ";"; break;
          case 63: word += "?"; break;
        }
      }
      return word;
    };
  }

  /* GuidedLesson.generate(): count words for the current keys. */
  function generate(count, opts) {
    build();
    const c = Object.assign(cfg(), opts || {});
    const rng = Math.random;
    const lk = state().lessonKeys;
    const included = lk.findIncludedKeys(), focusKey = lk.findFocusedKey();
    const allowed = new Set(included.map((k) => k.letter));
    const focus = c.adaptive && focusKey ? focusKey.letter : null;
    const minLen = c.advanced ? 6 : 3, maxLen = c.advanced ? 12 : 9;
    const pseudo = () => phoneticWord(allowed, focus, rng, minLen, maxLen) || phoneticWord(allowed, null, rng, 4, 10) || phoneticWord(allowed, null, rng, 3, 10) || [...allowed][0] || "e";
    /* Real, familiar words first. Short and medium words come up often; long words (still very familiar ones) come up only now and then.
       Normal proficiency never goes above 9 letters. A made-up word is the very last resort, used only while almost no real word fits. */
    const LEN_NORMAL = { 3: 0.9, 4: 1, 5: 1, 6: 0.9, 7: 0.55, 8: 0.25, 9: 0.12 };
    const LEN_ADVANCED = { 3: 0.2, 4: 0.5, 5: 0.8, 6: 1, 7: 1, 8: 0.8, 9: 0.6, 10: 0.35, 11: 0.2, 12: 0.12 };
    /* Word selection. Every included letter is available, but the focused (weakest) letter decides what is shown:
       - FOCUS_SHARE of the words contain the focused letter (words with it twice or more are preferred), the rest are ordinary
         words from the included letters, so the text still reads naturally and the other letters are refreshed too.
       - The focused pool is built from the whole word list (not only the most familiar 1800), so it never runs dry.
       - When fewer than a dozen real words contain the focused letter (the first lessons), made-up but familiar-looking words
         that contain it fill the gap, so the letter keeps showing up often. */
    const FOCUS_SHARE = 0.85;
    const fits = (w) => { for (const ch of w) if (!allowed.has(ch)) return false; return true; };
    const lenW = c.advanced ? LEN_ADVANCED : LEN_NORMAL;
    const usable = (list, cap) => { const out = []; for (let i = 0; i < list.length && out.length < cap; i++) { const w = list[i]; if (w.length <= maxLen && lenW[w.length] && fits(w)) out.push(w); } return out; };
    const occurs = (w, ch) => { let n = 0; for (const x of w) if (x === ch) n++; return n; };
    const weighted = (list) => {
      const ws = list.map((w, rank) => lenW[w.length] / Math.sqrt(1 + rank / 250) * (focus ? Math.pow(1.8, occurs(w, focus) - 1) : 1));
      return { list, ws, total: ws.reduce((x, y) => x + y, 0) };
    };
    let general = usable(dict, 1800);
    if (general.length < 60) general = general.concat(usable(extra, 400)); // few common words fit (the first lessons): add real, less common ones
    const dictFocus = focus ? usable(dict, 6000).filter((w) => w.includes(focus)) : [];
    const focusAll = focus && dictFocus.length < 40 ? dictFocus.concat(usable(extra, 1500).filter((w) => w.includes(focus))) : dictFocus;
    const gPool = weighted(general), fPool = weighted(focusAll);
    const draw = (pool) => {
      for (let i = 0; i < 12; i++) {
        let r = rng() * pool.total, idx = pool.list.length - 1;
        for (let j = 0; j < pool.list.length; j++) { r -= pool.ws[j]; if (r <= 0) { idx = j; break; } }
        if (!recentSet.has(pool.list[idx])) return pool.list[idx];
      }
      return pool.list[Math.floor(rng() * pool.list.length)];
    };
    const focusedPseudo = () => { for (let i = 0; i < 6; i++) { const w = phoneticWord(allowed, focus, rng, minLen, maxLen); if (w && w.includes(focus)) return w; } return null; };
    const pickWord = () => {
      if (focus && rng() < FOCUS_SHARE) {
        if (fPool.list.length >= 12) return draw(fPool);
        if (fPool.list.length && rng() < 0.55) return draw(fPool);
        const w = focusedPseudo();
        if (w) return w;
        if (fPool.list.length) return draw(fPool);
      }
      return gPool.list.length >= 6 ? draw(gPool) : null;
    };
    const gen = () => pickWord() || pseudo();
    const next = mangledWords(uniqueWords(gen), c.capitals, c.punctuators, rng);
    const out = [];
    const n = Math.max(1, Number(count) || 20);
    while (out.length < n) { const w = next() || "?"; out.push(w); remember(w.toLowerCase().replace(/[^a-z]/g, "")); }
    return out.join(" ");
  }

  window.PracticeEngine = { ORDER, MIN_SIZE, state, keyInfo, statsOf, updateKeys, recordSample, generate, learningRate, keyLearning, phoneticWord, speedToTime, timeToSpeed, Target, LessonKey, LessonKeys, polyFit, r2, findSession, cfg };
})();
