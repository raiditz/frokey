document.addEventListener("DOMContentLoaded", () => {
  const $ = (id) => document.getElementById(id);
  const ids = [
      "capitals",
      "punctuation",
      "wordCount",
      "proficiency",
      "soundFeedback",
      "keySound",
      "dailyGoal",
      "recoverKeys",
      "alphabetSize",
      "liveStats",
      "testSeconds",
      "targetWpm",
      "stopAtError",
      "jumpCursor",
      "fontSize",
      "caretStyle",
      "smoothCaret",
    ],
    NUMERIC = ["wordCount", "dailyGoal", "targetWpm", "testSeconds"],
    s = TM.settings();
  if (!["normal", "advanced"].includes(s.proficiency)) s.proficiency = "normal";
  const segs = Array.from(document.querySelectorAll(".seg"));
  const paintSegs = () => segs.forEach((g) => {
    const v = String($(g.dataset.for).value);
    g.querySelectorAll("button").forEach((b) => { const on = b.dataset.v === v; b.classList.toggle("on", on); b.setAttribute("aria-checked", on ? "true" : "false"); b.tabIndex = on ? 0 : -1; });
  });
  segs.forEach((g) => g.addEventListener("click", (e) => {
    const b = e.target.closest("button[data-v]");
    if (!b) return;
    const inp = $(g.dataset.for);
    if (inp.value === b.dataset.v) return;
    inp.value = b.dataset.v;
    inp.dispatchEvent(new Event("input", { bubbles: true }));
  }));
  function labels() {
    $("wordCountValue").textContent = $("wordCount").value + " words";
    $("targetWpmValue").textContent = $("targetWpm").value + " WPM";
    const r = $("alphabetSize");
    $("alphabetSizeValue").textContent = 6 + Math.round(20 * (Number(r.value) / 100)) + " letters";
    paintSegs();
  }
  function fill() {
    try { const d = Number(localStorage.getItem("typepilotTestSeconds")); if ([30, 60, 120, 300].includes(d)) s.testSeconds = d; } catch (_) {}
    ids.forEach((id) => {
      const el = $(id);
      if (!el) return;
      if (el.type === "checkbox") el.checked = !!s[id];
      else el.value = s[id] ?? TM.DEFAULTS[id];
    });
    labels();
    renderUnlockPreview();
    TM.applyOpacity();
    TM.applyDisplayPrefs();
  }
  function save() {
    const val = {};
    ids.forEach((id) => {
      const el = $(id);
      val[id] = el.type === "checkbox" ? el.checked : el.type === "range" || NUMERIC.includes(id) ? Number(el.value) : el.value;
    });
    // keep the other saved settings (and drop the ones that no longer exist) instead of overwriting them
    const old = TM.settings();
    ["adaptivePractice", "letterUnlock", "naturalWords", "unlockMode", "visibility"].forEach((k) => delete old[k]);
    TM.save("typeSettings", Object.assign({}, old, val));
    try { localStorage.setItem("typepilotTestSeconds", String(val.testSeconds)); } catch (_) {}
    Object.assign(s, val);
    $("settingsSaved").textContent = "✓ Settings saved automatically";
    labels();
    renderUnlockPreview();
    TM.applyOpacity();
    TM.applyDisplayPrefs();
  }
  function renderUnlockPreview() {
    const el = $("unlockSettingsPreview");
    if (!el) return;
    const state = TM.letterState();
    const all = state.order || "enitrlsauodychgmpkbfvwjqxz";
    const have = new Set(state.unlocked.split(""));
    const chips = all.split("").map((k) => `<i class="${have.has(k) ? "on" : state.next === k ? "next" : ""}">${k.toUpperCase()}</i>`).join("");
    const next = state.next ? state.next.toUpperCase() : "";
    el.innerHTML = `<div class="unlock-preview-label">YOUR LETTERS · ${have.size} of ${all.length} unlocked</div><div class="unlock-chips">${chips}</div><p>${next ? `Next letter: <strong>${next}</strong>` : "All letters unlocked"}</p>`;
  }
  ids.forEach((id) => {
    const el = $(id);
    el.addEventListener("input", save);
    if (el.tagName === "SELECT") el.addEventListener("change", save);
  });
  $("resetSettings").addEventListener("click", () => {
    TM.save("typeSettings", TM.DEFAULTS);
    Object.assign(s, TM.DEFAULTS);
    if (window.TNType) TNType.setTheme("typenets", "practice");
    fill();
    save();
  });
  // the section list on the left highlights the section being read
  const navLinks = Array.from(document.querySelectorAll(".set-nav a"));
  if ("IntersectionObserver" in window && navLinks.length) {
    const byId = new Map(navLinks.map((a) => [a.getAttribute("href").slice(1), a]));
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { navLinks.forEach((a) => a.classList.remove("on")); const a = byId.get(e.target.id); if (a) a.classList.add("on"); } }), { rootMargin: "-20% 0px -65% 0px" });
    byId.forEach((_, id) => { const sec = document.getElementById(id); if (sec) io.observe(sec); });
  }
  fill();
  const signedIn = () => !!(window.TPLeaderboard && TPLeaderboard.state && TPLeaderboard.state().signedIn);
  const PROGRESS_KEYS = ["typingHistory", "keyStatsV1", "lessonProgressV2", "lessonProgressV3", "uiStats", "unlockStateV1", "unlockedCountV1", "customProgressV1", "customLessonsV1", "typenets_rewards_v2", "typepilotSoloHighScores", "typepilotMultiHighScores", "typenetsGhostRawCps_v1", "frokeyTextBests_v1"];
  const BACKUP_KEYS = PROGRESS_KEYS.filter((k) => k !== "frokeyTextBests_v1");
  // What a backup may contain: the right kind of value for each key, and a bounded history.
  const KIND = { typingHistory: "array", customLessonsV1: "array", typepilotSoloHighScores: "array", typepilotMultiHighScores: "array", unlockedCountV1: "number" };
  const kindOk = (k, v) => (KIND[k] ? (KIND[k] === "array" ? Array.isArray(v) : typeof v === KIND[k]) : v !== null && typeof v === "object" && !Array.isArray(v));
  $("clearData").addEventListener("click", async () => {
    const ok = await TNDialog.confirm({
      title: "Erase all progress?",
      message: signedIn() ? "This clears this device and your Frokey account." : "This clears everything stored in this browser.",
      points: ["All sessions, typing tests and race history", "Key statistics and unlocked letters", "XP, level, streaks and achievements", "Your settings are kept", "This cannot be undone"],
      confirmLabel: "Erase everything", danger: true, typeToConfirm: "erase",
    });
    if (!ok) return;
    let serverOk = true;
    if (signedIn()) {
      // XP, results, achievements and the leaderboard entry live on the server: erase them there too (this was never called before).
      try { await TPLeaderboard.rpc("reset_my_stats"); } catch (_) { serverOk = false; }
    }
    PROGRESS_KEYS.forEach((k) => localStorage.removeItem(k));
    let cloudOk = true;
    try { if (window.FrokeyCloudSync) cloudOk = (await FrokeyCloudSync.reset(PROGRESS_KEYS)) !== false; } catch (_) { cloudOk = false; }
    renderUnlockPreview();
    $("settingsSaved").textContent = signedIn() && !(serverOk && cloudOk) ? "Erased on this device, but your account could not be reached. Try again when you are online." : "✓ All progress and statistics erased";
    // in-memory copies (rewards, statistics) would otherwise write the erased data straight back
    if (!signedIn() || (serverOk && cloudOk)) setTimeout(() => location.reload(), 700);
  });
  const exportBtn = $("exportData"), importInp = $("importData");
  if (exportBtn) exportBtn.addEventListener("click", () => {
    const out = { app: "Frokey", version: 1, exported: new Date().toISOString(), data: {} };
    ["typeSettings", ...BACKUP_KEYS].forEach((k) => { const v = localStorage.getItem(k); if (v != null) { try { out.data[k] = JSON.parse(v); } catch (_) {} } });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(out)], { type: "application/json" }));
    a.download = "frokey-data-" + new Date().toISOString().slice(0, 10) + ".json";
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
  if (importInp) importInp.addEventListener("change", async () => {
    const f = importInp.files && importInp.files[0]; importInp.value = "";
    if (!f || f.size > 5e6) { $("settingsSaved").textContent = "That file could not be read"; return; }
    try {
      const j = JSON.parse(await f.text());
      if (!j || !["Frokey", "TypeNets"].includes(j.app) || typeof j.data !== "object") throw new Error("bad");
      const cur = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch (_) { return null; } };
      const staged = {};
      for (const k of BACKUP_KEYS) {
        if (j.data[k] === undefined) continue;
        let b = j.data[k];
        if (!kindOk(k, b)) continue; // skip anything of the wrong shape instead of storing it
        if (k === "typingHistory") b = b.filter((x) => x && typeof x === "object").slice(-2000);
        const a = cur(k);
        let v = b;
        if (k === "typingHistory" && Array.isArray(a) && Array.isArray(b)) { const seen = new Set(a.map((x) => x && x.id)); v = a.concat(b.filter((x) => x && !seen.has(x.id))).sort((x, y) => (x.id || 0) - (y.id || 0)); }
        else if (a != null && k !== "typenets_rewards_v2" && typeof a === "object" && !Array.isArray(a)) v = Object.assign({}, b, a);
        else if (k === "typenets_rewards_v2" && a && b) v = (Number(a.xp) || 0) >= (Number(b.xp) || 0) ? a : b;
        else if (a != null && typeof a === "number") v = Math.max(a, Number(b) || 0);
        staged[k] = JSON.stringify(v);
      }
      // write everything or nothing: a full storage must not leave a half-restored backup
      const before = {};
      try {
        for (const k of Object.keys(staged)) { before[k] = localStorage.getItem(k); localStorage.setItem(k, staged[k]); }
      } catch (e) {
        for (const k of Object.keys(before)) { try { before[k] == null ? localStorage.removeItem(k) : localStorage.setItem(k, before[k]); } catch (_) {} }
        $("settingsSaved").textContent = "Not enough browser storage to restore this backup";
        return;
      }
      $("settingsSaved").textContent = "✓ Data restored";
      renderUnlockPreview();
    } catch (_) { $("settingsSaved").textContent = "That file is not a Frokey backup"; }
  });
});
