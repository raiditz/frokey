/* Frokey profile: a gamified player card.
   Signed out: a guest card (progress kept in this browser) with Google sign-in.
   Signed in: name, @username, level and rank ring, XP bar. Pages that set data-full on #tpProfileMount also get the
   full stats (speed, accuracy, history, time) used on the Statistics page.
   Editing: display name, username (availability can be checked as often as you like) and the Google photo toggle.
   Sign out, deleting the account and erasing data always show a consequences dialog first. */
(function () {
  "use strict";
  const LB = window.TPLeaderboard, AV = window.TPAvatars;
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const fmt = (n) => Number(n).toLocaleString();
  const configured = () => !!(LB && LB.configured && LB.configured());
  const G_LOGO = '<svg viewBox="0 0 48 48" width="18" height="18" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.5 5.8c4.4-4 6.9-10 6.9-17.5z"/><path fill="#FBBC05" d="M10.5 28.7a14.5 14.5 0 0 1 0-9.4l-7.9-6.1a24 24 0 0 0 0 21.6z"/><path fill="#34A853" d="M24 48c6.5 0 12-2.1 16-5.8l-7.5-5.8c-2.1 1.4-4.9 2.3-8.5 2.3-6.3 0-11.6-4.1-13.5-9.8l-7.9 6.1C6.5 42.6 14.6 48 24 48z"/></svg>';
  let profile = null, user = null, loading = true, loadError = "", signingIn = false, welcome = false;
  const waiters = [];

  /* ---------- data ---------- */
  async function load() {
    loading = true; loadError = ""; paint();
    try {
      if (configured()) {
        await LB.init();
        const st = LB.state(); user = st.user;
        if (LB.authError && LB.authError()) loadError = "Google sign-in failed: " + LB.authError();
        if (st.signedIn) {
          const cached = LB.cachedProfile();
          if (cached && cached.user_id === user.id) { profile = cached; loading = false; paint(); }
          const p = await LB.profile(true);
          welcome = !!(p && p.created); profile = p;
        } else profile = null;
      }
    } catch (e) { loadError = String((e && e.message) || "Could not load your profile."); }
    loading = false; paint();
    if (welcome) setTimeout(() => { welcome = false; paint(); }, 9000);
    return profile;
  }
  LB && LB.onChange && LB.onChange((st) => { if (loading) return; user = st.user; if (!st.signedIn) profile = null; paint(); });
  ["tn:update", "tp:profile-saved", "tn:cloud-synced", "tn:cloud-cleared", "tn:dist"].forEach((ev) => window.addEventListener(ev, () => paint()));
  document.addEventListener("tn:cloud-synced", () => paint());
  document.addEventListener("tn:cloud-cleared", () => paint());

  /* ---------- numbers ---------- */
  function xpInfo() {
    let xp = 0;
    try { xp = window.TNR ? TNR.state().xp : (JSON.parse(localStorage.getItem("typenets_rewards_v2") || "{}").xp || 0); } catch (_) {}
    return window.TNRanks ? TNRanks.info(xp) : { xp, level: 1, into: 0, span: 100, pct: 0, rank: { name: "Newbie", icon: "🌱", color: "#8b95a7" } };
  }
  const DAY = 864e5;
  function stats() {
    let h = [];
    try { h = TM.history().filter((x) => ["Practice", "Test"].includes(x.type) && !x.lessonId && Number(x.wpm) > 0); } catch (_) {}
    const solid = h.filter((x) => Number(x.duration) >= 10);
    const mean = (l, f) => (l.length ? l.reduce((a, x) => a + (Number(x[f]) || 0), 0) / l.length : null);
    const now = Date.now(), at = (x) => new Date(x.date).getTime() || 0;
    const cur = solid.filter((x) => now - at(x) <= 30 * DAY), prev = solid.filter((x) => now - at(x) > 30 * DAY && now - at(x) <= 60 * DAY);
    const delta = (f) => (cur.length >= 3 && prev.length >= 3 ? mean(cur, f) - mean(prev, f) : null);
    const best = (f) => solid.reduce((m, x) => (!m || Number(x[f]) > Number(m[f]) ? x : m), null);
    let races = [], c = {}, streak = {}, ach = {};
    try { const S = TNR.state(); races = S.mp.races || []; c = S.c; streak = S.streak; if (profile && profile.user_id) ach = S.ach[profile.user_id] || {}; } catch (_) {}
    const topW = best("wpm"), topA = best("accuracy");
    return {
      solid: solid.length, avgWpm: mean(solid, "wpm"), avgAcc: mean(solid, "accuracy"), dWpm: delta("wpm"), dAcc: delta("accuracy"),
      topWpm: topW, topAcc: topA, sessions: h.length, practice: h.filter((x) => x.type === "Practice").length,
      tests: h.filter((x) => x.type === "Test").length, seconds: h.reduce((a, x) => a + (Number(x.duration) || 0), 0),
      streak: streak.count || 0, races: races.length, wins: races.filter((r) => r.place === 1).length,
      raceBest: races.reduce((m, r) => Math.max(m, r.wpm || 0), 0), spark: h.slice(-40).map((x) => Number(x.wpm)), ach,
    };
  }
  const dur = (s) => { s = Math.round(s || 0); const hh = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60); return hh ? `${hh}h ${m}m` : m ? `${m}m` : `${s}s`; };
  const dayStr = (d) => { try { return new Date(d).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }); } catch (_) { return ""; } };
  const FLAVOUR = {
    "pt-cp2077": "Netrunner in the making", "pt-valorant": "Ready for the next round", "pt-elden": "Tarnished, rise and type",
    "pt-gta": "Building a typing empire", "pt-genshin": "Adventurer of the keys", "pt-minecraft": "Crafting speed block by block",
    "pt-roblox": "Leveling up every day", "pt-rdr2": "Fastest hands in the territory",
  };
  const flavour = () => FLAVOUR[document.documentElement.getAttribute("data-tt-theme")] || "Typing champion in the making";
  const KIT = () => (window.TPGameProfiles && TPGameProfiles.kit) || null;
  const ico = (n, c) => (KIT() ? KIT().ico(n, c) : "");
  const TABS = [
    { id: "avgW", label: "Avg Speed", icon: "gauge" },
    { id: "avgA", label: "Avg Accuracy", icon: "target" },
    { id: "topW", label: "Top Speed", icon: "bolt" },
    { id: "topA", label: "Top Accuracy", icon: "cup" },
  ];
  let tab = "avgW", focusTab = false, lastFull = null;

  /* The four stat tabs: value, ring ratio, title, sentence and the "vs last month" / "set on" chip. All four are always computed. */
  function tabModel(s) {
    const empty = s.avgWpm == null;
    const sign = (d, u) => (d == null ? "" : `<span class="gp-delta ${d >= 0 ? "up" : "down"}">${d >= 0 ? "▲ +" : "▼ "}${d.toFixed(1).replace(/\.0$/, "")} ${u}<small>vs the month before</small></span>`);
    const setOn = (r) => `<span class="gp-delta">${ico("star")}Set ${esc(dayStr(r.date))}</span>`;
    return TABS.map((t) => {
      const m = { id: t.id, num: null, label: t.label, icon: t.icon, val: "—", unit: t.id.endsWith("W") ? "WPM" : "ACCURACY", ratio: 0, title: "", line: "", chip: "" };
      if (t.id === "avgW") { m.title = "Your Average Speed"; if (!empty) { m.num = s.avgWpm; m.val = String(Math.round(s.avgWpm)); m.ratio = Math.min(1, s.avgWpm / 120); m.line = `You type at an average speed of ${m.val} WPM!`; m.chip = sign(s.dWpm, "WPM"); } }
      if (t.id === "avgA") { m.title = "Your Average Accuracy"; if (!empty) { m.num = s.avgAcc; m.val = s.avgAcc.toFixed(1) + "%"; m.ratio = s.avgAcc / 100; m.line = `${m.val} of your keystrokes land clean.`; m.chip = sign(s.dAcc, "pts"); } }
      if (t.id === "topW") { m.title = "Your Top Speed"; if (!empty) { m.num = Number(s.topWpm.wpm); m.val = String(Math.round(s.topWpm.wpm)); m.ratio = Math.min(1, s.topWpm.wpm / 120); m.line = `Your fastest run reached ${m.val} WPM.`; m.chip = setOn(s.topWpm); } }
      if (t.id === "topA") { m.title = "Your Top Accuracy"; if (!empty) { m.num = Number(s.topAcc.accuracy); m.val = Number(s.topAcc.accuracy).toFixed(1) + "%"; m.ratio = Number(s.topAcc.accuracy) / 100; m.line = `Your cleanest run hit ${m.val}.`; m.chip = setOn(s.topAcc); } }
      if (empty) m.line = "Finish a session to fill this in.";
      return m;
    });
  }

  /* Achievements: earned ones (newest first) and locked ones, from the real catalogue */
  function achModel(s) {
    let list = [];
    try { list = TNR.achievements; } catch (_) {}
    const signed = !!(profile && profile.user_id);
    const all = list.map((a) => ({ id: a.id, icon: a.icon, title: a.title, desc: a.desc, tier: a.tier || "Bronze", cat: a.cat, at: Number(s.ach[a.id]) || 0, got: signed && !!s.ach[a.id] }));
    const got = all.filter((a) => a.got).sort((a, b) => b.at - a.at), locked = all.filter((a) => !a.got);
    return { signed, count: got.length, total: list.length, got, locked, line: signed ? (got.length ? "Latest: " + got[0].title : "Your first one is waiting") : "Sign in to start collecting" };
  }

  function rowsModel(s, races) {
    const podiums = races.filter((r) => r.place <= 3).length;
    return [
      { icon: "flame", label: "Current Streak", val: `${s.streak} ${s.streak === 1 ? "day" : "days"}`, note: s.streak ? "Keep it going!" : "Type today to start one" },
      { icon: "clock", label: "Practice Time", val: dur(s.seconds), note: "A total of typing time" },
      { icon: "check", label: "Sessions", val: fmt(s.sessions), note: `${fmt(s.practice)} practice · ${fmt(s.tests)} tests` },
      { icon: "swords", label: "Multiplayer", val: `${fmt(s.races)} ${s.races === 1 ? "race" : "races"}`, note: s.races ? `${fmt(s.wins)} won · ${fmt(podiums)} podiums` : "Join a race to begin" },
      { icon: "flag", label: "Race Wins", val: fmt(s.wins), note: s.races ? Math.round((s.wins / s.races) * 100) + "% win rate" : "No races yet" },
      { icon: "bolt", label: "Best Race", val: s.raceBest ? s.raceBest + " WPM" : "—", note: "Fastest multiplayer finish" },
    ];
  }

  const THEME_KEY = (id) => (id && id.indexOf("pt-") === 0 && window.TPGameProfiles && TPGameProfiles.layouts[id] ? id : "def");

  /* ---------- rendering ---------- */
  function paint() {
    const mount = document.getElementById("tpProfileMount");
    if (!mount) return;
    const GP = window.TPGameProfiles;
    if (!GP) return; // profile-games.js not loaded yet; DOMContentLoaded paints again
    const full = mount.hasAttribute("data-full"), x = xpInfo(), signed = !!(profile && profile.username);
    const themeId = document.documentElement.getAttribute("data-tt-theme") || "", key = THEME_KEY(themeId);
    const name = signed ? profile.display_name || profile.username : "Guest Typist";
    const photo = signed ? profile.photo_url : "";
    const tl = AV.myTypist ? AV.myTypist() : null;
    let sub = flavour(), warn = false;
    if (signed && tl != null && AV.typistName) sub = flavour() + " · " + AV.typistName(tl) + " typist";
    if (loadError) { sub = loadError; warn = true; } else if (welcome && signed) sub = "Welcome to Frokey!";
    let action = "";
    if (configured() && !(loading && !profile)) {
      if (signed) action = `<button type="button" class="gp-link" data-gp="out">Sign out</button>`;
      else if (user) action = `<button type="button" class="gp-link" data-gp="retry">Try again</button><button type="button" class="gp-link" data-gp="out">Sign out</button>`;
      else action = `<button type="button" class="gp-signin" data-gp="in"${signingIn ? " disabled" : ""}><span class="gp-g">${G_LOGO}</span><span class="gp-st"><b>${signingIn ? "Opening Google…" : "Sign in with Google"}</b></span><span class="gp-arrow" aria-hidden="true">→</span></button>`;
    }
    const pen = signed ? `<button type="button" class="gp-pen" data-gp="edit" aria-label="Edit profile" title="Edit profile"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20l4-1 11-11-3-3L5 16z"/></svg></button>` : "";
    const c = { full, signed, name, sub, warn, action, pen, x, tab, theme: key, typist: tl, emb: (cls) => AV.emblem({ name, photo, typist: signed ? tl : null, level: 0, color: x.rank.color }, cls) };
    if (full) {
      const s = stats(), races = (() => { try { return TNR.state().mp.races || []; } catch (_) { return []; } })();
      c.o = { races: s.races, wins: s.wins, podiums: races.filter((r) => r.place <= 3).length, raceBest: s.raceBest, streak: s.streak };
      c.T = tabModel(s); c.cur = c.T.find((t) => t.id === tab) || c.T[0];
      c.stats = s.avgWpm == null ? null : { avgWpm: s.avgWpm, avgAcc: s.avgAcc, topWpm: Number(s.topWpm.wpm), topAcc: Number(s.topAcc.accuracy), sessions: s.solid };
      c.races = races; c.ach = achModel(s); c.rows = rowsModel(s, races); c.spark = s.spark;
    }
    const fresh = key !== lastKey || full !== lastFull; lastKey = key; lastFull = full;
    const layout = GP.layouts[key];
    mount.innerHTML = `<section class="gp gpx gpx-${key.replace(/^pt-/, "")}${full ? " gp-full" : ""}${fresh ? " fresh" : ""}" data-layout="${key}" aria-label="Your profile">${layout(c)}</section>`;
    if (full && window.TNDist) {
      const list = mount.querySelector("[role=tablist]");
      if (list && c.cur) list.insertAdjacentHTML("afterend", TNDist.card(c.cur.id, c.cur.num, signed));
      if (signed && c.stats) TNDist.publish(c.stats);
    }
    if (focusTab) { focusTab = false; const t = mount.querySelector("[data-gt][aria-selected=true]"); if (t) t.focus(); }
  }
  let lastKey = "";
  document.addEventListener("click", (e) => {
    const t = e.target.closest && e.target.closest("[data-gt]");
    if (t) { tab = t.dataset.gt; focusTab = true; paint(); }
  });
  document.addEventListener("keydown", (e) => {
    const t = e.target.closest && e.target.closest("[data-gt]"); if (!t || !["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return;
    e.preventDefault();
    const i = TABS.findIndex((x) => x.id === tab), n = e.key === "Home" ? 0 : e.key === "End" ? TABS.length - 1 : (i + (e.key === "ArrowRight" ? 1 : -1) + TABS.length) % TABS.length;
    tab = TABS[n].id; focusTab = true; paint();
  });
  new MutationObserver(() => paint()).observe(document.documentElement, { attributes: true, attributeFilter: ["data-tt-theme"] });
  document.addEventListener("click", (e) => {
    const b = e.target.closest && e.target.closest("[data-gp]"); if (!b) return;
    const a = b.dataset.gp;
    if (a === "in") doSignIn(); else if (a === "out") doSignOut(); else if (a === "edit") openEditor(); else if (a === "retry") load();
  });

  /* ---------- sign in / out ---------- */
  const hasLocalProgress = () => { try { return TM.history().length > 0 || (window.TNR && TNR.state().xp > 0); } catch (_) { return false; } };
  async function doSignIn() {
    if (signingIn) return;
    if (hasLocalProgress() && window.TNDialog) {
      const ok = await TNDialog.confirm({
        title: "Sign in with Google", message: "Your progress in this browser is handled when you sign in:",
        points: ["New account: your progress here moves to it", "Existing account: its saved progress replaces what is stored here"],
        confirmLabel: "Continue",
      });
      if (!ok) return;
    }
    signingIn = true; loadError = ""; paint();
    try { await LB.signInWithGoogle(); } catch (e) { loadError = String((e && e.message) || "Google sign-in failed. Try again."); }
    signingIn = false; paint();
  }
  async function doSignOut() {
    const ok = await TNDialog.confirm({
      title: "Sign out?",
      points: ["Your progress stays safe in your account", "This browser's sessions, statistics, XP and achievements are cleared", "Sign in again to bring them back", "Leaderboard and multiplayer will use a guest name"],
      confirmLabel: "Sign out", danger: true,
    });
    if (!ok) return;
    let saved = true;
    try { if (window.FrokeyCloudSync) saved = await FrokeyCloudSync.finalSync(); } catch (_) { saved = false; }
    if (!saved) {
      const go = await TNDialog.confirm({ title: "Latest progress not saved", message: "We couldn't reach your account, so your most recent sessions may be lost if you sign out now.", confirmLabel: "Sign out anyway", cancelLabel: "Stay signed in", danger: true });
      if (!go) return;
    }
    try { await LB.signOut(); } catch (_) {}
    try { if (window.FrokeyCloudSync) FrokeyCloudSync.clearLocalProgress(); } catch (_) {}
    profile = null; user = null; welcome = false;
    window.dispatchEvent(new CustomEvent("tp:profile-saved", { detail: null }));
    location.reload();
  }
  async function doDelete(setMsg) {
    const ok = await TNDialog.confirm({
      title: "Delete your Frokey account?",
      points: ["Your profile, username and leaderboard entries are deleted", "Your saved progress, XP and achievements are deleted", "This browser's progress is cleared", "This cannot be undone"],
      confirmLabel: "Delete account", danger: true, typeToConfirm: "delete",
    });
    if (!ok) return;
    try { await LB.deleteAccount(); } catch (e) { setMsg(String((e && e.message) || "Could not delete your account.")); return; }
    try { if (window.FrokeyCloudSync) FrokeyCloudSync.clearLocalProgress(); } catch (_) {}
    location.reload();
  }

  /* ---------- editor ---------- */
  // Two choices for the picture: the Google photo (when the account has one) or the picture of the typist level.
  function picChooser(gp) {
    const tl = AV.myTypist ? AV.myTypist() : 0, name = AV.typistName ? AV.typistName(tl) : "Beginner";
    const usePhoto = !!(gp && profile.photo_url);
    const opt = (val, on, art, title, sub, off) => `<label class="gp-pic${on ? " on" : ""}${off ? " is-off" : ""}"><input type="radio" name="gpPic" value="${val}"${on ? " checked" : ""}${off ? " disabled" : ""}><span class="gp-pic-i">${art}</span><b>${title}</b><small>${sub}</small></label>`;
    const photoArt = gp ? AV.emblem({ name: profile.display_name, photo: gp }, "") : AV.emblem({ name: profile.display_name }, "");
    return `<fieldset class="gp-pics"><legend>Profile picture</legend><div class="gp-pic-row">` +
      opt("photo", usePhoto, photoArt, "Google photo", gp ? "From your account" : "Not available", !gp) +
      opt("level", !usePhoto, AV.emblem({ name: profile.display_name, typist: tl }, ""), "Level picture", esc(name) + " typist", false) +
      `</div></fieldset>`;
  }
  let modal = null, seq = 0, timer = 0;
  function openEditor() {
    if (!profile) return;
    close();
    const left = profile.changes_remaining != null ? Number(profile.changes_remaining) : null, locked = left === 0;
    let when = "";
    if (locked && profile.next_change_at) { const d = new Date(profile.next_change_at); if (!isNaN(d)) when = d.toLocaleDateString(undefined, { day: "numeric", month: "long" }); }
    const gp = user && user.googlePhoto;
    modal = document.createElement("div");
    modal.className = "tnd-back";
    modal.innerHTML = `<form class="tnd-box gp-edit" role="dialog" aria-modal="true" aria-labelledby="gpT" novalidate>
      <h2 id="gpT">Edit profile</h2>
      <label class="gp-f">Name<input id="gpName" maxlength="40" autocomplete="off" value="${esc(profile.display_name)}"></label>
      <label class="gp-f">Username<div class="gp-un"><span>@</span><input id="gpUser" maxlength="20" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(profile.username)}"${locked ? " disabled" : ""}></div></label>
      <div class="gp-msg" id="gpCheck" aria-live="polite">${locked ? "You can change your username again on " + esc(when || "a later date") + "." : ""}</div>
      <div class="gp-sugg" id="gpSugg"></div>
      ${picChooser(gp)}
      <div class="gp-msg is-warn" id="gpErr" aria-live="assertive"></div>
      <div class="tnd-actions"><button type="button" class="btn danger-btn" id="gpDel" style="margin-right:auto">Delete account</button><button type="button" class="btn btn-secondary" id="gpCancel">Cancel</button><button type="submit" class="btn btn-primary" id="gpSave">Save</button></div></form>`;
    document.body.appendChild(modal);
    const $ = (id) => modal.querySelector("#" + id);
    const chk = $("gpCheck"), sugg = $("gpSugg"), save = $("gpSave"), uIn = $("gpUser");
    let ok = true;
    const setChk = (t, cls) => { chk.textContent = t; chk.className = "gp-msg " + (cls || ""); };
    uIn.addEventListener("input", () => {
      clearTimeout(timer); sugg.innerHTML = ""; const v = uIn.value.trim().toLowerCase(), my = ++seq;
      if (v === profile.username) { ok = true; setChk(""); return; }
      if (!/^[a-z0-9_]{3,20}$/.test(v)) { ok = false; setChk(v.length < 3 ? "At least 3 characters." : "Letters, numbers and underscores only.", "is-warn"); return; }
      ok = false; setChk("Checking…");
      timer = setTimeout(async () => {
        try {
          const r = await LB.checkUsername(v); if (my !== seq) return;
          ok = !!r.available; setChk(r.available ? "Available" : r.message, r.available ? "is-ok" : "is-warn");
          if (!r.available && r.reason === "taken") {
            const list = await LB.suggestUsernames(v, 4); if (my !== seq) return;
            sugg.innerHTML = list.map((n) => `<button type="button" class="gp-chip" data-n="${esc(n)}">@${esc(n)}</button>`).join("");
          }
        } catch (_) { if (my === seq) { ok = true; setChk(""); } }
      }, 300);
    });
    sugg.addEventListener("click", (e) => { const b = e.target.closest("[data-n]"); if (b) { uIn.value = b.dataset.n; uIn.dispatchEvent(new Event("input")); } });
    modal.addEventListener("change", (e) => { if (e.target && e.target.name === "gpPic") modal.querySelectorAll(".gp-pic").forEach((l) => l.classList.toggle("on", !!l.querySelector("input").checked)); });
    $("gpCancel").addEventListener("click", close);
    modal.addEventListener("mousedown", (e) => { if (e.target === modal) close(); });
    modal.addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });
    $("gpDel").addEventListener("click", () => doDelete((m) => ($("gpErr").textContent = m)));
    modal.querySelector("form").addEventListener("submit", async (e) => {
      e.preventDefault();
      if (!ok) return;
      save.disabled = true; $("gpErr").textContent = "";
      try {
        const picEl = modal.querySelector('input[name="gpPic"]:checked'), photoOn = picEl ? picEl.value === "photo" : false;
        await LB.saveProfile({ username: locked ? profile.username : uIn.value, displayName: $("gpName").value, avatarId: 0, photoUrl: photoOn ? (gp || profile.photo_url || null) : null });
        profile = LB.state().profile || profile; close(); paint();
      } catch (er) { $("gpErr").textContent = String((er && er.message) || "Could not save."); save.disabled = false; }
    });
    $("gpName").focus();
  }
  function close() { if (modal) { modal.remove(); modal = null; } }

  const ready = load(); // started last so every constant above is initialised before the first paint
  window.TPProfile = {
    ready, get: () => profile, needsProfile: () => false, open: () => openEditor(), signIn: doSignIn, require: () => Promise.resolve(!!profile),
  };
  document.addEventListener("DOMContentLoaded", paint);
})();
