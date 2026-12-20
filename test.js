/* Frokey solo typing test: pick 30s / 60s / 2 min, type, then see full statistics.
   Multiplayer lives on its own page (/multiplayer); reloading this page always opens the solo test. */
document.addEventListener("DOMContentLoaded", () => {
  const $ = (id) => document.getElementById(id),
    input = $("testInput"),
    display = $("testText"),
    result = $("testResult"),
    panel = $("testPanel"),
    stage = $("testStage"),
    live = $("testLive");
  TNType.init(display);
  const esc = (v) =>
    String(v == null ? "" : v).replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    );
  const safeName = () => {
    try {
      return (localStorage.getItem("typepilotDisplayName") || "")
        .trim()
        .slice(0, 24);
    } catch (_) {
      return "";
    }
  };
  const getScores = () => {
    try {
      return JSON.parse(
        localStorage.getItem("typepilotSoloHighScores") || "[]",
      );
    } catch (_) {
      return [];
    }
  };
  let target = "",
    duration = 60,
    started = null,
    deadline = null,
    timer = null,
    active = false,
    finished = false,
    errors = 0;
  let recording = [],
    keyEvents = [],
    lastValue = "",
    lastKeyAt = null,
    samples = [],
    lastSample = 0;
  /* Test type: "time" (30s / 60s / 2 min / 5 min) or "words" (finish 10 / 15 / 20 / 30 / 50 words). Both choices are remembered. */
  const TIMES = [30, 60, 120, 300], WORDS = [10, 15, 20, 30, 50];
  let mode = "time", wordsN = 20;
  const readJson = (k) => { try { const raw = localStorage.getItem(k); return raw == null ? null : JSON.parse(raw); } catch (_) { return null; } };
  const writeJson = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} };
  try {
    const d = Number(localStorage.getItem("typepilotTestSeconds"));
    if (TIMES.includes(d)) duration = d;
    if (readJson("frokeyTestMode_v1") === "words") mode = "words";
    const w = Number(readJson("frokeyTestWords_v1"));
    if (WORDS.includes(w)) wordsN = w;
  } catch (_) {}
  const isWords = () => mode === "words";
  /* Jump cursor (a typing test setting): space jumps to the next word. Letters you skipped stay red (FILL stands in for them in the
     typed text; it is never counted as a key), and a letter typed after the last letter of a word is counted as a wrong key and
     dropped, so one slip cannot push every later letter out of place. */
  const FILL = "\u2400";
  const jumpOn = () => !!TM.settings().jumpCursor;
  function jumpAdjust(value) {
    const prev = lastValue;
    if (value === prev) return value;
    const wordStart = (v) => v.lastIndexOf(" ") + 1;
    if (value.length < prev.length) { // backspace: only inside the word being typed
      return value.length >= wordStart(prev) && prev.startsWith(value) ? value : prev;
    }
    if (!value.startsWith(prev)) return value; // an unusual edit (selection, autocorrect): leave it as it is
    let cur = prev;
    for (const ch of Array.from(value.slice(prev.length))) {
      const pos = cur.length;
      if (pos >= target.length) break;
      if (ch === " ") {
        if (target[pos] === " ") cur += ch;
        else if (pos === 0 || cur[pos - 1] === " ") continue; // a space at the start of a word does nothing
        else {
          let end = target.indexOf(" ", pos);
          if (end < 0) end = target.length;
          cur += FILL.repeat(end - pos) + (end < target.length ? " " : "");
        }
      } else if (target[pos] === " ") { // the word is already complete: this letter is a wrong key and is dropped
        keyEvents.push({ expected: " ", actual: ch, correct: false, ms: 0 });
      } else cur += ch;
    }
    return cur;
  }

  /* ---------- text: real book passages ----------
     The solo test uses the Capital letters and Punctuation marks settings (practice text does not) and ignores the other practice Settings.
     Every new test uses different passages: recently used ones are skipped (see TP_nextPassages in passages.js). */
  let sources = [];
  function makeTest() {
    const all = window.TP_PASSAGES || [],
      need = isWords() ? wordsN * 9 : duration * 10; // enough text for about 120 WPM (words mode: a little more than N words)
    // Only passages that read cleanly with little punctuation (see TP_testEligible in passages.js).
    const so = TM.settings(), opts = { capitals: !!so.capitals, punctuation: !!so.punctuation };
    const allowed = window.TP_testPassages ? window.TP_testPassages(opts) : all.map((_, i) => i);
    let text = "",
      ids = [];
    if (!all.length) {
      target = "The quick brown fox jumps over the lazy dog, and then rests.";
      sources = [];
      return;
    }
    while ((text.length < need || (isWords() && text.split(/\s+/).length < wordsN)) && ids.length < allowed.length) {
      const [i] = window.TP_nextPassages
        ? window.TP_nextPassages("solo", 1, allowed)
        : [allowed[Math.floor(Math.random() * allowed.length)]];
      if (ids.includes(i)) { if (ids.length >= allowed.length) break; continue; }
      ids.push(i);
      text += (text ? " " : "") + (window.TP_simplify ? window.TP_simplify(all[i].text, opts) : all[i].text);
    }
    // Words mode: the text ends exactly after the chosen number of words (the test finishes with the last character).
    target = isWords() ? text.split(/\s+/).filter(Boolean).slice(0, wordsN).join(" ") : text;
    sources = ids.map((i) => all[i]);
    const book = $("testBook");
    if (book)
      book.textContent =
        "From " + Array.from(new Set(sources.map((s) => s.book))).join(", ");
  }

  /* ---------- run ---------- */
  function paintDuration() {
    const flag = (b, on) => { b.classList.toggle("active", on); b.setAttribute("aria-checked", on); };
    document.querySelectorAll("#ttTimeOpts .tt-opt").forEach((b) => flag(b, Number(b.dataset.sec) === duration));
    document.querySelectorAll("#ttWordOpts .tt-opt").forEach((b) => flag(b, Number(b.dataset.words) === wordsN));
    document.querySelectorAll("#ttMode .tt-opt").forEach((b) => flag(b, b.dataset.mode === mode));
    // the toggle swaps the time choices for the word-count choices
    const t = $("ttTimeOpts"), w = $("ttWordOpts");
    if (t) t.classList.toggle("hidden", isWords());
    if (w) w.classList.toggle("hidden", !isWords());
    const lab = $("testTimeLabel"); if (lab) lab.textContent = isWords() ? "Words" : "Time left";
  }
  const liveClock = () => (isWords() ? `0<span>/${wordsN}</span>` : `${duration}<span>s</span>`);
  /* ---------- ghost caret (pace caret) ----------
     The ghost cursor only appears after "Repeat same text". It moves at one constant speed: the WPM of your best
     clean run (90%+ accuracy) on that exact text. New passages and plain restarts never show it. */
  const TEXT_BEST_KEY = "frokeyTextBests_v1", TEXT_BEST_CAP = 80;
  function textId(t) {
    let h = 5381;
    for (let i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) | 0;
    return (h >>> 0).toString(36) + "." + t.length;
  }
  function readTextBests() {
    try { const o = JSON.parse(localStorage.getItem(TEXT_BEST_KEY) || "{}"); return o && typeof o === "object" ? o : {}; } catch (_) { return {}; }
  }
  function textBestWpm(t) {
    const e = t ? readTextBests()[textId(t)] : null;
    return e ? Number(e.w) || 0 : 0;
  }
  function recordTextBest(t, wpm, accuracy, seconds) {
    if (!t || !(wpm > 0) || accuracy < 90 || seconds < 5) return;
    try {
      const all = readTextBests(), id = textId(t);
      if (all[id] && Number(all[id].w) >= wpm) { all[id].t = Date.now(); } else all[id] = { w: wpm, t: Date.now() };
      const ids = Object.keys(all);
      if (ids.length > TEXT_BEST_CAP) ids.sort((x, y) => (all[x].t || 0) - (all[y].t || 0)).slice(0, ids.length - TEXT_BEST_CAP).forEach((k) => delete all[k]);
      localStorage.setItem(TEXT_BEST_KEY, JSON.stringify(all));
    } catch (_) {}
  }
  let lastRunCps = 0, ghostCps = 0, ghostRaf = 0;
  function ghostTick() {
    cancelAnimationFrame(ghostRaf);
    if (!ghostCps || !active || !started) return;
    const t = (Date.now() - started) / 1000;
    TNType.ghost(display, Math.min(target.length, Math.floor(ghostCps * t)));
    ghostRaf = requestAnimationFrame(ghostTick);
  }
  function reset(newText, withGhost) {
    try { if (window.TPLeaderboard) TPLeaderboard.cancelTest(); } catch (_) {}
    cancelAnimationFrame(ghostRaf);
    ghostCps = withGhost && !newText ? textBestWpm(target) / 12 : 0; // chars per second at your best WPM on this exact text
    clearInterval(timer);
    active = false;
    finished = false;
    started = null;
    deadline = null;
    input.value = "";
    input.disabled = false;
    recording = [];
    keyEvents = [];
    lastValue = "";
    lastKeyAt = null;
    errors = 0;
    samples = [];
    lastSample = 0;
    $("testTime").innerHTML = liveClock();
    $("testWpm").textContent = "0";
    $("testAccuracy").textContent = "100%";
    $("testErrors").textContent = "0";
    $("testStatus").textContent =
      "Start typing to begin. The timer starts with your first key.";
    result.classList.add("hidden");
    panel.classList.remove("hidden");
    if (newText || !target) makeTest();
    active = true;
    live.classList.remove("on");
    TNType.render(display, target, "", true);
    TNType.caretState(display, "idle");
    TNType.ghost(display, ghostCps ? 0 : null);
    if (ghostCps) $("testStatus").textContent = `Ghost cursor on: it moves at ${Math.round(ghostCps * 12)} WPM, your best on this text.`;
    paintDuration();
    input.focus({ preventScroll: true });
  }
  function recordChange(value) {
    const prev = lastValue;
    let prefix = 0;
    while (
      prefix < prev.length &&
      prefix < value.length &&
      prev[prefix] === value[prefix]
    )
      prefix++;
    let oldEnd = prev.length,
      newEnd = value.length;
    while (
      oldEnd > prefix &&
      newEnd > prefix &&
      prev[oldEnd - 1] === value[newEnd - 1]
    ) {
      oldEnd--;
      newEnd--;
    }
    const removed = oldEnd - prefix,
      inserted = value.slice(prefix, newEnd),
      t = started ? Math.max(0, Date.now() - started) : 0;
    if (removed) recording.push([t, "d", prefix, removed]);
    if (inserted) {
      recording.push([t, "i", prefix, inserted]);
      const now = Date.now(),
        ms = lastKeyAt ? now - lastKeyAt : 0;
      lastKeyAt = now;
      for (let i = 0; i < inserted.length; i++) {
        const expected = target[prefix + i] || "",
          actual = inserted[i];
        if (expected && actual !== FILL)
          keyEvents.push({
            expected,
            actual,
            correct: actual === expected,
            ms: i === 0 ? ms : 0,
          });
      }
    }
    lastValue = value;
  }
  const netCorrect = (v) => {
    let n = 0;
    for (let i = 0; i < v.length; i++) if (v[i] === target[i]) n++;
    return n;
  };
  function smoothnessScore() {
    const times = keyEvents
      .filter((e) => e.correct && Number(e.ms) > 0 && Number(e.ms) <= 2000)
      .map((e) => Number(e.ms));
    if (times.length < 3) return null;
    const mean = times.reduce((a, b) => a + b, 0) / times.length;
    if (!mean) return null;
    const variance =
      times.reduce((a, b) => a + (b - mean) ** 2, 0) / times.length;
    return Math.round(
      Math.max(0, Math.min(100, 100 / (1 + Math.sqrt(variance) / mean))),
    );
  }
  function update() {
    if (!active || !started) return;
    const now = Date.now(),
      left = isWords() ? Infinity : Math.max(0, (deadline - now) / 1000);
    errors = keyEvents.reduce((n, k) => n + (!k.correct ? 1 : 0), 0);
    const total = keyEvents.length,
      correct = total - errors,
      elapsed = Math.max(2, (now - started) / 1000), // live figure settles over the first 2 seconds
      wpm = Math.round(netCorrect(input.value) / 5 / (elapsed / 60));
    if (isWords()) {
      const typedWords = Math.min(wordsN, input.value.trim() ? input.value.trim().split(/\s+/).length : 0);
      $("testTime").innerHTML = `${typedWords}<span>/${wordsN}</span>`;
    } else $("testTime").innerHTML = `${Math.ceil(left)}<span>s</span>`;
    $("testWpm").textContent = wpm;
    $("testAccuracy").textContent =
      (total ? Math.max(0, (correct / total) * 100) : 100).toFixed(1) + "%";
    $("testErrors").textContent = errors;
    const sec = Math.floor(elapsed);
    if (sec > lastSample) {
      lastSample = sec;
      samples.push(wpm);
    }
    if (left <= 0) finish();
  }
  input.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      e.preventDefault();
      reset(false); // back to the first character of the same passage
      return;
    }
    if (e.key === "Enter") e.preventDefault();
  });
  ["paste", "drop", "cut"].forEach((ev) =>
    input.addEventListener(ev, (e) => e.preventDefault()),
  );
  input.addEventListener("input", () => {
    if (!active) return;
    if (!started) {
      started = Date.now();
      deadline = isWords() ? null : started + duration * 1000;
      timer = setInterval(update, 200);
      try { if (window.TPLeaderboard) TPLeaderboard.beginTest({ mode: isWords() ? "words" : "time", target: isWords() ? wordsN : duration }); } catch (_) {}
      $("testStatus").textContent = ghostCps ? "Racing your ghost cursor…" : "Test in progress… stay relaxed.";
      ghostTick();
    }
    if (jumpOn()) { const adj = jumpAdjust(input.value); if (adj !== input.value) input.value = adj; }
    recordChange(input.value);
    TNType.render(display, target, input.value, true);
    TNType.caretState(display, "active");
    live.classList.add("on");
    update();
    if (input.value.length >= target.length) finish();
  });
  stage.addEventListener("click", (e) => { if (!e.target.closest("button")) input.focus({ preventScroll: true }); });
  input.addEventListener("focus", () => stage.classList.remove("blurred"));
  input.addEventListener("blur", () => { if (active && !finished) stage.classList.add("blurred"); });

  const REJECT = {
    "too-short": "Runs under 5 words or 5 seconds do not count for XP or the leaderboard.",
    cooldown: "That came too soon after your last counted test. Try again in a few seconds.",
    "too-fast": "That run finished faster than the clock allows, so it was not counted.",
    expired: "This test took too long to submit, so it was not counted.",
    implausible: "That speed was not accepted. Results above 260 WPM are not counted.",
    "daily-limit": "You have reached today's limit of counted tests. Practice is unlimited.",
  };
  /* What the server checks: keys typed in each second of the test. Built from the recording, so it is exactly what happened. */
  function perSecond(rec, tgt, elapsed) {
    const n = Math.max(1, Math.ceil(elapsed)), out = new Array(n).fill(0);
    for (const e of rec) {
      if (e[1] !== "i") continue;
      let c = 0;
      for (let i = 0; i < e[3].length; i++) if (tgt[e[2] + i] && e[3][i] !== FILL) c++;
      out[Math.min(n - 1, Math.floor((Number(e[0]) || 0) / 1000))] += c;
    }
    return out;
  }
  async function submitScore(report) {
    let msg = "";
    try {
      const r = await TPLeaderboard.submit(report);
      try { if (window.TNR && TNR.applyServer && ["saved", "kept", "ineligible"].includes(r.status)) TNR.applyServer(r); } catch (_) {}
      try { if (window.TNR && TNR.leaderboard) TNR.leaderboard(r.status); } catch (_) {}
      const xp = r.xp_gain > 0 ? ` +${r.xp_gain.toLocaleString()} XP.` : "";
      msg =
        r.status === "saved"
          ? "New personal best — your score is on the all-time board!" + xp
          : r.status === "kept"
            ? `Your all-time best stays at ${r.best} WPM.` + xp
            : r.status === "ineligible"
              ? `Runs of ${TPLeaderboard.MIN_SECONDS}s+ with ${TPLeaderboard.MIN_ACCURACY}%+ accuracy qualify for the leaderboard.` + xp
              : r.status === "signed-out" || r.status === "no-profile"
                ? "Sign in with Google above to put your score on the leaderboard and earn XP."
                : r.status === "rejected"
                  ? REJECT[r.reason] || "This run could not be verified, so it was not counted. It is still saved to your statistics."
                  : "This run could not be checked by the server (for example, the connection was down when you started), so it was not counted. It is still saved to your statistics.";
    } catch (_) {
      msg = "Could not reach the leaderboard — your result is still saved to your statistics.";
    }
    const n = $("lbSubmitNote");
    if (n) n.textContent = msg;
  }

  /* ---------- the result graph ----------
     Everything is rebuilt from the keystroke recording, second by second: the solid line is the net speed so far (what the final
     WPM is made of), the faint line is the raw speed of each second, and every wrong key is a red dot placed on the line at the
     moment it was typed (hover or focus a dot to see what was typed). */
  function buildSeries(rec, tgt, elapsed) {
    const end = Math.max(1, elapsed), steps = Math.max(2, Math.ceil(end));
    const times = [];
    for (let i = 1; i <= steps; i++) times.push(Math.min(i, end));
    let v = "", k = 0, keys = 0, prevKeys = 0, prevT = 0;
    const net = [{ t: 0, v: 0 }], raw = [{ t: 0, v: 0 }], errs = [];
    for (const t of times) {
      while (k < rec.length && (Number(rec[k][0]) || 0) <= t * 1000 + (t >= end ? 1e9 : 0)) {
        const e = rec[k++];
        if (e[1] === "i") {
          for (let i = 0; i < e[3].length; i++) {
            const want = tgt[e[2] + i];
            if (!want || e[3][i] === FILL) continue;
            keys++;
            if (e[3][i] !== want) errs.push({ t: (Number(e[0]) || 0) / 1000, want, got: e[3][i] });
          }
          v = v.slice(0, e[2]) + e[3] + v.slice(e[2]);
        } else v = v.slice(0, e[2]) + v.slice(e[2] + (Number(e[3]) || 1));
      }
      net.push({ t, v: netCorrect(v) / 5 / (t / 60) });
      raw.push({ t, v: ((keys - prevKeys) / 5) * (60 / Math.max(0.2, t - prevT)) });
      prevKeys = keys; prevT = t;
    }
    // the first second is too short for a meaningful average: start the net line at second 2 (like the live figure)
    return { net: net.filter((p, i) => i === 0 || p.t >= Math.min(2, end)), raw, errs, end };
  }
  function chart(sr) {
    if (!sr || sr.end < 2 || sr.net.length < 3) return '<p class="muted">Not enough time to draw a speed graph.</p>';
    const W = 760, H = 250, L = 38, R = 12, T = 14, B = 28;
    const top = Math.max(20, ...sr.net.map((p) => p.v), ...sr.raw.map((p) => Math.min(p.v, 400))) * 1.12;
    const max = Math.ceil(top / 10) * 10;
    const x = (t) => L + (t / sr.end) * (W - L - R), y = (v) => T + (1 - Math.min(v, max) / max) * (H - T - B);
    const line = (a) => a.map((p, i) => `${i ? "L" : "M"}${x(p.t).toFixed(1)} ${y(p.v).toFixed(1)}`).join(" ");
    const at = (t) => { // net speed at time t, interpolated: errors sit on the line
      const a = sr.net;
      for (let i = 1; i < a.length; i++) if (t <= a[i].t) { const f = (t - a[i - 1].t) / Math.max(1e-6, a[i].t - a[i - 1].t); return a[i - 1].v + (a[i].v - a[i - 1].v) * Math.max(0, Math.min(1, f)); }
      return a[a.length - 1].v;
    };
    const yt = [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(max * f));
    const step = sr.end <= 20 ? 2 : sr.end <= 45 ? 5 : sr.end <= 90 ? 10 : sr.end <= 180 ? 20 : 30;
    const xt = []; for (let t = 0; t <= sr.end + 0.01; t += step) xt.push(t);
    const errs = sr.errs.slice(0, 200);
    const grid = yt.map((g) => `<line x1="${L}" y1="${y(g)}" x2="${W - R}" y2="${y(g)}" class="g"/><text x="${L - 6}" y="${y(g) + 3}" text-anchor="end">${g}</text>`).join("");
    const xs = xt.map((t) => `<text x="${x(t)}" y="${H - 8}" text-anchor="middle">${t}s</text>`).join("");
    const pts = errs.map((e) => `<circle class="tt-err" cx="${x(e.t).toFixed(1)}" cy="${y(at(e.t)).toFixed(1)}" r="4" tabindex="0"><title>${e.t.toFixed(1)}s · typed “${esc(e.got)}” instead of “${esc(e.want)}”</title></circle>`).join("");
    const last = sr.net[sr.net.length - 1];
    return `<svg viewBox="0 0 ${W} ${H}" class="tt-chart" role="img" aria-label="Speed over time with ${sr.errs.length} typing errors marked in red">${grid}${xs}
      <path d="${line(sr.raw)}" class="tt-raw" fill="none"/><path d="${line(sr.net)}" class="tt-net" fill="none"/>${pts}
      <circle cx="${x(last.t).toFixed(1)}" cy="${y(last.v).toFixed(1)}" r="3.5" class="tt-end"/></svg>
      <div class="tt-legend"><span><i class="l net"></i>Speed so far</span><span><i class="l raw"></i>Each second</span><span><i class="d"></i>Wrong key${sr.errs.length ? ` (${sr.errs.length}${sr.errs.length > 200 ? ", first 200 shown" : ""})` : ""}</span></div>`;
  }

  /* ---------- the preview under the graph: the whole run, replayed from the recording (no button needed to open it) ---------- */
  function mountPreview(root, tgt, rec, total) {
    const box = root.querySelector("#ttReplayText"), scrub = root.querySelector("#ttReplayScrub"), play = root.querySelector("#ttReplayPlay"),
      clock = root.querySelector("#ttReplayClock"), speed = root.querySelector("#ttReplaySpeed");
    if (!box || !scrub) return;
    const frames = [{ t: 0, value: "" }];
    let v = "";
    for (const e of rec) {
      v = e[1] === "i" ? v.slice(0, e[2]) + e[3] + v.slice(e[2]) : v.slice(0, e[2]) + v.slice(e[2] + (Number(e[3]) || 1));
      frames.push({ t: Number(e[0]) || 0, value: v });
    }
    let idx = frames.length - 1, timer = 0, playing = false;
    scrub.max = String(frames.length - 1);
    const show = (i) => {
      idx = Math.max(0, Math.min(frames.length - 1, i));
      const f = frames[idx];
      TM.renderText(box, tgt, f.value, true);
      const cur = box.querySelector(".current");
      if (cur) {
        const b = box.getBoundingClientRect(), r = cur.getBoundingClientRect();
        if (r.bottom > b.bottom - 10 || r.top < b.top + 10) box.scrollTop += r.top - b.top - b.height / 2;
      }
      scrub.value = String(idx);
      clock.textContent = `${(f.t / 1000).toFixed(1)}s / ${total.toFixed(1)}s`;
    };
    const stop = () => { playing = false; clearTimeout(timer); play.textContent = "▶ Play"; };
    const tick = () => {
      if (!playing) return;
      if (idx >= frames.length - 1) return stop();
      show(idx + 1);
      if (idx >= frames.length - 1) return stop();
      const sp = Number(speed.value) || 1;
      timer = setTimeout(tick, Math.max(15, Math.min(400, (frames[idx + 1].t - frames[idx].t) / sp)));
    };
    play.addEventListener("click", () => {
      if (playing) return stop();
      if (idx >= frames.length - 1) show(0);
      playing = true; play.textContent = "Ⅱ Pause"; tick();
    });
    scrub.addEventListener("input", () => { stop(); show(Number(scrub.value) || 0); });
    show(frames.length - 1); // starts on the finished text; press play to watch it back
  }
  function finish() {
    if (!active || finished) return;
    active = false;
    finished = true;
    clearInterval(timer);
    cancelAnimationFrame(ghostRaf);
    input.disabled = true;
    TNType.caretState(display, "idle");
    stage.classList.remove("blurred");
    const elapsed = Math.max(
        1,
        Math.min(isWords() ? Infinity : duration, (Date.now() - (started || Date.now())) / 1000),
      ),
      val = input.value;
    errors = keyEvents.reduce((n, k) => n + (!k.correct ? 1 : 0), 0);
    const total = keyEvents.length,
      correct = total - errors,
      accuracy = total ? Math.max(0, (correct / total) * 100) : 100,
      wpm = Math.round(netCorrect(val) / 5 / (elapsed / 60)),
      smooth = smoothnessScore();
    const raw = Math.round(total / 5 / (elapsed / 60));
    // A completed test sets the ghost speed for "Repeat same text" (raw speed = all keys typed per second).
    lastRunCps = total >= 10 && elapsed >= 3 ? total / elapsed : 0;
    recordTextBest(target, wpm, accuracy, elapsed);
    TM.saveResult({
      type: "Test",
      title: isWords() ? `${wordsN} words test` : `${duration >= 120 ? duration / 60 + " min" : duration + "s"} test`,
      testMode: mode,
      wpm,
      accuracy: Number(accuracy.toFixed(1)),
      errors,
      duration: Math.round(elapsed),
      correctChars: correct,
      totalChars: total,
      smoothness: smooth,
      detail: "typing-test",
      targetText: target,
      typedText: val,
      recording,
      keyEvents,
    });
    const scores = getScores();
    scores.push({
      name: safeName() || "You",
      wpm,
      accuracy: Number(accuracy.toFixed(1)),
      errors,
      duration: Math.round(elapsed),
      date: new Date().toLocaleDateString(),
    });
    scores.sort((a, b) => b.wpm - a.wpm || b.accuracy - a.accuracy);
    try {
      localStorage.setItem(
        "typepilotSoloHighScores",
        JSON.stringify(scores.slice(0, 30)),
      );
    } catch (_) {}
    submitScore({ netChars: netCorrect(val), keys: total, errors, duration: elapsed, perSec: perSecond(recording, target, elapsed) });
    const series = buildSeries(recording, target, elapsed);
    const missed = {};
    keyEvents.forEach((k) => {
      if (!k.correct) missed[k.expected] = (missed[k.expected] || 0) + 1;
    });
    const worst = Object.entries(missed)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6);
    panel.classList.add("hidden");
    result.classList.remove("hidden");
    result.innerHTML = `<div class="eyebrow">TEST COMPLETE · ${isWords() ? wordsN + " WORDS" : duration >= 120 ? duration / 60 + " MINUTES" : duration + " SECONDS"}</div><h2>${wpm >= 60 ? "Fast and focused. Excellent!" : wpm >= 40 ? "Great pace. Keep pushing." : "Every test is a baseline to build on."}</h2>
      <div class="result-grid"><div><small>WPM</small><strong>${wpm}</strong></div><div><small>ACCURACY</small><strong>${accuracy.toFixed(1)}%</strong></div><div><small>RAW SPEED</small><strong>${raw}</strong></div><div><small>ERRORS</small><strong>${errors}</strong></div><div><small>TIME</small><strong>${TM.duration(elapsed)}</strong></div><div><small>CHARACTERS</small><strong>${correct}/${total}</strong></div><div><small>SMOOTHNESS</small><strong>${smooth === null ? "—" : smooth + "/100"}</strong></div></div>
      <div class="tt-graph"><h3>Speed over time <span class="muted">· red dots are wrong keys</span></h3>${chart(series)}</div>
      <div class="tt-replay"><h3>Replay of this test</h3><div id="ttReplayText" class="typing-text replay-text" role="group" aria-label="Replay of your typing"></div>
        <div class="tt-replay-bar"><button type="button" class="btn btn-secondary" id="ttReplayPlay">▶ Play</button><input type="range" id="ttReplayScrub" min="0" max="0" value="0" step="1" aria-label="Replay position" /><span id="ttReplayClock" class="muted"></span><label>Speed <select id="ttReplaySpeed"><option value="1">1×</option><option value="2" selected>2×</option><option value="4">4×</option></select></label></div></div>
      <div class="tt-keyrow"><b>Keys to practise</b>${worst.length ? `<div class="tt-keys tt-keys-sm">${worst.map(([k, n]) => `<span><b>${esc(k === " " ? "space" : k)}</b>×${n}</span>`).join("")}</div>` : '<span class="muted">No mistakes. Clean run!</span>'}<span class="muted tt-note">Typos stay in the analysis even when fixed with Backspace.</span></div>
      <div class="score-board"><h3>Leaderboard</h3><p class="muted" id="lbSubmitNote">Checking whether this run makes the leaderboard…</p><a class="btn btn-secondary" href="/leaderboard">🏆 Open leaderboard</a></div>
      <div class="result-actions"><button class="btn btn-primary" id="againTest" type="button">↻ New test <span class="kbd" style="margin-left:6px">Enter</span></button><button class="btn btn-secondary" id="sameTest" type="button">Repeat same text</button><a class="btn btn-secondary" href="/multiplayer">Multiplayer race →</a><a class="btn btn-secondary" href="/statistics">View statistics →</a></div>`;
    mountPreview(result, target, recording, Math.max(0.1, elapsed));
    $("againTest").addEventListener("click", () => reset(true));
    $("sameTest").addEventListener("click", () => reset(false, true)); // the only way to get the ghost cursor
    result.scrollIntoView({ block: "start", behavior: "smooth" });
  }
  document.addEventListener("keydown", (e) => {
    if (finished && e.key === "Enter") {
      e.preventDefault();
      reset(true);
    }
  });
  document.querySelectorAll("#ttTimeOpts .tt-opt").forEach((b) =>
    b.addEventListener("click", () => {
      duration = Number(b.dataset.sec);
      try {
        localStorage.setItem("typepilotTestSeconds", duration);
      } catch (_) {}
      reset(true);
    }),
  );
  document.querySelectorAll("#ttWordOpts .tt-opt").forEach((b) =>
    b.addEventListener("click", () => {
      wordsN = Number(b.dataset.words);
      writeJson("frokeyTestWords_v1", wordsN);
      reset(true);
    }),
  );
  document.querySelectorAll("#ttMode .tt-opt").forEach((b) =>
    b.addEventListener("click", () => {
      if (b.dataset.mode === mode) return;
      mode = b.dataset.mode === "words" ? "words" : "time";
      writeJson("frokeyTestMode_v1", mode);
      reset(true);
    }),
  );
  $("restartTest").addEventListener("click", () => reset(false));
  $("nextTest").addEventListener("click", () => reset(true)); // a different passage
  reset(true);
});
