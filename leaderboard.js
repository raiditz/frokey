/* Frokey account + leaderboard (Supabase). Sign-in is Google only; the session is stored by supabase-js
   in this browser, so people stay signed in until they sign out (tokens refresh automatically). */
(function () {
  "use strict";
  const cfg = window.FROKEY_SUPABASE_CONFIG || {};
  const MIN_ACCURACY = 90,
    MIN_SECONDS = 15;
  const CACHE_KEY = "typenetsProfile_v3";
  const configured = () =>
    !!(
      cfg.url &&
      cfg.publishableKey &&
      !cfg.url.includes("YOUR_PROJECT_ID") &&
      !cfg.publishableKey.includes("YOUR_SUPABASE")
    );
  // When Google or Supabase refuses a sign-in (e.g. the site address is missing from Supabase → Authentication → URL Configuration),
  // the browser comes back with ?error_description=… in the address. Keep that text so the profile card can show it, then clean the address.
  let authErrorText = "";
  try {
    const q = new URLSearchParams(location.search), h = new URLSearchParams(String(location.hash || "").replace(/^#/, ""));
    const d = q.get("error_description") || h.get("error_description");
    if (d) {
      authErrorText = String(d).replace(/\+/g, " ").slice(0, 200);
      ["error", "error_code", "error_description"].forEach((k) => { q.delete(k); h.delete(k); });
      const qs = q.toString(), hs = h.toString();
      history.replaceState(null, "", location.pathname + (qs ? "?" + qs : "") + (hs ? "#" + hs : ""));
    }
  } catch (_) {}
  let client = null,
    initP = null,
    session = null,
    profileP = null,
    profileVal = null;
  const listeners = new Set();
  const emit = () =>
    listeners.forEach((f) => {
      try {
        f(state());
      } catch (_) {}
    });
  const readCache = () => {
    try {
      return JSON.parse(localStorage.getItem(CACHE_KEY) || "null");
    } catch (_) {
      return null;
    }
  };
  function remember(p) {
    // Only display data is cached (name, username, picture) so the page can paint instantly.
    try {
      if (p) {
        localStorage.setItem(CACHE_KEY, JSON.stringify(p));
        localStorage.setItem("typepilotDisplayName", p.username);
      } else {
        localStorage.removeItem(CACHE_KEY);
        localStorage.removeItem("typepilotDisplayName");
      }
      localStorage.removeItem("typepilotLeaderboardProfile"); // old browser-only profile
    } catch (_) {}
  }
  const meta = () => (session && session.user && session.user.user_metadata) || {};
  function state() {
    const u = session && session.user;
    return {
      configured: configured(),
      signedIn: !!u,
      user: u
        ? {
            id: u.id,
            email: u.email || "",
            googleName: meta().full_name || meta().name || "",
            googlePhoto: meta().avatar_url || meta().picture || "",
          }
        : null,
      profile: profileVal,
    };
  }
  async function init() {
    if (initP) return initP;
    initP = (async () => {
      if (!configured())
        throw new Error("Supabase is not configured. Add your project URL and publishable key.");
      if (!window.supabase?.createClient) throw new Error("Supabase SDK is unavailable.");
      client = window.supabase.createClient(cfg.url, cfg.publishableKey, {
        auth: {
          flowType: "pkce",
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
        },
      });
      client.auth.onAuthStateChange((evt, s) => {
        session = s;
        if (evt === "SIGNED_OUT") {
          profileVal = null;
          profileP = null;
          remember(null);
        }
        setTimeout(emit, 0);
      });
      const { data, error } = await client.auth.getSession();
      if (error) throw error;
      session = data.session;
      // Sessions from the old "anonymous profile" version are not accounts: sign them out locally.
      if (session && session.user && session.user.is_anonymous) {
        await client.auth.signOut({ scope: "local" });
        session = null;
        remember(null);
      }
      return client;
    })();
    try {
      return await initP;
    } catch (e) {
      initP = null;
      client = null;
      throw e;
    }
  }
  /* ---------- Google sign-in ----------
     With cfg.googleClientId set, sign-in uses Google Identity Services (a Google pop-up or One Tap card that names
     this website, not the Supabase project) and hands the Google ID token to Supabase. Without it, or if that pop-up
     cannot open, the classic redirect through Supabase is used. */
  const GIS_SRC = "https://accounts.google.com/gsi/client";
  let gisP = null;
  const loadGis = () =>
    (gisP =
      gisP ||
      new Promise((res, rej) => {
        if (window.google && google.accounts && google.accounts.id) return res();
        const sc = document.createElement("script");
        sc.src = GIS_SRC; sc.async = true; sc.defer = true;
        sc.onload = () => (window.google && google.accounts && google.accounts.id ? res() : rej(new Error("Google script unavailable")));
        sc.onerror = () => { gisP = null; rej(new Error("Google script blocked")); };
        document.head.appendChild(sc);
      }));
  const rawNonce = () => { const a = new Uint8Array(24); crypto.getRandomValues(a); return Array.from(a, (b) => b.toString(16).padStart(2, "0")).join(""); };
  const sha256hex = async (t) => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t))), (b) => b.toString(16).padStart(2, "0")).join("");
  /* The Google button opens straight away in a small "Continue to Frokey" dialog. One Tap is not used: Google silently
     suppresses it for a while after it has been dismissed once, which made sign-in look dead. */
  function gisCredential() {
    return new Promise(async (resolve, reject) => {
      const nonce = rawNonce(), hashed = await sha256hex(nonce);
      let box = null, done = false, loadTimer = 0;
      const finish = (fn, v) => { if (done) return; done = true; clearTimeout(loadTimer); if (box) box.remove(); document.removeEventListener("keydown", onKey, true); fn(v); };
      const cancel = () => finish(reject, Object.assign(new Error("cancelled"), { cancelled: true }));
      const onKey = (e) => { if (e.key === "Escape") cancel(); };
      google.accounts.id.initialize({
        client_id: cfg.googleClientId,
        nonce: hashed,
        callback: (r) => (r && r.credential ? finish(resolve, { token: r.credential, nonce }) : finish(reject, new Error("Google did not return a credential"))),
        cancel_on_tap_outside: false,
        itp_support: true,
      });
      box = document.createElement("div");
      box.className = "tpp-modal";
      box.style.zIndex = "300";
      box.innerHTML = '<div class="panel tpp-card" role="dialog" aria-modal="true" aria-label="Continue to Frokey" style="max-width:380px;text-align:center"><button type="button" class="tpp-x" aria-label="Close">✕</button><h2 style="margin:6px 0 4px">Continue to Frokey</h2><p class="muted" style="margin:0 0 16px">Choose your Google account to sign in.</p><div id="tpGisBtn" style="display:flex;justify-content:center;min-height:44px"></div></div>';
      document.body.appendChild(box);
      document.addEventListener("keydown", onKey, true);
      box.querySelector(".tpp-x").onclick = cancel;
      box.addEventListener("click", (e) => { if (e.target === box) cancel(); });
      const holder = box.querySelector("#tpGisBtn");
      google.accounts.id.renderButton(holder, { type: "standard", theme: "outline", size: "large", text: "continue_with", shape: "pill", logo_alignment: "left", width: 280 });
      // If Google's button never draws (script blocked, or this site is not listed under Authorized JavaScript origins), say so instead of leaving an empty box.
      loadTimer = setTimeout(() => {
        if (!done && holder && !holder.querySelector("iframe, div[role=button]"))
          finish(reject, new Error("Google sign-in could not start. Check that this site address is listed under Authorized JavaScript origins for your Google client."));
      }, 6000);
    });
  }
  async function signInWithGoogle() {
    await init();
    if (cfg.googleClientId) {
      let cred = null;
      try {
        await loadGis();
        cred = await gisCredential();
      } catch (e) {
        if (e && e.cancelled) return;
        console.warn("Google pop-up sign-in unavailable, using the redirect instead:", e && e.message);
      }
      if (cred) {
        // Signed in without leaving the page; onAuthStateChange updates every widget. A refusal here is shown, not hidden by a redirect.
        const { error } = await client.auth.signInWithIdToken({ provider: "google", token: cred.token, nonce: cred.nonce });
        if (error) throw new Error("Google sign-in failed: " + (error.message || "Supabase refused the Google token. Use the same client ID in supabase-config.js and in Supabase → Providers → Google."));
        return;
      }
    }
    const { error } = await client.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: location.origin + location.pathname,
        queryParams: { prompt: "select_account" },
      },
    });
    if (error) throw error;
  }
  async function signOut() {
    await init();
    await client.auth.signOut({ scope: "local" });
    session = null;
    profileVal = null;
    profileP = null;
    remember(null);
    emit();
  }
  const isNetErr = (e) => !!e && (e.name === "TypeError" || /fetch|network|Failed to/i.test(String(e.message)));
  /* The signed-in user's profile. First sign-in creates it on the server from the Google account. */
  function profile(force) {
    if (profileP && !force) return profileP;
    profileP = (async () => {
      await init();
      if (!session) {
        profileVal = null;
        return null;
      }
      const { data, error } = await client.rpc("ensure_profile");
      if (error) {
        const c = readCache();
        if (c && c.user_id === session.user.id && isNetErr(error)) {
          profileVal = c; // offline: show the cached card
          return c;
        }
        throw new Error(error.message || "Could not load your profile.");
      }
      profileVal = data;
      remember(data);
      emit();
      return data;
    })();
    profileP.catch(() => {
      profileP = null;
    });
    return profileP;
  }
  const NAME_RE = /^[a-z0-9_]{3,20}$/;
  async function takenAmong(names) {
    await init();
    const { data, error } = await client.rpc("taken_usernames", { p_names: names });
    if (error) throw error;
    return new Set((data || []).map((x) => String(x).toLowerCase()));
  }
  async function checkUsername(username) {
    const clean = String(username || "").trim().toLowerCase();
    if (!NAME_RE.test(clean))
      return { available: false, reason: "invalid", message: "Use 3–20 letters, numbers, or underscores." };
    if (profileVal && profileVal.username === clean)
      return { available: true, reason: "yours", message: "This is your current username." };
    const taken = await takenAmong([clean]);
    return taken.has(clean)
      ? { available: false, reason: "taken", message: "That username is already taken." }
      : { available: true, reason: "ok", message: "Username is available." };
  }
  async function suggestUsernames(base, count) {
    count = Math.max(1, Math.min(8, Number(count) || 4));
    let stem = String(base || "").toLowerCase().replace(/[^a-z0-9_]/g, "").replace(/^_+|_+$/g, "");
    if (stem.length < 3) stem = "typist";
    stem = stem.slice(0, 14);
    const tags = ["fast", "swift", "keys", "wpm", "pilot", "ace", "flow", "turbo"],
      rnd = (a, b) => Math.floor(a + Math.random() * (b - a + 1)),
      pick = () => tags[rnd(0, tags.length - 1)];
    const found = [],
      seen = new Set([stem]);
    for (let round = 0; round < 3 && found.length < count; round++) {
      const batch = [];
      for (let i = 0; i < 14 && batch.length < 10; i++) {
        const c = [
          stem + "_" + rnd(10, 99),
          stem + rnd(100, 999),
          stem + "_" + pick(),
          pick() + "_" + stem,
          stem + "_" + rnd(2, 9) + pick(),
        ][i % 5];
        if (NAME_RE.test(c) && !seen.has(c)) {
          seen.add(c);
          batch.push(c);
        }
      }
      if (!batch.length) continue;
      const taken = await takenAmong(batch);
      batch.forEach((c) => {
        if (!taken.has(c) && found.length < count) found.push(c);
      });
    }
    return found;
  }
  async function saveProfile(f) {
    await init();
    if (!session) throw new Error("Sign in first.");
    const username = String(f.username || "").trim().toLowerCase();
    if (!NAME_RE.test(username)) throw new Error("Use 3–20 letters, numbers, or underscores.");
    const displayName = String(f.displayName || "").trim();
    if (!displayName || displayName.length > 40) throw new Error("Name must be 1–40 characters.");
    const args = { p_username: username, p_display_name: displayName, p_photo_url: f.photoUrl || null };
    let res = await client.rpc("save_profile", args);
    if (res.error && isNetErr(res.error)) res = await client.rpc("save_profile", args); // one quiet retry for a flaky connection
    if (res.error) throw new Error(res.error.message || "Could not save your profile.");
    profileVal = res.data;
    profileP = Promise.resolve(res.data);
    remember(res.data);
    emit();
    window.dispatchEvent(new CustomEvent("tp:profile-saved", { detail: res.data }));
    return res.data;
  }
  async function deleteAccount() {
    await init();
    if (!session) throw new Error("Sign in first.");
    const { error } = await client.rpc("delete_my_account");
    if (error) throw new Error(error.message || "Could not delete your account.");
    try {
      await client.auth.signOut({ scope: "local" });
    } catch (_) {}
    session = null;
    profileVal = null;
    profileP = null;
    remember(null);
    emit();
  }
  const PAGE_SIZE = 200; // people per leaderboard page

  /* ---------- reading the boards ----------
     The boards come from the public RPC leaderboard_page(): one small JSON reply with the rows of one page and the total. It is a
     plain fetch (no SDK, no auth lock) with a timeout and retries, so a slow or blocked supabase-js can never leave the page on
     "Loading…". The newest good page of each board is kept for offline / slow starts. Rows carry only what the table shows. */
  const BOARD_CACHE = { speed: "frokeyLb_speed_v3", xp: "frokeyLb_xp_v3" };
  const mapRow = (v) => ({
    name: String(v.name || v.username || "Typist"),
    username: v.username ? String(v.username) : "",
    photoUrl: v.photo_url || "",
    wpm: Number(v.wpm) || 0,
    accuracy: Number(v.accuracy) || 0,
    xp: Number(v.xp) || 0,
  });
  const failMsg = (r, json, text) => {
    const m = (json && (json.message || json.hint || json.error)) || String(text || "").slice(0, 140) || "HTTP " + r.status;
    if (r.status === 404 || /PGRST202|could not find the function/i.test(String(json && json.code) + m))
      return "the leaderboard is not installed in the database yet (run supabase/schema.sql in the Supabase SQL Editor)";
    if (r.status === 401 || r.status === 403) return "the database refused the request (check the publishable key in supabase-config.js)";
    return m;
  };
  async function callPublic(fn, body, ms) {
    const ac = typeof AbortController !== "undefined" ? new AbortController() : null;
    const t = setTimeout(() => ac && ac.abort(), ms);
    try {
      const r = await fetch(cfg.url.replace(/\/+$/, "") + "/rest/v1/rpc/" + fn, {
        method: "POST",
        headers: { apikey: cfg.publishableKey, "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(body),
        signal: ac ? ac.signal : undefined,
        cache: "no-store",
      });
      const text = await r.text();
      let json = null;
      try { json = JSON.parse(text); } catch (_) {}
      if (!r.ok) { const e = new Error(failMsg(r, json, text)); e.status = r.status; throw e; }
      return json;
    } catch (e) {
      if (e && e.name === "AbortError") throw new Error("the leaderboard took too long to answer");
      throw e;
    } finally { clearTimeout(t); }
  }
  async function readBoard(board, limit, offset, range) {
    if (!configured()) throw new Error("Supabase is not configured.");
    const n = Math.max(1, Math.min(PAGE_SIZE, Number(limit) || 10)), off = Math.max(0, Math.min(100000, Math.floor(Number(offset) || 0)));
    let lastErr = null;
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const j = await callPublic("leaderboard_page", { p_board: board, p_limit: n, p_offset: off, p_min_xp: (range && range.min) || 0, p_max_xp: range && range.max != null ? range.max : null }, 6000);
        if (!j || j.status !== "ok" || !Array.isArray(j.rows)) throw new Error("unexpected reply from the leaderboard service");
        const out = j.rows.map(mapRow);
        out.total = Number.isFinite(Number(j.total)) ? Number(j.total) : null;
        if (!off && !range) try { localStorage.setItem(BOARD_CACHE[board], JSON.stringify({ t: Date.now(), rows: out, total: out.total })); } catch (_) {}
        return out;
      } catch (e) {
        lastErr = e;
        if (e && (e.status === 404 || e.status === 401 || e.status === 403)) break; // retrying cannot fix these
        if (attempt < 1) await new Promise((r) => setTimeout(r, 600));
      }
    }
    throw lastErr || new Error("Leaderboard unavailable");
  }
  const top = (limit, offset, range) => readBoard("speed", limit, offset, range);
  const topXp = (limit, offset, range) => readBoard("xp", limit, offset, range);
  const cached = (board) => { try { const c = JSON.parse(localStorage.getItem(BOARD_CACHE[board]) || "null"); return c && Array.isArray(c.rows) ? c : null; } catch (_) { return null; } };
  const cachedTop = () => cached("speed"), cachedTopXp = () => cached("xp");
  /* The signed-in account's own place on a board (1 = first), or null. Asked of the server, never computed from browser data. */
  async function myPlace(board) {
    try {
      await init();
      if (!session) return null;
      const { data, error } = await client.rpc("leaderboard_place", { p_board: board === "xp" ? "xp" : "speed" });
      return error || !Number.isFinite(Number(data)) ? null : Number(data);
    } catch (_) { return null; }
  }
  /* Leaderboards show a capped level: 99+ from level 99, 199+ from level 199, and so on. Profiles show the real level. */
  const levelLabel = (L) => { L = Math.max(1, Math.floor(Number(L) || 1)); return L < 99 ? String(L) : Math.floor((L + 1) / 100) * 100 - 1 + "+"; };

  /* ---------- typing tests the server can check ----------
     beginTest() is called on the first key of a test: the server notes the time and hands back a one-use session.
     submit() sends what the browser counted when the test ends; the server measures the elapsed time itself, recomputes speed
     and accuracy, then records the result and pays XP / achievements. The browser never sends an XP or a speed total. */
  let testSession = null;
  function beginTest(info) {
    testSession = null;
    if (!configured() || !info) return;
    const p = (async () => {
      await init();
      if (!session) return null;
      const { data, error } = await client.rpc("start_test", { p_mode: info.mode === "words" ? "words" : "time", p_target: Math.round(Number(info.target) || 0) });
      return error || !data || data.status !== "ok" ? null : data.session;
    })().catch(() => null);
    testSession = { p };
  }
  const cancelTest = () => { testSession = null; };
  async function submit(r) {
    const ts = testSession;
    testSession = null;
    await init();
    if (!session) return { status: "signed-out" };
    const id = ts ? await ts.p : null;
    if (!id) return { status: "no-session" };
    const per = (Array.isArray(r.perSec) ? r.perSec : []).slice(0, 700).map((x) => Math.max(0, Math.min(1000, Math.round(Number(x) || 0))));
    const { data, error } = await client.rpc("finish_test", {
      p_session: id,
      p_net_chars: Math.round(Number(r.netChars) || 0),
      p_keys: Math.round(Number(r.keys) || 0),
      p_errors: Math.round(Number(r.errors) || 0),
      p_duration: Math.round((Number(r.duration) || 0) * 100) / 100,
      p_per_sec: per,
    });
    if (error) throw error;
    return data || { status: "no-session" };
  }
  /* Everything the rewards screen needs about this account, as the server counts it: XP, level, achievements. */
  async function myStats() {
    await init();
    if (!session) return null;
    const { data, error } = await client.rpc("my_stats");
    return error || !data || data.status !== "ok" ? null : data;
  }
  // Generic signed-in database call (used by cloud-sync.js for account progress).
  async function rpc(name, args) {
    await init();
    if (!session) throw new Error("Sign in first.");
    const { data, error } = await client.rpc(name, args || {});
    if (error) throw error;
    return data;
  }
  // Database call that works for signed-out visitors too (used for the anonymous typist distribution).
  async function publicRpc(name, args) {
    await init();
    const { data, error } = await client.rpc(name, args || {});
    if (error) throw error;
    return data;
  }
  async function myUid() {
    try {
      await Promise.race([init(), new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), 3500))]);
      return session ? session.user.id : null;
    } catch (_) {
      return null;
    }
  }
  /* Typist level from speed (WPM), shown on the leaderboard instead of the test length. */
  const LEVELS = [[0, "Beginner"], [30, "Novice"], [45, "Intermediate"], [60, "Advanced"], [80, "Expert"], [100, "Master"], [120, "Elite"]];
  function level(wpm) {
    let name = LEVELS[0][1];
    for (const [min, n] of LEVELS) if (Number(wpm) >= min) name = n;
    return name;
  }
  /* Account level and rank from XP: thresholds and the level curve live in ranks.js (shared with the rewards engine). */
  const RK = () => window.TNRanks;
  function xpLevel(xp) {
    if (RK()) return RK().level(xp);
    xp = Math.max(0, Number(xp) || 0);
    let L = 1;
    while (xp >= 50 * L * (L + 1)) L++;
    return L;
  }
  const rank = (xp) => (RK() ? RK().rank(xp) : { id: "newbie", name: "Newbie", min: 0, icon: "🌱", color: "#8b95a7" });
  window.TPLeaderboard = {
    level, xpLevel, rank, ranks: () => (RK() ? RK().RANKS : [rank(0)]), topXp, cachedTopXp, myPlace, levelLabel, PAGE_SIZE,
    configured, init, authError: () => authErrorText, state, onChange: (f) => (listeners.add(f), () => listeners.delete(f)),
    signInWithGoogle, signOut, profile, checkUsername, suggestUsernames,
    saveProfile, deleteAccount, top, cachedTop, beginTest, cancelTest, submit, myStats, rpc, publicRpc, myUid, cachedProfile: readCache, MIN_ACCURACY, MIN_SECONDS,
  };
})();
