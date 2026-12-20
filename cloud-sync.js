/* Frokey cloud progress sync.
   When someone is signed in, their progress (practice history, key statistics, lessons, test bests, Fun Zone records /
   achievements / streaks, settings) is stored in the Supabase table public.user_progress, tied to their account.

   Account rules (so progress is never mixed up or lost):
   - Signed out: progress lives in this browser only. Nothing is sent anywhere.
   - Signing in as a NEW account (the account has no saved progress yet): everything stored in this browser moves to the account.
   - Signing in to an EXISTING account (it already has saved progress): the account's progress is loaded into this browser and
     replaces what was stored here. Browser progress is never merged into, and never overwrites, an existing account.
   - While signed in, this browser and the account stay in step (changes from other devices are merged in, never lowering a score).
   - Signing out clears the progress from this browser (preferences such as theme and settings stay); it remains in the account.
   Every step is wrapped in try/catch: if the network or database is unavailable the site keeps working with local data.
   Public API: FrokeyCloudSync.queue()  (called by TM.save), .syncNow(), .finalSync(), .clearLocalProgress(), .reset(), .status() */
(function () {
  "use strict";
  const KEYS = [
    "typeSettings", "typingHistory", "keyStatsV1", "unlockStateV1", "lessonProgressV2", "lessonProgressV3",
    "customProgressV1", "customLessonsV1", "uiStats", "typenets_rewards_v2",
    "typepilotSoloHighScores", "typepilotMultiHighScores", "typepilotTestSeconds", "frokeyTestMode_v1", "frokeyTestWords_v1", "typenetsTypingTheme_v1", "typenetsGhostRawCps_v1",
    "frokeyClearedAt_v1",
  ];
  const CLEAR_KEY = "frokeyClearedAt_v1"; // time of the latest "Erase all progress": older data on any device is dropped, not merged back
  const RAW_KEYS = new Set(["typenetsTypingTheme_v1"]); // stored as a plain string, not JSON
  const SETTING_KEYS = new Set(["typeSettings", "typepilotTestSeconds", "frokeyTestMode_v1", "frokeyTestWords_v1", "typenetsTypingTheme_v1", "typenetsGhostRawCps_v1"]); // this browser wins when it has a value
  const OWNER_KEY = "typenetsCloudOwner_v1"; // account id whose progress this browser currently holds
  const HIST_CAP = 2000, MAX_BYTES = 2500000;
  const DEBOUNCE_MS = 4000, MIN_GAP_MS = 12000, POLL_MS = 30000;

  let lastPush = 0, timer = null, busy = false, again = false, uid = null, lastSig = "", state = "idle", applying = false;

  const LB = () => window.TPLeaderboard;
  const readLocal = (k) => {
    try {
      const raw = localStorage.getItem(k);
      if (raw == null) return undefined;
      if (RAW_KEYS.has(k)) return raw;
      try { return JSON.parse(raw); } catch (_) { return undefined; }
    } catch (_) { return undefined; }
  };
  const snapshot = () => {
    const o = {};
    for (const k of KEYS) { const v = readLocal(k); if (v !== undefined) o[k] = v; }
    return o;
  };
  const sigOf = (o) => { try { return JSON.stringify(o); } catch (_) { return ""; } };
  // Order-independent signature: the server stores jsonb, which reorders object keys, so plain JSON.stringify never matches.
  const canon = (v) => {
    if (Array.isArray(v)) return v.map(canon);
    if (v && typeof v === "object") { const o = {}; for (const k of Object.keys(v).sort()) o[k] = canon(v[k]); return o; }
    return v;
  };
  const sameData = (a, b) => { try { return JSON.stringify(canon(a)) === JSON.stringify(canon(b)); } catch (_) { return false; } };
  const ISO_DATE = /^\d{4}-\d{2}-\d{2}(T[\d:.]+Z?)?$/;
  const isObj = (v) => v && typeof v === "object" && !Array.isArray(v);

  /* ---------- merge (never lowers progress) ---------- */
  function unionList(a, b) {
    const out = [], seen = new Set();
    for (const it of [].concat(a || [], b || [])) {
      const id = isObj(it) && it.id != null ? "id:" + it.id : "j:" + sigOf(it);
      if (seen.has(id)) continue;
      seen.add(id); out.push(it);
    }
    return out;
  }
  function deep(a, b) {
    if (a === undefined) return b;
    if (b === undefined) return a;
    if (typeof a === "number" && typeof b === "number") return Math.max(a, b);
    if (typeof a === "boolean" && typeof b === "boolean") return a || b;
    if (typeof a === "string" && typeof b === "string") return ISO_DATE.test(a) && ISO_DATE.test(b) ? (a >= b ? a : b) : a; // dates: the later one; other text: this browser's
    if (Array.isArray(a) && Array.isArray(b)) return unionList(a, b);
    if (isObj(a) && isObj(b)) {
      const o = {};
      for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) o[k] = deep(a[k], b[k]);
      return o;
    }
    return a; // different shapes: keep this browser's value
  }
  function mergeKey(k, local, cloud) {
    if (local === undefined) return cloud;
    if (cloud === undefined) return local;
    if (SETTING_KEYS.has(k)) return local;
    if (k === "typingHistory") {
      const all = unionList(local, cloud).filter((x) => isObj(x));
      all.sort((x, y) => (Number(x.id) || 0) - (Number(y.id) || 0));
      return all.slice(-HIST_CAP);
    }
    if (k === "keyStatsV1" && isObj(local) && isObj(cloud)) {
      const o = {};
      for (const key of new Set([...Object.keys(local), ...Object.keys(cloud)])) {
        const x = local[key], y = cloud[key];
        o[key] = x && y ? ((Number(y.attempts) || 0) > (Number(x.attempts) || 0) ? y : x) : x || y;
      }
      return o;
    }
    if (k === "unlockStateV1" && isObj(local) && isObj(cloud)) {
      // the most recent change decides which speed is active; counts saved for other speeds are kept (the larger one wins)
      const newer = (Number(local.at) || 0) >= (Number(cloud.at) || 0) ? local : cloud, older = newer === local ? cloud : local;
      const by = { ...(older.by || {}) };
      for (const [t, n] of Object.entries(newer.by || {})) by[t] = Math.max(Number(by[t]) || 0, Number(n) || 0);
      const o = { ...newer, by };
      if (Number(older.target) === Number(newer.target)) o.count = Math.max(Number(older.count) || 0, Number(newer.count) || 0);
      return o;
    }
    if (k === "typepilotSoloHighScores" && Array.isArray(local) && Array.isArray(cloud))
      return unionList(local, cloud).sort((a, b) => b.wpm - a.wpm || b.accuracy - a.accuracy).slice(0, 30);
    if (k === "typepilotMultiHighScores" && Array.isArray(local) && Array.isArray(cloud))
      return unionList(local, cloud).sort((a, b) => a.place - b.place || b.wpm - a.wpm).slice(0, 30);
    if (k === "typenets_rewards_v2" && isObj(local) && isObj(cloud)) {
      const m = deep({ ...local, daily: undefined, puzzle: undefined, popup: undefined }, { ...cloud, daily: undefined, puzzle: undefined, popup: undefined });
      // Today's tasks and puzzle belong to one day: keep the more recent day's record whole.
      for (const f of ["daily", "puzzle"]) {
        const x = local[f], y = cloud[f];
        m[f] = x && y ? ((String(y.date || "") > String(x.date || "")) ? y : x) : x || y;
      }
      m.popup = local.popup || "";
      // "Current" values (a running streak) are not lifetime totals: the most recently saved copy decides, never the larger number.
      const newer = (Number(local.t) || 0) >= (Number(cloud.t) || 0) ? local : cloud;
      if (newer.c && newer.c.run) m.c.run = { ...newer.c.run };
      if (newer.c && newer.c.cyc) m.c.cyc = { ...newer.c.cyc };
      if (newer.mp) { m.mp.streak = newer.mp.streak; m.mp.cycle = newer.mp.cycle || 0; m.mp.rockets = newer.mp.rockets || 0; }
      if (newer.streak) Object.assign(m.streak, { count: newer.streak.count, last: newer.streak.last, freezes: newer.streak.freezes, saved: newer.streak.saved });
      m.t = Math.max(Number(local.t) || 0, Number(cloud.t) || 0);
      return m;
    }
    return deep(local, cloud);
  }
  function mergeAll(local, cloud) {
    const out = {};
    for (const k of KEYS) {
      let v;
      try { v = mergeKey(k, local[k], cloud ? cloud[k] : undefined); } catch (_) { v = local[k] !== undefined ? local[k] : cloud && cloud[k]; }
      if (v !== undefined) out[k] = v;
    }
    return out;
  }
  function applyLocal(data, keysToWrite) {
    const changed = [];
    applying = true;
    try {
      for (const k of keysToWrite) {
        if (data[k] === undefined) continue;
        const raw = RAW_KEYS.has(k) ? String(data[k]) : JSON.stringify(data[k]);
        try {
          if (localStorage.getItem(k) !== raw) { localStorage.setItem(k, raw); changed.push(k); }
        } catch (_) {}
      }
    } finally { applying = false; }
    // Tell scripts that keep their own copy in memory (Fun Zone rewards) to reload it.
    for (const k of changed) { try { window.dispatchEvent(new StorageEvent("storage", { key: k })); } catch (_) {} }
    return changed;
  }
  const clearLocal = () => KEYS.forEach((k) => { try { localStorage.removeItem(k); } catch (_) {} });

  /* ---------- sync ---------- */
  function signedInId() {
    try { const s = LB() && LB().state(); return s && s.signedIn && s.user ? s.user.id : null; } catch (_) { return null; }
  }
  /* Optimistic concurrency: pull() returns the data AND the version stamp it had; push() only succeeds if the account is still at
     that stamp. If another device saved in between, the server answers "conflict" and syncNow() pulls, merges again and retries. */
  async function pull() {
    const r = await LB().rpc("get_my_progress");
    return { data: r && r.data && isObj(r.data) ? r.data : null, stamp: (r && r.updated_at) || null };
  }
  async function push(data, stamp) {
    // The server drops a whole key that is over its limit (and then overwrites the account copy without it), so cut to the limits first.
    const LIMITS = { typingHistory: HIST_CAP, customLessonsV1: 450, typepilotSoloHighScores: 100, typepilotMultiHighScores: 100 };
    for (const [k, cap] of Object.entries(LIMITS)) if (Array.isArray(data[k]) && data[k].length > cap) data = { ...data, [k]: data[k].slice(-cap) };
    if (sigOf(data).length > MAX_BYTES) { // oversized: drop the oldest history, never fail the whole sync
      data = { ...data, typingHistory: (data.typingHistory || []).slice(-500) };
    }
    let r = await LB().rpc("save_my_progress", { p_data: data, p_expected: stamp || null });
    if (r && r.status === "too-fast") { // the server allows one save per 2 seconds: wait a moment, then try once more
      await new Promise((res) => setTimeout(res, 2200));
      r = await LB().rpc("save_my_progress", { p_data: data, p_expected: stamp || null });
      if (r && r.status === "too-fast") throw new Error("saving too quickly; will retry");
    }
    if (r && r.dropped > 0) { try { console.warn("Frokey: the server did not keep " + r.dropped + " progress item(s) (too large or unknown)"); } catch (_) {} }
    return r || { status: "saved" };
  }
  async function syncNow(opts) {
    opts = opts || {};
    if (busy) { again = true; return; }
    const id = signedInId();
    if (!id || !LB() || !LB().rpc) return;
    busy = true; state = "syncing";
    try {
      let done = false;
      for (let attempt = 0; attempt < 3 && !done; attempt++) {
      const pulled = await pull(), cloud = pulled.data;
      let owner = null;
      try { owner = localStorage.getItem(OWNER_KEY); } catch (_) {}
      const hasCloud = !!(cloud && Object.keys(cloud).some((k) => KEYS.includes(k) && !SETTING_KEYS.has(k) && k !== CLEAR_KEY));
      try {
        const lc = Number(JSON.parse(localStorage.getItem(CLEAR_KEY) || "0")) || 0, cc = Number(cloud && cloud[CLEAR_KEY]) || 0;
        if (owner === id && cc > lc) { // the account was erased on another device after this browser last synced: that data is old
          for (const k of KEYS) if (!SETTING_KEYS.has(k)) { try { localStorage.removeItem(k); } catch (_) {} }
          localStorage.setItem(CLEAR_KEY, JSON.stringify(cc));
          document.dispatchEvent(new CustomEvent("tn:cloud-cleared"));
        }
      } catch (_) {}
      if (hasCloud && (owner !== id) && !opts.keepLocal) {
        // Existing account on a browser that does not hold its progress yet: the account wins, nothing local is merged in.
        for (const k of KEYS) {
          if (cloud[k] !== undefined) continue;
          if (!SETTING_KEYS.has(k)) { try { localStorage.removeItem(k); } catch (_) {} }
        }
        applyLocal(cloud, KEYS);
        try { localStorage.setItem(OWNER_KEY, id); } catch (_) {}
        lastSig = sigOf(snapshot());
        lastPush = Date.now();
        state = "synced";
        document.dispatchEvent(new CustomEvent("tn:cloud-synced", { detail: { switched: true, changed: KEYS } }));
        return;
      }
      if (!hasCloud && owner && owner !== id) {
        // Another account's leftovers must never move into this one.
        for (const k of KEYS) if (!SETTING_KEYS.has(k)) { try { localStorage.removeItem(k); } catch (_) {} }
      }
      const local = snapshot();
      const merged = hasCloud ? mergeAll(local, cloud) : local; // new account: this browser's progress becomes the account's
      const changed = applyLocal(merged, KEYS);
      if (!cloud || !sameData(merged, cloud)) {
        const res = await push(merged, pulled.stamp);
        if (res.status === "conflict") continue; // another device saved first: pull, merge again
      }
      try { localStorage.setItem(OWNER_KEY, id); } catch (_) {}
      lastSig = sigOf(snapshot());
      lastPush = Date.now();
      state = "synced";
      if (changed.length) document.dispatchEvent(new CustomEvent("tn:cloud-synced", { detail: { changed } }));
      done = true;
      }
      if (!done) throw new Error("progress changed on another device; will retry");
    } catch (e) {
      state = "error";
      try { console.warn("Frokey: progress sync failed", e && (e.message || e)); } catch (_) {}
    } finally {
      busy = false;
      if (again) { again = false; queue(); }
    }
  }
  function queue() {
    if (applying || !signedInId()) return;
    clearTimeout(timer);
    const wait = Math.max(DEBOUNCE_MS, MIN_GAP_MS - (Date.now() - lastPush));
    timer = setTimeout(() => syncNow(), wait);
  }
  // Erase progress everywhere (Settings → erase). Merging would otherwise bring erased data back from the account.
  async function reset(keys) {
    const id = signedInId();
    if (!id || !LB() || !LB().rpc) return false;
    try {
      for (let attempt = 0; attempt < 3; attempt++) {
        const pulled = await pull(), cloud = pulled.data || {};
        for (const k of keys || KEYS) delete cloud[k];
        const at = Date.now();
        cloud[CLEAR_KEY] = at;
        try { localStorage.setItem(CLEAR_KEY, JSON.stringify(at)); } catch (_) {}
        const res = await push(cloud, pulled.stamp);
        if (res.status === "conflict") continue;
        lastSig = sigOf(snapshot());
        return true;
      }
      return false;
    } catch (e) { return false; }
  }

  /* Push any pending change right now; resolves true when the account is up to date. */
  async function finalSync() {
    if (!signedInId()) return true;
    clearTimeout(timer);
    for (let i = 0; i < 20 && busy; i++) await new Promise((r) => setTimeout(r, 150));
    await syncNow({ keepLocal: true });
    return state === "synced";
  }
  /* Used after sign-out and account deletion: progress leaves this browser, preferences stay. */
  function clearLocalProgress() {
    clearTimeout(timer);
    for (const k of KEYS) if (!SETTING_KEYS.has(k)) { try { localStorage.removeItem(k); } catch (_) {} }
    try { localStorage.removeItem(OWNER_KEY); } catch (_) {}
    lastSig = ""; uid = null;
    try { document.dispatchEvent(new CustomEvent("tn:cloud-cleared")); } catch (_) {}
  }
  function start() {
    const lb = LB();
    if (!lb || !lb.configured || !lb.configured()) return;
    const check = () => {
      const id = signedInId();
      if (id && id !== uid) { uid = id; syncNow(); }
      else if (!id) uid = null;
    };
    lb.onChange(check);
    lb.init().then(check).catch(() => {});
    // Rewards and test bests write localStorage directly: notice those changes with a light poll.
    setInterval(() => { if (signedInId() && !busy && sigOf(snapshot()) !== lastSig) queue(); }, POLL_MS);
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "hidden" && signedInId() && sigOf(snapshot()) !== lastSig) syncNow();
    });
    window.addEventListener("online", () => { if (signedInId()) queue(); });
  }
  window.FrokeyCloudSync = { queue, syncNow, finalSync, clearLocalProgress, reset, status: () => state, KEYS };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
