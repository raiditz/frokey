/* Frokey multiplayer race.
   - Opening the Multiplayer tab searches for a race automatically. There is no room code, host, or start button.
   - The match window is 10 seconds (a full room starts at once). A lone typist keeps waiting and is re-queued once.
     With at least 2 typists a 4-second countdown starts for everyone, then the race begins.
   - The text is a 2-5 line piece of one of the passages in passages.js (line count drawn first: 4 lines most often, then 3, then 5, then 2) (TP_RACE_TEXTS; the room stores only the piece number).
   - Every race has a countdown timer that depends on the passage length (never shorter than 1:40). The race ends
     when the timer reaches zero, or earlier when every typist still connected has finished.
   - A typist who closes the tab, refreshes or loses the connection is marked offline: other racers see that lane fade.
     That typist is never put back into the same race; opening Multiplayer again finds a new race.
   - A typist who finishes sees their stats immediately, even while others are still racing.
   Rooms live in Firebase Realtime Database under /rooms (see firebase/database.rules.json). */
(() => {
  const $ = (id) => document.getElementById(id);
  const cfg = window.FROKEY_FIREBASE_CONFIG || {};
  const PASSAGES = window.TP_RACE_TEXTS || window.TP_PASSAGES || []; // 2-6 line pieces of the passages (see passages.js)
  const NEED = 5; // maximum players in one race
  const MIN_PLAYERS = 2; // start with at least two players
  const MATCH_WINDOW_MS = 10000; // search for players for 10 seconds
  const COUNTDOWN_MS = 4000; // countdown once the room is full or the matching window ends
  const FULL_MIN_MS = 2000; // a full room may start this soon after it was created (rules require 1.5 s)
  const LONE_MS = 27000; // a lone typist waits this long in one room (rules stop joins at 30 s)
  const MAX_ROUNDS = 2; // lone rooms tried before asking the typist to search again
  const FIND_LIMIT_MS = 35000; // give up finding/creating a room after this long
  const MIN_RACE_SECONDS = 100; // shortest race timer (1:40)
  const SETTLE_MS = 1000;
  const HEARTBEAT_MS = 3000; // every connected racer writes a "seen" time this often once the countdown starts
  const STALE_MS = 15000; // a racer not seen for this long (dead connection, closed laptop) counts as disconnected // after the timer ends, wait this long for last results before freezing the table
  // Timer length depends on the passage length: about 28 WPM worth of time, rounded up to 10 s, never below 1:40.
  const raceSeconds = (text) =>
    Math.max(
      MIN_RACE_SECONDS,
      Math.ceil(((String(text || "").length / 5 / 28) * 60) / 10) * 10,
    );
  const fmtClock = (secs) =>
    Math.floor(secs / 60) + ":" + String(secs % 60).padStart(2, "0");
  const ordinal = (n) => {
    const sfx = ["th", "st", "nd", "rd"],
      v = n % 100;
    return n + (sfx[(v - 20) % 10] || sfx[v] || sfx[0]);
  };
  const COLORS = [
    "#ff5d73",
    "#4dabf7",
    "#ffd43b",
    "#a3e635",
    "#c084fc",
    "#ff922b",
  ];

  let db = null,
    auth = null,
    uid = null,
    offset = 0;
  let active = false; // Multiplayer tab is open
  let ticket = 0, // bumped by every new search, cancel and stop: older async work sees it is stale
    searching = 0, // ticket of the search loop now running (0 = none)
    moving = false, // a merge into another room is in progress
    rounds = 0,
    stage = "connect",
    connecting = null;
  let roomId = null,
    roomRef = null,
    room = null;
  let tickTimer = null,
    scanTimer = null,
    connHandler = null,
    startTried = 0,
    timeoutHandling = false,
    armedRoom = null, // room whose "mark me offline on disconnect" handler is registered
    connRef = null,
    wasConnected = false,
    lostInLobby = false;
  let race = null; // per-race local state, built when the countdown begins
  let frozen = null; // final results once the race is over
  let lastLobbySec = 0;
  let lastResultsSig = ""; // avoids re-drawing the results table when nothing changed

  const serverNow = () => Date.now() + offset;
  const esc = (s) =>
    String(s ?? "").replace(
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
  const count = (r) => Object.keys((r && r.players) || {}).length;
  const configured = () =>
    !!(
      cfg.apiKey &&
      cfg.databaseURL &&
      cfg.projectId &&
      cfg.appId &&
      window.firebase &&
      firebase.database
    );

  /* ---------- who am I ---------- */
  // Racers appear as a photo (when they have one) or an emblem with their level badge. Never blank.
  const avaHtml = (p) => TPAvatars.emblem({ name: p && (p.name || p.id), photo: p && p.photo, level: p && TPAvatars.parse(p.avatar), typist: p && p.tl != null ? Number(p.tl) : null }, "");
  // Typist level (0 Beginner … 6 Elite) from the best speed on this device; it picks the level picture when a racer has no photo.
  const myTypist = () => { try { return window.TPAvatars && TPAvatars.myTypist ? TPAvatars.myTypist() : null; } catch (_) { return null; } };
  const myLevel = () => { try { return window.TNR ? TNR.level().level : 1; } catch (_) { return 1; } };
  function currentProfile() {
    let p = null;
    try {
      p = window.TPProfile && TPProfile.get();
    } catch (_) {}
    if (!p || !p.username) {
      // Profile still loading but the browser remembers the signed-in account: use the cached copy, never a random avatar.
      try {
        const c = window.TPLeaderboard && TPLeaderboard.cachedProfile && TPLeaderboard.cachedProfile();
        if (c && c.username) p = c;
      } catch (_) {}
    }
    return p && p.username ? p : null;
  }
  function myRecord() {
    let name = "",
      avatar = "",
      photo = "";
    // The saved Supabase profile (username + uploaded/Google photo or chosen avatar) is the identity for racing.
    const profile = currentProfile();
    if (profile) {
      name = String(profile.username).trim();
      avatar = TPAvatars.token(myLevel());
      photo = TPAvatars.safeUrl(profile.photo_url) || "";
      if (photo.length > 500) photo = "";
    }
    if (!name) {
      // Not signed in: a stable guest identity (same name and picture every race on this browser).
      let g = null;
      try {
        g = JSON.parse(localStorage.getItem("typepilotRaceGuest") || "null");
      } catch (_) {}
      if (!g || !g.name) {
        const n = String(Math.floor(1000 + Math.random() * 9000));
        g = {
          name: (g && g.name) || "Typist " + n,
        };
        try {
          localStorage.setItem("typepilotRaceGuest", JSON.stringify(g));
        } catch (_) {}
      }
      name = g.name;
      avatar = TPAvatars.token(myLevel());
    }
    const rec = {
      name: String(name).slice(0, 24),
      avatar,
      progress: 0,
      wpm: 0,
      accuracy: 100,
      finished: false,
      online: true,
      joinedAt: firebase.database.ServerValue.TIMESTAMP,
    };
    if (photo) rec.photo = photo;
    const tl = myTypist();
    if (tl != null) rec.tl = tl;
    return rec;
  }

  /* ---------- connection ---------- */
  const sleep = (ms) => new Promise((res) => setTimeout(res, ms));
  // One shared connection attempt, started as soon as the page opens so that a search does not wait for it.
  function connect() {
    if (!connecting)
      connecting = openService().catch((e) => {
        connecting = null;
        throw e;
      });
    return connecting;
  }
  async function openService() {
    if (!configured()) throw new Error("not-configured");
    if (!firebase.apps.length) firebase.initializeApp(cfg);
    auth = firebase.auth();
    db = firebase.database();
    // Kept up to date: read once before the socket is open it is 0, and a wrong device clock then hides every open room.
    db.ref(".info/serverTimeOffset").on("value", (s) => (offset = s.val() || 0));
    // Each browser tab is its own guest racer. With the default (shared) storage, two tabs of one browser are the SAME Firebase user,
    // and the room rules (one slot per user, one new room per user every 15 s) then refuse the second tab.
    try { await auth.setPersistence(firebase.auth.Auth.Persistence.SESSION); } catch (_) {}
    // Wait for Firebase to restore any saved session first, so a signed-in account is never replaced by a guest.
    let user = await new Promise((res) => {
      const off = auth.onAuthStateChanged((u) => {
        off();
        res(u);
      });
    });
    if (!user) user = (await auth.signInAnonymously()).user;
    uid = user.uid;
  }
  // Resolves once the realtime socket is really open.
  function waitOnline(ms) {
    return new Promise((res, rej) => {
      const ref = db.ref(".info/connected");
      let t = null;
      const on = (s) => {
        if (s.val() !== true) return;
        clearTimeout(t);
        setTimeout(() => ref.off("value", on), 0);
        res();
      };
      t = setTimeout(() => {
        ref.off("value", on);
        rej(new Error("offline"));
      }, ms);
      ref.on("value", on);
    });
  }
  // No step may hang for ever. A room that arrives after we stopped waiting for it is left again.
  function within(promise, ms) {
    return new Promise((res, rej) => {
      let late = false;
      const t = setTimeout(() => {
        late = true;
        rej(new Error("timeout"));
      }, ms);
      promise.then(
        (v) => {
          clearTimeout(t);
          if (!late) res(v);
          else if (v && v.id) dropRoom(v);
        },
        (e) => {
          clearTimeout(t);
          rej(e);
        },
      );
    });
  }

  /* ---------- matchmaking ----------
     Rooms live under /rooms and can be read only by the typists inside them. Matchmaking never scans rooms: it reads a
     small public lobby index, split into LOBBY_SHARDS shards (/lobby/<shard>/<roomId> holds just the creation time, whether
     the room is open and whether it is full). A search reads every shard (at most LOBBY_READ entries each), skips stale or
     full rooms and joins the OLDEST one with a free slot, so a crowd converges on a few rooms instead of hundreds.
     The 5 slots of a room (/rooms/<id>/slots/0..4) are enforced by the database rules, so a room can never overfill. */
  const LOBBY_SHARDS = 8; // keep in step with the regex in firebase/database.rules.json
  const LOBBY_READ = 10; // entries read per shard per search
  const LOBBY_FRESH_MS = 25000; // joinable window: the rules refuse joins 30 s after creation, so stop offering rooms a little earlier
  const shardPath = (sh, id) => "lobby/" + sh + "/" + id;
  const badRooms = new Set(); // rooms this tab refused (their text does not match the passage)
  let myShard = null,
    rescans = 0,
    janitorDone = false;
  const rnd = (n) => Math.floor(Math.random() * n);
  async function openRooms() {
    const now = serverNow();
    const shards = Array.from({ length: LOBBY_SHARDS }, (_, i) => i);
    const lists = await Promise.all(
      shards.map((sh) =>
        db
          .ref("lobby/" + sh)
          .orderByChild("open")
          .equalTo(true)
          .limitToLast(LOBBY_READ) // newest entries: old or abandoned ones can never push fresh rooms out of view
          .once("value")
          .then((snap) => {
            const out = [];
            snap.forEach((ch) => {
              const r = ch.val() || {};
              out.push({ id: ch.key, shard: sh, createdAt: r.createdAt || 0, full: r.full === true });
            });
            return out;
          })
          .catch(() => []),
      ),
    );
    const all = [].concat(...lists);
    // abandoned entries: tidy them (the rules allow anyone to remove an open entry older than a minute)
    all.filter((r) => now - r.createdAt > 60000).slice(0, 3).forEach((r) => cleanRoom(r.shard, r.id));
    return all.filter((r) => now - r.createdAt <= LOBBY_FRESH_MS && !r.full && !badRooms.has(r.id));
  }
  function cleanRoom(shard, id) {
    db.ref(shardPath(shard, id)).remove().catch(() => {});
    db.ref("rooms/" + id).remove().catch(() => {});
  }
  // Once per visit: remove a few hour-old rooms nobody cleaned up (closed tab, dead connection).
  async function janitor() {
    if (janitorDone || !db) return;
    janitorDone = true;
    try {
      const sh = rnd(LOBBY_SHARDS), cutoff = serverNow() - 3600000;
      const snap = await db.ref("lobby/" + sh).orderByChild("createdAt").endAt(cutoff).limitToFirst(5).once("value");
      snap.forEach((ch) => cleanRoom(sh, ch.key));
    } catch (_) {}
  }
  // If the database refuses a record that carries a photo link, join again with the level picture only.
  const withoutPhoto = (rec) => { const r = { ...rec }; delete r.photo; delete r.tl; return r; };
  const denied = (e) => /permission[_ ]denied/i.test(String((e && (e.code || e.message)) || e));
  // Take the first free slot (0..4, in order). Returns the slot name, or null when the room is full.
  async function claimSlot(id) {
    for (let i = 0; i < NEED; i++) {
      try {
        await db.ref("rooms/" + id + "/slots/" + i).set(uid);
        db.ref("rooms/" + id + "/slots/" + i).onDisconnect().remove();
        return String(i);
      } catch (e) {
        if (!denied(e)) throw e; // taken, out of order or the race already started: try the next one
      }
    }
    return null;
  }
  const freeSlot = (id, slot) => db.ref("rooms/" + id + "/slots/" + slot).remove().catch(() => {});
  async function writeMe(id, slot) {
    const rec = { ...myRecord(), slot };
    const ref = db.ref("rooms/" + id + "/players/" + uid);
    try {
      await ref.set(rec);
    } catch (e) {
      if (!(rec.photo || rec.tl != null) || !denied(e)) throw e;
      await ref.set(withoutPhoto(rec));
    }
    ref.onDisconnect().remove();
  }
  async function joinRoom(r) {
    const slot = await claimSlot(r.id);
    if (slot == null) throw new Error("room-full");
    try {
      await writeMe(r.id, slot);
    } catch (e) {
      await freeSlot(r.id, slot);
      throw e;
    }
    // a full room leaves the open list at once, so searchers never have to skip it
    if (slot === String(NEED - 1)) db.ref(shardPath(r.shard, r.id)).update({ full: true, open: false }).catch(() => {});
    return { id: r.id, shard: r.shard };
  }
  // A different passage every race: numbers used recently in this browser are skipped (see TP_nextPassages in passages.js).
  const pickPassage = () =>
    window.TP_nextPassages
      ? window.TP_nextPassages("race", 1)[0]
      : Math.floor(Math.random() * PASSAGES.length);
  async function createRoom() {
    const ref = db.ref("rooms").push(),
      id = ref.key,
      textId = pickPassage(),
      text = String((PASSAGES[textId] || PASSAGES[0] || { text: "" }).text);
    // One atomic update: the room and a fresh owner stamp (the rules allow one new room per user every 15 seconds).
    try {
      await db.ref().update({
        ["rooms/" + id]: {
          createdAt: firebase.database.ServerValue.TIMESTAMP,
          textId,
          textLen: text.length,
          maxMs: raceSeconds(text) * 1000,
          owner: uid,
        },
        ["owners/" + uid]: firebase.database.ServerValue.TIMESTAMP,
      });
    } catch (e) {
      throw denied(e) ? new Error("room-throttled") : e;
    }
    let sh;
    const slot = await claimSlot(id);
    if (slot == null) throw new Error("room-full");
    try {
      await writeMe(id, slot);
      const created = (await ref.child("createdAt").once("value")).val();
      sh = rnd(LOBBY_SHARDS);
      await db.ref(shardPath(sh, id)).set({ createdAt: created, open: true });
      // if the creator vanishes while the lobby is still open, the listing disappears with them
      db.ref(shardPath(sh, id)).onDisconnect().remove();
    } catch (e) {
      await ref.remove().catch(() => {});
      throw e;
    }
    return { id, shard: sh };
  }
  // Join the oldest open room that is older than `mine` (or any open room when mine is null). Candidates are tried in age order,
  // with a little jitter so a crowd arriving together does not all pile onto the same room.
  async function joinBest(mine, skipId) {
    const rooms = await openRooms();
    const cands = rooms.filter((r) => r.id !== skipId && (!mine || r.id !== mine.id) &&
      (!mine || r.createdAt < mine.createdAt || (r.createdAt === mine.createdAt && r.id < mine.id)));
    cands.sort((a, b) => a.createdAt + rnd(1500) - (b.createdAt + rnd(1500)));
    for (const r of cands.slice(0, 6)) {
      try {
        return await joinRoom(r);
      } catch (_) {
        /* full, closed or already started: try the next */
      }
    }
    return null;
  }

  // A previous race this browser was in (left open by a refresh, closed tab or lost connection) is never rejoined.
  // Make sure the other racers see this typist as gone, then forget the room.
  async function abandonStale() {
    let saved = "";
    try {
      saved = localStorage.getItem("typepilotActiveRaceRoom") || "";
      localStorage.removeItem("typepilotActiveRaceRoom");
      sessionStorage.removeItem("typepilotRaceDraft");
    } catch (_) {}
    if (!saved || !db || !uid) return "";
    try {
      const snap = await db.ref("rooms/" + saved + "/players/" + uid).once("value");
      if (!snap.exists()) return saved;
      const room0 = (await db.ref("rooms/" + saved + "/startAt").once("value")).val();
      const me = snap.val() || {};
      if (!room0) await removeFrom(saved); // still a lobby: just leave it
      else if (!me.finished)
        await db.ref("rooms/" + saved + "/players/" + uid).update({
          online: false,
          leftAt: firebase.database.ServerValue.TIMESTAMP,
        });
      else await db.ref("rooms/" + saved + "/players/" + uid).update({ online: false });
    } catch (_) {}
    return saved;
  }
  // The profile gives the racer their name and picture. Never hold the queue for a slow profile request.
  async function profileSoon() {
    if (!window.TPProfile || currentProfile()) return;
    try {
      await Promise.race([TPProfile.ready, sleep(2500)]);
    } catch (_) {}
  }
  // Problems that retrying cannot fix (project set-up, rules not published).
  const fatal = (e) =>
    /not-configured|operation-not-allowed|admin-restricted|configuration-not-found|api-key|invalid-api-key|permission[_ ]denied/i.test(
      String((e && e.code) || "") + " " + String((e && e.message) || ""),
    );
  async function search() {
    if (searching || roomId || !active) return;
    const my = (searching = ++ticket);
    const live = () => my === ticket && active;
    frozen = null;
    race = null;
    stage = "connect";
    setPhase("searching");
    say("");
    paintGrid();
    const until = Date.now() + FIND_LIMIT_MS;
    let failures = 0,
      old = null;
    while (live()) {
      try {
        await within(connect(), 12000);
        await waitOnline(10000);
        await profileSoon();
        if (!live()) break;
        if (old === null) old = await within(abandonStale(), 4000).catch(() => ""); // never resume the race this browser disconnected from
        janitor();
        stage = "find";
        paintGrid();
        let hit = await within(joinBest(null, old), 9000);
        if (!hit && live()) hit = await within(createRoom(), 9000);
        if (!live()) {
          if (hit) dropRoom(hit);
          break;
        }
        searching = 0; // before attach: the room listener may need to search again at once
        attach(hit);
        break;
      } catch (e) {
        if (!live()) break;
        const m = (e && e.message) || "";
        // "throttled" = this user opened a room under 15 s ago: keep looking for open rooms until a new one is allowed
        const wait = m === "room-throttled";
        if (fatal(e) || Date.now() > until || (!wait && ++failures >= 4)) {
          fail(e);
          break;
        }
        say(wait ? "" : "Connection is slow. Trying again…");
        await sleep(wait ? 1500 + rnd(1000) : 500 * 2 ** failures + rnd(700));
        if (live()) say("");
      }
    }
    if (searching === my) searching = 0;
  }
  // Leave a room that was joined by a search nobody is waiting for any more.
  function dropRoom(hit) {
    if (!hit || hit.id === roomId) return;
    badRooms.add(hit.id);
    db.ref("rooms/" + hit.id + "/players/" + uid).onDisconnect().cancel().catch(() => {});
    removeFrom(hit.id, hit.shard);
  }
  function attach(hit) {
    detach();
    roomId = hit.id;
    myShard = hit.shard;
    stage = "wait";
    timeoutHandling = false;
    armedRoom = null;
    startTried = 0;
    try {
      localStorage.setItem("typepilotActiveRaceRoom", roomId);
    } catch (_) {}
    roomRef = db.ref("rooms/" + roomId);
    roomRef.on("value", onRoom, lost);
    watchConnection();
    if (!tickTimer) tickTimer = setInterval(frame, 100);
    rescans = 0;
    planRescan();
  }
  // The server stopped letting us read the room (our record was removed after a network blip): queue again.
  function lost(e) {
    if (!active) return;
    if ((room && room.startAt) || ++rounds > MAX_ROUNDS + 1) return fail(e);
    leaveRoom().catch(() => {});
    search();
  }
  // Look for an older room soon after joining, then less and less often, so two lone typists merge quickly.
  function planRescan() {
    clearTimeout(scanTimer);
    if (rescans >= 6) return;
    scanTimer = setTimeout(rescan, [1000, 1800, 2500, 4000, 5000, 6000][rescans] + rnd(700));
  }

  // Detect a lost connection while racing. The server marks the typist offline (onDisconnect), and this tab
  // locks the race for them: they are never put back into it, even if the connection returns.
  function watchConnection() {
    if (connRef) return;
    connRef = db.ref(".info/connected");
    connHandler = connRef.on("value", (snap) => {
      const up = snap.val() === true;
      if (up) {
        if (wasConnected && race && race.out && roomId) markOffline(roomId);
        if (wasConnected && lostInLobby && active) {
          lostInLobby = false;
          leaveRoom().catch(() => {});
          search();
        }
        wasConnected = true;
        return;
      }
      if (!wasConnected) return;
      if (room && room.startAt) {
        if (race && !race.finished && !isOver() && !race.out) {
          race.out = true;
          $("raceInput").disabled = true;
          paint();
        }
      } else lostInLobby = true;
    });
  }
  function markOffline(id) {
    db.ref("rooms/" + id + "/players/" + uid)
      .once("value")
      .then((s2) => {
        if (s2.exists() && !(s2.val() || {}).finished)
          return s2.ref.update({
            online: false,
            leftAt: firebase.database.ServerValue.TIMESTAMP,
          });
      })
      .catch(() => {});
  }
  // Once the race has started, a closed tab / refresh / dropped connection marks this typist offline for everyone.
  function armRace(r) {
    if (armedRoom === roomId || !r.players || !r.players[uid]) return;
    armedRoom = roomId;
    const mySlot = r.players[uid].slot;
    if (mySlot != null) db.ref("rooms/" + roomId + "/slots/" + mySlot).onDisconnect().cancel().catch(() => {});
    if (myShard != null) db.ref(shardPath(myShard, roomId)).onDisconnect().cancel().catch(() => {});
    const me = db.ref("rooms/" + roomId + "/players/" + uid);
    me.onDisconnect()
      .cancel()
      .then(() =>
        me.onDisconnect().update({
          online: false,
          leftAt: firebase.database.ServerValue.TIMESTAMP,
        }),
      )
      .catch(() => {});
  }
  function detach() {
    if (roomRef) {
      roomRef.off();
    }
    clearTimeout(scanTimer);
    scanTimer = null;
    roomRef = null;
  }
  // Only a typist who is still alone moves (moving a group would split it), and only to an older room.
  async function rescan() {
    if (!active || !room || room.startAt || !roomId) return;
    if (moving || count(room) !== 1) return planRescan();
    rescans++;
    moving = true;
    const my = ticket,
      old = roomId,
      oldShard = myShard;
    try {
      const next = await within(joinBest({ id: old, createdAt: room.createdAt || 0 }), 8000);
      if (next) {
        if (my === ticket && active && roomId === old && room && !room.startAt && count(room) === 1) {
          db.ref("rooms/" + old + "/players/" + uid).onDisconnect().cancel();
          detach();
          room = null;
          roomId = null;
          removeFrom(old, oldShard);
          attach(next);
          return;
        }
        dropRoom(next);
      }
    } catch (_) {
    } finally {
      moving = false;
    }
    if (roomId === old) planRescan();
  }
  // Leave a room. When nobody else is still connected the whole room (and its lobby listing) is deleted, otherwise just this typist.
  async function removeFrom(id, shard = myShard) {
    try {
      const snap = await db.ref("rooms/" + id + "/players").once("value");
      if (!snap.hasChild(uid)) return;
      const mine = snap.child(uid).val() || {};
      let others = 0;
      snap.forEach((ch) => {
        if (ch.key !== uid && (ch.val() || {}).online !== false) others++;
      });
      const justMe = async () => {
        await db.ref("rooms/" + id + "/players/" + uid).remove();
        if (mine.slot != null) await freeSlot(id, mine.slot);
      };
      if (others) await justMe();
      else {
        if (shard != null) await db.ref(shardPath(shard, id)).remove().catch(() => {});
        // only the owner may delete a waiting room: anyone else removes their own record, so no ghost racer stays behind
        await db.ref("rooms/" + id).remove().catch(justMe);
      }
    } catch (_) {}
  }
  // Screen state is cleared before the first await, so the caller can start a new search straight away.
  async function leaveRoom(idOverride, keepRoomRecord = false) {
    const id = idOverride || roomId;
    detach();
    roomId = null;
    room = null;
    race = null;
    armedRoom = null;
    if (tickTimer) {
      clearInterval(tickTimer);
      tickTimer = null;
    }
    if (connRef) {
      connRef.off("value", connHandler);
      connRef = null;
    }
    wasConnected = false;
    lostInLobby = false;
    try {
      localStorage.removeItem("typepilotActiveRaceRoom");
      sessionStorage.removeItem("typepilotRaceDraft");
    } catch (_) {}
    if (id && db && uid) {
      badRooms.add(id);
      db.ref("rooms/" + id + "/players/" + uid)
        .onDisconnect()
        .cancel();
      if (!keepRoomRecord) await removeFrom(id);
      else
        // a finished typist leaves while others still race: keep the result, just stop counting them as connected
        db.ref("rooms/" + id + "/players/" + uid)
          .update({ online: false })
          .catch(() => {});
    }
  }

  /* ---------- room updates ---------- */
  function onRoom(snap) {
    const r = snap.val();
    if (!r) {
      // the room disappeared: search again
      if (active && !frozen) {
        detach();
        roomId = null;
        room = null;
        race = null;
        search();
      }
      return;
    }
    // The passage, its length and the timer are fixed by whoever created the room. Every joiner checks them against its own copy
    // of the passage, so a tampered room (short text, long timer) is never raced in.
    const pass = PASSAGES[r.textId];
    if (!pass || r.textLen !== pass.text.length || r.maxMs !== raceSeconds(pass.text) * 1000) {
      badRooms.add(roomId);
      const bad = roomId;
      detach();
      roomId = null; room = null; race = null;
      leaveRoom(bad).catch(() => {});
      search();
      return;
    }
    room = r;
    // Start once two or more typists have had the 10-second window, or at once when all five seats are taken.
    // A lone typist keeps waiting, then is queued into a fresh room before this one stops accepting joins.
    if (!r.startAt && r.createdAt && !timeoutHandling) {
      const age = serverNow() - r.createdAt,
        n = count(r);
      const due = (n >= NEED && age >= FULL_MIN_MS) || (n >= MIN_PLAYERS && age >= MATCH_WINDOW_MS);
      if (due && Date.now() - startTried > 1500) {
        startTried = Date.now();
        rounds = 0;
        // transaction: when several players start the room at the same moment, the first start time wins.
        // applyLocally=false: nothing is drawn until the server has accepted the start.
        roomRef
          .child("startAt")
          .transaction((cur) => cur || serverNow() + COUNTDOWN_MS, undefined, false)
          .then(() => myShard != null && db.ref(shardPath(myShard, roomId) + "/open").set(false))
          .catch(() => {});
      } else if (n < MIN_PLAYERS && age >= LONE_MS) {
        timeoutHandling = true;
        leaveRoom().catch(() => {});
        if (!active) return;
        if (++rounds < MAX_ROUNDS) search();
        else {
          rounds = 0;
          setPhase("idle");
          say("Nobody else is queuing right now. Select Find a race to look again.");
        }
        return;
      }
    }
    if (r.startAt) {
      armRace(r);
      if (!race) buildRace();
    }
    paint();
  }

  /* ---------- phases ---------- */
  function phaseNow() {
    if (frozen) return "done";
    if (!room || !room.startAt) return "searching";
    const now = serverNow();
    if (now < room.startAt) return "countdown";
    return isOver() ? "done" : "racing";
  }
  const players = () =>
    Object.entries((room && room.players) || {}).map(([id, p]) => ({
      id,
      ...p,
    }));
  // Disconnected = marked offline by the server, or silent for STALE_MS (heartbeat stopped: dead connection, closed lid).
  const isStale = (p) =>
    !!(room && room.startAt && p.seen && p.id !== uid && serverNow() - p.seen > STALE_MS && serverNow() > room.startAt + STALE_MS);
  const isGone = (p) => !p.finished && (p.online === false || isStale(p));
  function endAt() {
    const p = room && PASSAGES[room.textId];
    return room.startAt + raceSeconds(p ? p.text : "") * 1000;
  }
  function isOver() {
    if (frozen) return true;
    if (!room || !room.startAt) return false;
    const ps = players();
    if (!ps.length) return false;
    if (serverNow() >= endAt()) return true; // the timer ended: the race is complete
    // everybody still connected has finished
    const live = ps.filter((p) => p.finished || !isGone(p));
    return live.length > 0 && live.every((p) => p.finished);
  }
  function standings() {
    const done = players()
      .filter((p) => p.finished)
      .sort((a, b) => (a.finishAt || 0) - (b.finishAt || 0) || b.wpm - a.wpm);
    const rest = players()
      .filter((p) => !p.finished)
      .sort((a, b) => (b.progress || 0) - (a.progress || 0));
    return [...done, ...rest];
  }

  /* ---------- the race ---------- */
  function buildRace() {
    const p = PASSAGES[room.textId] || PASSAGES[0];
    const order = players().sort(
      (a, b) => (a.joinedAt || 0) - (b.joinedAt || 0) || (a.id < b.id ? -1 : 1),
    );
    race = {
      text: p.text,
      book: p.book,
      author: p.author,
      ids: order.map((x) => x.id),
      total: 0,
      errors: 0,
      prevLen: 0,
      finished: false,
      out: false, // this typist lost the connection and can no longer take part
      last: null,
      lastPub: 0,
      pubTimer: null,
      started: false,
    };
    $("mpTrack").innerHTML = order
      .map(
        (pl, i) => `
      <div class="mp-lane${pl.id === uid ? " is-me" : ""}" data-id="${esc(pl.id)}" style="--c:${COLORS[i % COLORS.length]};--p:0">
        <div class="mp-who"><span class="mp-ava">${avaHtml(pl)}</span><span class="mp-name"><b>${esc(pl.name || "Typist")}${pl.id === uid ? " (you)" : ""}</b><small class="mp-lane-wpm">0 WPM</small></span></div>
        <div class="mp-road"><span class="mp-rank" hidden></span><div class="mp-car">${CAR}</div><i class="mp-flag" aria-hidden="true"></i></div>
      </div>`,
      )
      .join("");
    TNType.reset($("raceText"));
    TNType.render($("raceText"), race.text, "", true);
    TNType.caretState($("raceText"), "idle");
    $("mpBook").textContent = `From ${race.book}, by ${race.author}`;
    const input = $("raceInput");
    input.value = "";
    input.disabled = true;
    $("raceWpm").textContent = "0";
    $("raceAccuracy").textContent = "100%";
    $("raceProgress").textContent = "0%";
    $("mpResults").innerHTML = "";
    lastResultsSig = "";
    // A refresh never restores an unfinished race: nothing is read back from storage here.
    try {
      sessionStorage.removeItem("typepilotRaceDraft");
    } catch (_) {}
  }
  function frame() {
    // runs 10x per second while in a room
    if (!room) return;
    if (!room.startAt) {
      // Lobby: the 10-second matchmaking window ends by time, not by a database change, so re-check once a second.
      const sec = Math.floor(serverNow() / 1000);
      if (sec !== lastLobbySec) {
        lastLobbySec = sec;
        onRoom({ val: () => room });
      }
      return;
    }
    const ph = phaseNow();
    if (ph === "done" && !frozen && room.startAt) {
      // let the last results from other racers arrive, then freeze the table
      if (race && !race.flushed) {
        race.flushed = true;
        flushMine();
      }
      const everyoneDone = players().every((p) => p.finished || isGone(p));
      if (everyoneDone || serverNow() >= endAt() + SETTLE_MS) {
        frozen = standings();
        paint();
        return;
      }
    }
    // heartbeat: lets everyone else notice a dead connection quickly (the server alone can take a minute)
    if (race && roomRef && !race.out && !race.finished && Date.now() - (race.hb || 0) > HEARTBEAT_MS) {
      race.hb = Date.now();
      roomRef.child("players/" + uid + "/seen").set(firebase.database.ServerValue.TIMESTAMP).catch(() => {});
    }
    if (ph === "countdown") {
      const left = Math.max(0, Math.ceil((room.startAt - serverNow()) / 1000));
      $("mpTrackWrap").classList.add("is-counting");
      $("mpCountdown").innerHTML = `<b>${left}</b><small>Race starts in</small>`;
      $("mpClock").innerHTML = "";
    } else if (ph === "racing") {
      $("mpTrackWrap").classList.remove("is-counting");
      $("mpCountdown").innerHTML = "";
      if (race && !race.started) {
        race.started = true;
        const input = $("raceInput");
        if (!race.finished && !race.out) {
          input.disabled = false;
          input.focus({ preventScroll: true });
        }
        setPhase("racing");
      }
      const left = Math.max(0, Math.ceil((endAt() - serverNow()) / 1000));
      const mine = race && race.finished;
      $("mpClock").classList.toggle("is-low", left <= 10);
      $("mpClock").innerHTML = mine
        ? `<b>${fmtClock(left)}</b><small>Finished · race ends when the timer hits 0:00</small>`
        : race && race.out
          ? `<b>${fmtClock(left)}</b><small>Disconnected · you are out of this race</small>`
          : `<b>${fmtClock(left)}</b><small>time left</small>`;
    } else if (ph === "done") {
      $("mpClock").classList.remove("is-low");
      $("mpTrackWrap").classList.remove("is-counting");
      $("mpCountdown").innerHTML = "";
      $("mpClock").innerHTML = `<b>0:00</b><small>Race over</small>`;
    }
    if (ph !== uiPhase) paint();
  }
  // send the latest typing stats once more when the timer ends, so the final table is accurate
  function flushMine() {
    if (!race || race.finished || race.out || !roomRef || !race.last) return;
    if (race.pubTimer) {
      clearTimeout(race.pubTimer);
      race.pubTimer = null;
    }
    roomRef.child("players/" + uid).update(race.last).catch(() => {});
  }

  /* ---------- typing ---------- */
  function prefixLen(val) {
    let k = 0;
    const t = race.text;
    while (k < val.length && k < t.length && val[k] === t[k]) k++;
    return k;
  }
  const MAX_AHEAD = 8;
  function onInput() {
    if (!race || race.out || phaseNow() !== "racing" || race.finished) return;
    const input = $("raceInput");
    let val = input.value;
    if (val.length > race.text.length) val = val.slice(0, race.text.length);
    // Error handling: you can correct mistakes with Backspace, but cannot run on far past the first wrong letter.
    const firstWrong = prefixLen(val);
    let wrongNow = val.length > firstWrong && val.length > race.prevLen && val[val.length - 1] !== race.text[val.length - 1];
    if (val.length - firstWrong > MAX_AHEAD) {
      val = val.slice(0, firstWrong + MAX_AHEAD);
      wrongNow = true;
    }
    if (input.value !== val) input.value = val;
    for (let i = race.prevLen; i < val.length; i++) {
      race.total++;
      if (val[i] !== race.text[i]) race.errors++;
    }
    race.prevLen = val.length;
    const k = prefixLen(val),
      progress = Math.round((k / race.text.length) * 1000) / 10;
    const mins = Math.max(0.0005, (serverNow() - room.startAt) / 60000);
    const wpm = Math.min(260, Math.round(k / 5 / mins)),
      acc = race.total
        ? Math.round(((race.total - race.errors) / race.total) * 100)
        : 100;
    TNType.render($("raceText"), race.text, val, true);
    TNType.caretState($("raceText"), wrongNow ? "error" : "active");
    $("raceWpm").textContent = wpm;
    $("raceAccuracy").textContent = acc + "%";
    $("raceProgress").textContent = Math.floor(progress) + "%";
    const me = {
      progress,
      wpm,
      accuracy: acc,
      errors: race.errors,
      typedChars: race.total,
    };
    race.last = me;
    if (k === race.text.length) {
      race.finished = true;
      input.disabled = true;
      race.last = null;
      publish(
        {
          ...me,
          progress: 100,
          finished: true,
          finishAt: firebase.database.ServerValue.TIMESTAMP,
        },
        true,
      );
    } else publish(me, false);
  }
  function publish(data, now) {
    // at most ~8 updates per second. The race/room/uid are captured here so a send that fires after the player
    // left (race = null) still delivers the final result instead of throwing.
    const rc = race, rr = roomRef, myUid = uid;
    if (!rc) return;
    const send = () => {
      rc.lastPub = Date.now();
      rc.pubTimer = null;
      if (!rr) return;
      // The final "finished" write decides the result for everyone: retry it a few times on a network blip.
      const tries = data.finished ? 4 : 1;
      const attempt = (n) =>
        rr.child("players/" + myUid).update(data).catch(() => { if (n + 1 < tries) setTimeout(() => attempt(n + 1), 500 * (n + 1)); });
      attempt(0);
    };
    if (rc.pubTimer) clearTimeout(rc.pubTimer);
    const wait = now ? 0 : Math.max(0, 120 - (Date.now() - (rc.lastPub || 0)));
    rc.pubTimer = setTimeout(send, wait);
    if (data.finished && roomId) {
      // A finisher keeps their result if they close the tab; they are just no longer counted as connected.
      const me = db.ref("rooms/" + roomId + "/players/" + uid);
      me.onDisconnect()
        .cancel()
        .then(() => me.onDisconnect().update({ online: false }))
        .catch(() => {});
    }
  }

  /* ---------- drawing ---------- */
  const CAR =
    '<svg viewBox="0 0 74 32" aria-hidden="true"><path d="M5 22v-6c0-2 1.2-3.200 3.500-3.800L18 10l6-6.200C25.500 2.200 27 2 29 2h16c2.600 0 4.300.8 6 2.800L56 11l10 2c3 .6 5 2.500 5 5.500V22c0 1.200-.8 2-2 2H7c-1.200 0-2-.8-2-2z" fill="var(--c)"/><path d="M27 5h18l6 6H21z" fill="#d5ecff" opacity=".9"/><path d="M5 20h66v2.500H5z" fill="#000" opacity=".18"/><rect x="66" y="14" width="5" height="3.500" rx="1" fill="#ffe27a"/><circle cx="19" cy="24" r="6" fill="#0d1017" stroke="#aab3c2" stroke-width="2"/><circle cx="57" cy="24" r="6" fill="#0d1017" stroke="#aab3c2" stroke-width="2"/></svg>';
  let uiPhase = "";
  const badge = {
    idle: "OFFLINE",
    searching: "SEARCHING",
    countdown: "STARTING",
    racing: "RACING",
    done: "FINISHED",
    error: "OFFLINE",
  };
  function setPhase(ph) {
    uiPhase = ph;
    $("mpPanel").dataset.phase = ph;
    $("mpBadge").textContent = badge[ph] || "";
    $("mpLobby").classList.toggle(
      "hidden",
      !(ph === "idle" || ph === "searching" || ph === "error"),
    );
    $("mpRace").classList.toggle(
      "hidden",
      !(ph === "countdown" || ph === "racing" || ph === "done"),
    );
    // During a race the results panel is shown by paint() as soon as this typist finishes (or is out).
    if (ph !== "racing") $("mpResults").classList.toggle("hidden", ph !== "done");
    const titles = {
      idle: "Multiplayer race",
      searching: "Finding your race",
      countdown: "Get ready",
      racing: "Race in progress",
      done: "Race complete",
      error: "Can’t reach the race service",
    };
    $("mpTitle").textContent = titles[ph] || "";
    const subs = {
      idle: "Races need at least 2 typists and hold up to 5.",
      searching: "The race starts when the 10-second window closes, or as soon as all five lanes are full.",
      countdown: "Everyone has the same passage. Hands on the keys.",
      racing:
        "Type the passage exactly before the timer runs out. Your car moves with every correct character.",
      done: "",
      error: "",
    };
    $("mpSub").textContent = subs[ph] || "";
    $("mpCancel").classList.toggle("hidden", ph !== "searching");
    $("mpSearch").classList.toggle(
      "hidden",
      !(ph === "idle" || ph === "error"),
    );
  }
  // The starting grid: five lanes that fill as typists arrive. Your own lane shows at once, before the server answers.
  function preview() {
    const p = currentProfile();
    return { id: "me", name: (p && p.username) || "You", photo: p && window.TPAvatars && TPAvatars.safeUrl(p.photo_url), avatar: window.TPAvatars && TPAvatars.token(myLevel()), tl: myTypist() };
  }
  function paintGrid() {
    const inRoom = players().sort((a, b) => (a.joinedAt || 0) - (b.joinedAt || 0));
    const ps = inRoom.length ? inRoom : [preview()];
    let html = "";
    for (let i = 0; i < NEED; i++) {
      const p = ps[i],
        me = p && (p.id === uid || p.id === "me");
      let ava = "";
      try {
        if (p) ava = avaHtml(p);
      } catch (_) {}
      html += p
        ? `<div class="mm-lane is-in${me ? " is-me" : ""}" style="--c:${COLORS[i % COLORS.length]}"><span class="mm-no">${i + 1}</span><span class="mm-ava">${ava}</span><b>${esc(p.name || "Typist")}${me && p.name !== "You" ? " (you)" : ""}</b><small>Ready</small></div>`
        : `<div class="mm-lane"><span class="mm-no">${i + 1}</span><span class="mm-ava" aria-hidden="true"></span><b>Open lane</b><small></small></div>`;
    }
    const slotsEl = $("mpSlots");
    if (slotsEl._sig !== html) {
      slotsEl.innerHTML = html;
      slotsEl._sig = html;
    }
    const age = room && room.createdAt ? Math.max(0, serverNow() - room.createdAt) : -1;
    const open = age >= 0 && age < MATCH_WINDOW_MS;
    const secs = open ? Math.ceil((MATCH_WINDOW_MS - age) / 1000) : 0;
    const dial = $("mmDial");
    dial.classList.toggle("is-spinning", !open);
    dial.style.setProperty("--p", open ? age / MATCH_WINDOW_MS : 0.25);
    $("mmSecs").textContent = open ? secs : "";
    const text = stage === "connect" ? "Connecting to the race service"
      : stage === "find" ? "Looking for an open room"
      : inRoom.length >= NEED ? "Grid full, starting"
      : inRoom.length >= MIN_PLAYERS ? (open ? "Racers found, filling the grid" : "Starting")
      : open || age < 0 ? "Waiting for another typist" : "Still looking, stay on this page";
    if ($("mmStage").textContent !== text) $("mmStage").textContent = text;
    const at = ["connect", "find", "wait"].indexOf(stage);
    $("mmSteps").querySelectorAll("li").forEach((li, i) => {
      li.classList.toggle("is-done", i < at);
      li.classList.toggle("is-now", i === at);
    });
    $("mpCount").textContent = `${Math.min(NEED, ps.length)} of ${NEED} typists`;
  }
  function paint() {
    const ph = phaseNow();
    if (ph !== uiPhase) setPhase(ph);
    if (ph === "searching") return paintGrid();
    if (!race) return;
    const byId = {};
    players().forEach((p) => (byId[p.id] = p));
    // finishing order, so every finisher gets a rank label next to their car
    const rankOf = {};
    standings()
      .filter((p) => p.finished)
      .forEach((p, i) => (rankOf[p.id] = i + 1));
    $("mpTrack")
      .querySelectorAll(".mp-lane")
      .forEach((l) => {
        const id = l.dataset.id,
          p = byId[id];
        const mineOut = id === uid && race.out && !(p && p.finished);
        // lane, car and picture fade for everyone else when this typist is no longer connected
        l.classList.toggle("is-offline", !p || isGone(p) || mineOut);
        if (!p) return;
        l.style.setProperty(
          "--p",
          Math.max(0, Math.min(100, p.progress || 0)) / 100,
        );
        l.classList.toggle("is-done", !!p.finished);
        const rk = l.querySelector(".mp-rank"),
          r = rankOf[id];
        rk.hidden = !r;
        if (r) rk.textContent = id === uid ? `Finished ${ordinal(r)}` : ordinal(r);
        l.querySelector(".mp-lane-wpm").textContent = isGone(p) || mineOut
          ? "Disconnected"
          : `${Math.round(p.wpm || 0)} WPM${p.finished ? " · finished" : ""}`;
      });
    // Results appear as soon as this typist finishes (or is out), not only when the race is over.
    const myP = byId[uid];
    const iFinished = !!(race.finished || (myP && myP.finished));
    const show = ph === "done" || (ph === "racing" && (iFinished || race.out));
    $("mpResults").classList.toggle("hidden", !show);
    if (show) showResults(ph === "done");
  }
  /* Position graph: y = finishing place (5 lines, 1st at the top), x = your races, oldest to newest.
     Dot colour = finishing place: 1st-3rd blue, 4th gray, 5th red; each line fades from one dot's colour to the next. */
  function raceGraph() {
    const m = (window.TNR && TNR.state && TNR.state().mp) || { races: [], finished: 0 };
    const races = (m.races || []).slice(-30);
    if (!races.length) return '<p class="muted">Finish a race against other typists to start your position graph.</p>';
    const W = 640, H = 230, L = 46, R = 18, T = 16, B = 34, UP = "#3b82f6", DOWN = "#ef4444", SAME = "#94a3b8";
    const x = (i) => (races.length === 1 ? L + (W - L - R) / 2 : L + ((W - L - R) * i) / (races.length - 1));
    const y = (p) => T + ((H - T - B) * (Math.min(5, Math.max(1, p)) - 1)) / 4;
    const ord = (n) => ["", "1st", "2nd", "3rd", "4th", "5th"][n] || n + "th";
    const kind = (i) => (races[i].place <= 3 ? "up" : races[i].place === 4 ? "same" : "down"); // by finishing place: 1st-3rd blue, 4th gray, 5th red
    const col = (k) => (k === "up" ? UP : k === "down" ? DOWN : SAME);
    const first = (m.finished || races.length) - races.length + 1;
    let defs = "", lines = "", dots = "", grid = "";
    for (let p = 1; p <= 5; p++) grid += `<line class="gl" x1="${L}" x2="${W - R}" y1="${y(p)}" y2="${y(p)}"/><text class="gt" x="${L - 10}" y="${y(p) + 4}" text-anchor="end">${ord(p)}</text>`;
    for (let i = 1; i < races.length; i++) {
      defs += `<linearGradient id="mpg${i}" gradientUnits="userSpaceOnUse" x1="${x(i - 1)}" y1="${y(races[i - 1].place)}" x2="${x(i)}" y2="${y(races[i].place)}"><stop offset="0" stop-color="${col(kind(i - 1))}"/><stop offset="1" stop-color="${col(kind(i))}"/></linearGradient>`;
      lines += `<line x1="${x(i - 1)}" y1="${y(races[i - 1].place)}" x2="${x(i)}" y2="${y(races[i].place)}" stroke="url(#mpg${i})" stroke-width="2.5" stroke-linecap="round"/>`;
    }
    races.forEach((r, i) => {
      dots += `<circle class="${kind(i)}" cx="${x(i)}" cy="${y(r.place)}" r="5.5" stroke="var(--bg)" stroke-width="2"><title>Race ${first + i}: ${ord(r.place)} of ${r.players} · ${r.wpm} WPM · ${r.acc}%</title></circle>`;
    });
    const step = Math.max(1, Math.ceil(races.length / 8));
    let ticks = "";
    races.forEach((r, i) => { if (i % step === 0 || i === races.length - 1) ticks += `<text class="gt" x="${x(i)}" y="${H - 12}" text-anchor="middle">${first + i}</text>`; });
    return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Your finishing positions over your last ${races.length} races"><defs>${defs}</defs>${grid}${lines}${dots}${ticks}<text class="gt" x="${(L + W - R) / 2}" y="${H}" text-anchor="middle">Race</text></svg><p class="mp-graph-key"><span><i style="background:${UP}"></i>1st–3rd</span><span><i style="background:${SAME}"></i>4th</span><span><i style="background:${DOWN}"></i>5th</span></p>`;
  }

  function showResults(over) {
    const rows = frozen || standings();
    const start = (room && room.startAt) || 0;
    const myIdx = rows.findIndex((r) => r.id === uid),
      me = rows[myIdx];
    const iFinished = !!(me && me.finished);
    const out = !!(race && race.out && !iFinished);
    const headline = iFinished
      ? myIdx === 0
        ? "You won the race!"
        : `You finished ${ordinal(myIdx + 1)}`
      : out
        ? "You were disconnected from this race"
        : over
          ? "Time’s up"
          : "Race over";
    const note = !over
      ? iFinished
        ? "Your result is final. Other typists are still racing; the race ends when the timer reaches 0:00."
        : "You are out of this race. Reopening Multiplayer always finds a new race."
      : out
        ? "You are not put back into a race you disconnected from."
        : "";
    const sig = JSON.stringify([
      over,
      out,
      headline,
      rows.map((r) => [r.id, !!r.finished, r.finishAt || 0, isGone(r), Math.round(r.wpm || 0), Math.round(r.accuracy ?? 100)]),
    ]);
    $("raceInput").disabled = true;
    if (sig === lastResultsSig) return;
    lastResultsSig = sig;
    try {
      if (me && !out && (iFinished || over) && localStorage.getItem("typepilotMultiRecordedRoom") !== roomId) {
        localStorage.setItem("typepilotMultiRecordedRoom", roomId || "");
        // XP, achievements and the position graph all come from the rewards engine
        if (window.TNR && TNR.race) TNR.race({ id: roomId, place: myIdx + 1, players: rows.filter((r) => r.finished || !isGone(r)).length, finished: iFinished, wpm: me.wpm, acc: me.accuracy == null ? 100 : me.accuracy });
      }
    } catch (_) {}
    const timeCell = (r) =>
      r.finished && r.finishAt && start
        ? ((r.finishAt - start) / 1000).toFixed(1) + "s"
        : isGone(r) || (r.id === uid && out)
          ? "Disconnected"
          : over
            ? "Did not finish"
            : "Racing…";
    const wpmCell = (r) => (r.finished || over ? Math.round(r.wpm || 0) : "–");
    const accCell = (r) =>
      r.finished || over ? Math.round(r.accuracy ?? 100) + "%" : "–";
    $("mpResults").innerHTML =
      `<h3>${esc(headline)}</h3>${note ? `<p class="muted">${esc(note)}</p>` : ""}<div class="table-scroll"><table><thead><tr><th>Place</th><th>Typist</th><th>WPM</th><th>Accuracy</th><th>Time</th></tr></thead><tbody>${rows.map((r, i) => `<tr class="${r.id === uid ? "is-me" : ""}"><td>${r.finished ? i + 1 : "–"}</td><td><span class="mp-res-ava">${avaHtml(r)}</span>${esc(r.name || "Typist")}${r.id === uid ? " (you)" : ""}</td><td>${wpmCell(r)}</td><td>${accCell(r)}</td><td>${timeCell(r)}</td></tr>`).join("")}</tbody></table></div><section class="mp-graph"><h3>Your race positions <span class="muted">· last 30 races</span></h3>${raceGraph()}</section><div class="mp-result-actions"><button class="btn btn-primary" id="mpAgain" type="button">${out ? "Find a new race" : "Race again"}</button></div>`;
    $("mpAgain").addEventListener("click", again, { once: true });
  }

  /* ---------- UI actions ---------- */
  function say(msg, bad) {
    const e = $("mpMessage");
    if (e) {
      e.textContent = msg || "";
      e.classList.toggle("error-text", !!bad);
    }
  }
  function fail(e) {
    try { console.warn("Frokey multiplayer:", (e && (e.code || e.message)) || e); } catch (_) {}
    const m = (e && e.message) || "",
      code = (e && e.code) || "";
    let title = "Couldn’t join a race",
      text = "The race service did not answer. Check your connection and select Find a race.";
    if (m === "not-configured")
      text = window.firebase
        ? "Live racing needs the Firebase settings in firebase-config.js. See the README."
        : "The race service did not load. Reload the page; an ad blocker or network filter may be blocking it.";
    else if (m === "room-throttled")
      text = "You opened a few rooms in a row. Wait a few seconds, then select Find a race.";
    else if (/operation-not-allowed|admin-restricted-operation/i.test(code))
      text = "Anonymous sign-in is switched off in Firebase. Open Authentication → Sign-in method, enable Anonymous, then try again.";
    else if (/configuration-not-found/i.test(code))
      text = "Firebase Authentication is not set up yet. Open Authentication in the Firebase console, press Get started, enable Anonymous, then try again.";
    else if (/api-key-not-valid|invalid-api-key/i.test(code + m))
      text = "The Firebase API key in firebase-config.js is not valid. Copy the web-app values from Project settings again.";
    else if (/too-many-requests/i.test(code))
      text = "Too many new guests from your network just now. Wait a minute, then select Find a race.";
    else if (m === "room-full") text = "Every room was full. Select Find a race to try again.";
    else if (/permission[_ ]denied/i.test(code + m))
      text = "The race service refused the request. Publish the updated firebase/database.rules.json in Firebase, then try again.";
    else title = "Can’t reach the race service";
    ticket++;
    searching = 0;
    rounds = 0;
    leaveRoom().catch(() => {});
    frozen = null;
    setPhase("error");
    $("mpTitle").textContent = title;
    say(text, true);
  }
  function abandon() {
    ticket++;
    searching = 0;
    rounds = 0;
  }
  function again() {
    const midRace = !!(race && race.finished && room && !isOver());
    abandon();
    leaveRoom(null, midRace).catch(() => {});
    frozen = null;
    search();
  }
  function cancel() {
    abandon();
    leaveRoom().catch(() => {});
    setPhase("idle");
    say("");
  }
  function stop() {
    active = false;
    abandon();
    leaveRoom().catch(() => {});
    frozen = null;
    setPhase("idle");
  }

  function bind() {
    $("mpCancel").addEventListener("click", cancel);
    $("mpSearch").addEventListener("click", () => {
      active = true;
      abandon();
      search();
    });
    const input = $("raceInput");
    $("raceText").addEventListener("click", () => { if (!input.disabled) input.focus({ preventScroll: true }); });
    window.addEventListener("offline", () => {
      // The browser says the network is gone: lock this typist out right away (they are marked offline for everyone on return).
      if (race && room && room.startAt && !race.finished && !race.out && !isOver()) {
        race.out = true;
        $("raceInput").disabled = true;
        say("You lost your connection and are out of this race.", true);
        paint();
      }
    });
    window.addEventListener("online", () => {
      if (race && race.out && roomId) { markOffline(roomId); say("Back online. Open Multiplayer again to join a new race."); }
      else if (race) say("Back online.");
      else if (active && uiPhase === "error") search();
    });
    input.addEventListener("input", onInput);
    ["paste", "drop", "cut"].forEach((ev) =>
      input.addEventListener(ev, (e) => e.preventDefault()),
    );
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") e.preventDefault();
    });
    document.addEventListener("tp:multiplayer", (e) => {
      if (e.detail && e.detail.active) {
        active = true;
        search();
      } else stop();
    });
    // Do not explicitly delete a player on pagehide: that broke refresh/reconnect and could erase finished results.
    // Firebase's onDisconnect removes waiting players; once a race starts it is cancelled to preserve race state.
    setPhase("idle");
    if (!configured()) {
      setPhase("error");
      say(
        "Live racing needs the Firebase settings in firebase-config.js. See the README.",
        true,
      );
    }
  }
  document.addEventListener("DOMContentLoaded", () => {
    if ($("mpPanel")) {
      if (configured()) connect().catch(() => {}); // warm up: sign-in and socket are ready by the time the search starts
      bind();
    }
  });
})();
