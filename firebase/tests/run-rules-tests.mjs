#!/usr/bin/env node
/* Offline test of firebase/database.rules.json. Run:  node firebase/tests/run-rules-tests.mjs
   A small evaluator of the Realtime Database rules language (cascading .write, per-location .validate, now / auth /
   root / data / newData, $wildcards). It is NOT Google's engine: before publishing, also run the same cases in the
   Firebase Emulator Suite. It catches logic mistakes in the rules without needing a project. */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
const RULES = JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), "..", "database.rules.json"), "utf8")).rules;
String.prototype.matches = function (re) { return re.test(String(this)); };

const clone = (v) => (v === undefined ? null : JSON.parse(JSON.stringify(v)));
const getAt = (t, segs) => { let c = t; for (const s of segs) { if (c == null || typeof c !== "object") return null; c = c[s]; } return c === undefined ? null : c; };
function setAt(t, segs, v) {
  if (!segs.length) return v;
  const out = t && typeof t === "object" ? clone(t) : {};
  let c = out;
  for (let i = 0; i < segs.length - 1; i++) { if (c[segs[i]] == null || typeof c[segs[i]] !== "object") c[segs[i]] = {}; c = c[segs[i]]; }
  if (v === null) delete c[segs[segs.length - 1]]; else c[segs[segs.length - 1]] = v;
  const prune = (o) => { if (o && typeof o === "object") { for (const k of Object.keys(o)) { prune(o[k]); if (o[k] && typeof o[k] === "object" && !Object.keys(o[k]).length) delete o[k]; } } };
  prune(out);
  return Object.keys(out).length ? out : null;
}
class Snap {
  constructor(tree, segs, whole) { this.t = tree; this.s = segs; this.whole = whole; }
  v() { return getAt(this.t, this.s); }
  child(k) { return new Snap(this.t, [...this.s, ...String(k).split("/")], this.whole); }
  parent() { return new Snap(this.t, this.s.slice(0, -1), this.whole); }
  val() { const x = this.v(); return x && typeof x === "object" ? x : x; }
  exists() { return this.v() !== null; }
  hasChild(k) { return this.child(k).exists(); }
  hasChildren(ks) { const x = this.v(); if (!x || typeof x !== "object") return false; return ks ? ks.every((k) => x[k] !== undefined) : Object.keys(x).length > 0; }
  isNumber() { return typeof this.v() === "number"; }
  isString() { return typeof this.v() === "string"; }
  isBoolean() { return typeof this.v() === "boolean"; }
}
const evalRule = (expr, env) => {
  if (typeof expr === "boolean") return expr;
  expr = expr.replace(/\.beginsWith\(/g, ".startsWith(").replace(/\.replace\('\/', ''\)/g, ".split('/').join('')");
  try { return !!new Function("env", `with(env){ return (${expr}); }`)(env); } catch (_) { return false; }
};
const matchChild = (node, key) => (node[key] && typeof node[key] === "object" ? [node[key], null] : (Object.keys(node).find((k) => k[0] === "$" && !k.startsWith("$other") && false) ? null : null));
function childRule(node, key) {
  if (node[key] && typeof node[key] === "object" && key[0] !== "." ) return { rule: node[key], wild: {} };
  const w = Object.keys(node).find((k) => k[0] === "$" && k !== "$other");
  if (w) return { rule: node[w], wild: { [w]: key } };
  if (node.$other) return { rule: node.$other, wild: {} };
  return null;
}
export function check(db, op, path, value, auth, now, afterOverride) {
  const segs = path.split("/").filter(Boolean);
  const after = afterOverride !== undefined ? afterOverride : setAt(db, segs, value === undefined ? null : value);
  const R = new Snap(db, [], db), NR = new Snap(after, [], after);
  let node = RULES, wild = {}, granted = false;
  const mk = (s) => ({ auth, now, root: R, data: new Snap(db, s), newData: new Snap(after, s), ...wild });
  if (op === "read") {
    for (let i = 0; i <= segs.length; i++) {
      if (node[".read"] !== undefined && evalRule(node[".read"], { ...mk(segs.slice(0, i)) })) return true;
      if (i === segs.length) break;
      const c = childRule(node, segs[i]); if (!c) return false; node = c.rule; Object.assign(wild, c.wild);
    }
    return false;
  }
  for (let i = 0; i <= segs.length; i++) {
    if (node[".write"] !== undefined && evalRule(node[".write"], mk(segs.slice(0, i)))) granted = true;
    if (i === segs.length) break;
    const c = childRule(node, segs[i]); if (!c) { node = null; break; } node = c.rule; Object.assign(wild, c.wild);
  }
  if (!granted || !node) return false;
  const validate = (n, s, w) => {
    const val = getAt(after, s);
    if (val === null) return true;
    if (n[".validate"] !== undefined && !evalRule(n[".validate"], { auth, now, root: R, data: new Snap(db, s), newData: new Snap(after, s), ...w })) return false;
    if (val && typeof val === "object") for (const k of Object.keys(val)) {
      const c = childRule(n, k);
      if (!c) continue;
      if (!validate(c.rule, [...s, k], { ...w, ...c.wild })) return false;
    }
    return true;
  };
  return validate(node, segs, wild);
}

export function checkMulti(db, writes, auth, now) {
  let after = db;
  for (const [p, v] of writes) after = setAt(after, p.split("/").filter(Boolean), v === undefined ? null : v);
  return writes.every(([p, v]) => check(db, "write", p, v, auth, now, after));
}

/* ---------------------------------------------------------------- scenarios */
let pass = 0, fail = 0;
const T = (name, got, want) => { if (got === want) pass++; else { fail++; console.error(`FAIL: ${name} (got ${got}, expected ${want})`); } };
const A = { uid: "alice" }, B = { uid: "bob" }, C = { uid: "carol" }, Z = { uid: "zed" }, D = { uid: "dave" }, E5 = { uid: "erin" };
const T0 = 1_000_000_000_000;
let db = null, now = T0;
const put = (path, v) => { db = setAt(db, path.split("/").filter(Boolean), v); };
const try_ = (name, op, path, v, who, want, at = now) => { const ok = check(db, op, path, v, who, at); T(name, ok, want); if (ok && op === "write") put(path, v === undefined ? null : v); return ok; };
const multi = (name, writes, who, want, at = now) => { const ok = checkMulti(db, writes, who, at); T(name, ok, want); if (ok) for (const [p, v] of writes) put(p, v); return ok; };
const ROOMP = "rooms/r1";
const meta = (o = {}) => ({ createdAt: now, textId: 3, textLen: 200, maxMs: 100000, owner: "alice", ...o });
const create = (name, id, who, want, o = {}, at = now) => multi(name, [[`rooms/${id}`, meta({ createdAt: at, owner: who ? who.uid : "x", ...o })], [`owners/${who ? who.uid : "x"}`, at]], who, want, at);
const rec = (o = {}) => ({ name: "Alice", avatar: "lv:3", slot: "0", progress: 0, wpm: 0, accuracy: 100, finished: false, online: true, joinedAt: now, ...o });

// ---- reading
T("signed-out cannot read the lobby", check(db, "read", "lobby/0", null, null, now), false);
T("signed-in can read a lobby shard", check(db, "read", "lobby/0", null, A, now), true);
T("shard 9 does not exist", check(db, "read", "lobby/9", null, A, now), false);
T("nobody can read all rooms", check(db, "read", "rooms", null, A, now), false);
T("nobody can read the root", check(db, "read", "", null, A, now), false);
T("nobody can read the owner stamps", check(db, "read", "owners/alice", null, A, now), false);

// ---- create a room: metadata + owner stamp in ONE update, server time, one room per 15 s
multi("a room without the owner stamp is refused", [[ROOMP, meta()]], A, false);
multi("a stamp alone is allowed", [["owners/zz", now]], { uid: "zz" }, true);
multi("room with players inside is refused", [[ROOMP, { ...meta(), players: { alice: rec() } }], ["owners/alice", now]], A, false);
multi("room with a forged creation time is refused", [[ROOMP, meta({ createdAt: now - 5000 })], ["owners/alice", now]], A, false);
multi("room with a huge text length is refused", [[ROOMP, meta({ textLen: 99999 })], ["owners/alice", now]], A, false);
multi("room with extra fields is refused", [[ROOMP, { ...meta(), hack: 1 }], ["owners/alice", now]], A, false);
multi("signed-out cannot create a room", [[ROOMP, meta()], ["owners/alice", now]], null, false);
multi("a room cannot name someone else as owner", [[ROOMP, meta({ owner: "bob" })], ["owners/alice", now]], A, false);
multi("a stamp cannot be written for someone else", [[ROOMP, meta()], ["owners/bob", now]], A, false);
create("a valid room is created", "r1", A, true);
create("a second room within 15 s is refused", "r1b", A, false, {}, now + 5000);
try_("a room cannot be overwritten", "write", ROOMP, meta({ owner: "bob", textId: 4 }), B, false);
try_("non-participants cannot read the room", "read", ROOMP, null, B, false);

// ---- slots: max 5, in order, only for yourself, one per person
try_("cannot take slot 1 before slot 0", "write", ROOMP + "/slots/1", "alice", A, false);
try_("cannot claim a slot for someone else", "write", ROOMP + "/slots/0", "bob", A, false);
try_("slot 5 does not exist", "write", ROOMP + "/slots/5", "alice", A, false);
try_("alice takes slot 0", "write", ROOMP + "/slots/0", "alice", A, true);
try_("bob cannot take alice's slot", "write", ROOMP + "/slots/0", "bob", B, false);
try_("alice cannot squat a second slot", "write", ROOMP + "/slots/1", "alice", A, false);

// ---- join
try_("a player record without a slot of their own is refused", "write", ROOMP + "/players/alice", rec({ slot: "1" }), A, false);
try_("a joiner cannot start at 50% progress", "write", ROOMP + "/players/alice", rec({ progress: 50 }), A, false);
try_("a joiner cannot arrive already finished", "write", ROOMP + "/players/alice", rec({ finished: true }), A, false);
try_("a joiner cannot arrive with a finish time", "write", ROOMP + "/players/alice", rec({ finishAt: now }), A, false);
try_("photo must be a Google picture", "write", ROOMP + "/players/alice", rec({ photo: "https://evil.example/x.png" }), A, false);
try_("photo host cannot be faked with a prefix", "write", ROOMP + "/players/alice", rec({ photo: "https://lh3.googleusercontent.com.evil.example/x" }), A, false);
try_("unknown fields are refused", "write", ROOMP + "/players/alice", rec({ admin: true }), A, false);
try_("avatar token format is enforced", "write", ROOMP + "/players/alice", rec({ avatar: "<script>" }), A, false);
try_("cannot join as someone else", "write", ROOMP + "/players/bob", rec({ name: "Bob" }), A, false);
try_("alice joins with a Google photo", "write", ROOMP + "/players/alice", rec({ photo: "https://lh3.googleusercontent.com/a/abc=s96-c" }), A, true);
try_("participants can read the room", "read", ROOMP, null, A, true);
try_("bob takes slot 1", "write", ROOMP + "/slots/1", "bob", B, true);
try_("bob joins", "write", ROOMP + "/players/bob", rec({ name: "Bob", slot: "1" }), B, true);
for (const [u, i] of [[C, 2], [Z, 3]]) { try_(`${u.uid} slot`, "write", `${ROOMP}/slots/${i}`, u.uid, u, true); try_(`${u.uid} joins`, "write", `${ROOMP}/players/${u.uid}`, rec({ name: u.uid, slot: String(i) }), u, true); }
try_("dave takes slot 4 after slot 3", "write", ROOMP + "/slots/4", "dave", D, true);
try_("a sixth player has no slot left", "write", ROOMP + "/slots/5", "erin", E5, false);
try_("erin cannot reuse slot 4", "write", ROOMP + "/slots/4", "erin", E5, false);
try_("a joined player cannot delete the room before the start", "write", ROOMP, null, B, false);
try_("another player cannot change a fixed field", "write", ROOMP + "/players/bob/name", "Admin", B, false);

// ---- lobby index
try_("outsiders cannot list a room they are not in", "write", "lobby/2/r1", { createdAt: T0, open: true }, E5, false);
try_("lobby entry must match the room's creation time", "write", "lobby/2/r1", { createdAt: T0 + 5, open: true }, A, false);
try_("lobby entry with a bad shard is refused", "write", "lobby/9/r1", { createdAt: T0, open: true }, A, false);
try_("a new lobby entry cannot start full", "write", "lobby/2/r1", { createdAt: T0, open: true, full: true }, A, false);
try_("alice lists her room", "write", "lobby/2/r1", { createdAt: T0, open: true }, A, true);
try_("the listed creation time cannot change", "write", "lobby/2/r1/createdAt", T0 + 1, A, false);
try_("only players can mark full", "write", "lobby/2/r1/full", true, E5, false);
try_("a player marks it full", "write", "lobby/2/r1/full", true, B, true);
try_("full cannot be undone", "write", "lobby/2/r1/full", false, B, false);
try_("a lobby entry can be closed", "write", "lobby/2/r1/open", false, A, true);
try_("closed stays closed", "write", "lobby/2/r1/open", true, A, false);
try_("a fresh lobby entry cannot be deleted by outsiders", "write", "lobby/2/r1", null, E5, false);

// ---- start of the race
now = T0 + 1000;
try_("even a full room cannot start within 1.5 s", "write", ROOMP + "/startAt", now + 4000, A, false, now);
{
  // a room with two typists (not full) still has to wait for the match window, and cannot claim to be full or closed
  const pl = (slot) => ({ name: "x", avatar: "lv:1", slot, joinedAt: T0, finished: false, online: true });
  const two = { rooms: { small: { createdAt: T0, textId: 1, textLen: 100, maxMs: 100000, owner: "alice", slots: { 0: "alice", 1: "bob" }, players: { alice: pl("0"), bob: pl("1") } } }, lobby: { 2: { small: { createdAt: T0, open: true } } } };
  T("a half-empty room cannot start early", check(two, "write", "rooms/small/startAt", T0 + 9000, A, T0 + 5000), false);
  T("a half-empty room starts after the window", check(two, "write", "rooms/small/startAt", T0 + 14000, A, T0 + 10000), true);
  T("a half-empty room cannot be marked full", check(two, "write", "lobby/2/small/full", true, B, T0 + 5000), false);
  T("a half-empty waiting room cannot be delisted", check(two, "write", "lobby/2/small/open", false, B, T0 + 5000), false);
  T("a back-dated heartbeat is refused", check(two, "write", "rooms/small/players/alice/seen", T0 - 60000, A, T0 + 5000), false);
}
now = T0 + 10_000;
try_("outsiders cannot start the race", "write", ROOMP + "/startAt", now + 4000, E5, false, now);
try_("start time in the past is refused", "write", ROOMP + "/startAt", now - 1000, A, false, now);
try_("start time far in the future is refused", "write", ROOMP + "/startAt", now + 60000, A, false, now);
const start = now + 4000;
try_("a player sets the start 4 s ahead", "write", ROOMP + "/startAt", start, A, true, now);
try_("the start time cannot be changed", "write", ROOMP + "/startAt", start + 1, B, false, now);
try_("nobody can join after the start", "write", ROOMP + "/slots/2", "erin", E5, false, now);
try_("no new player record after the start", "write", ROOMP + "/players/erin", rec({ slot: "2" }), E5, false, now);
try_("slots cannot be released after the start", "write", ROOMP + "/slots/4", null, D, false, now);

// ---- the race: a client update writes the result fields of ONE record in a single atomic update
const upd = (who, id, vals, want, name, at) => multi(name, Object.entries(vals).map(([k, v]) => [`${ROOMP}/players/${id}/${k}`, v]), who, want, at);
now = start - 1000;
upd(A, "alice", { progress: 1, wpm: 0, accuracy: 100, typedChars: 2, errors: 0 }, false, "no results before the countdown ends", now);
now = start + 10_000;   // 10 s into the race, text is 200 chars
upd(A, "alice", { progress: 40, wpm: 96, accuracy: 97, typedChars: 80, errors: 2 }, true, "a believable update is accepted", now);
upd(B, "bob", { progress: 10, wpm: 50, accuracy: 75, typedChars: 40, errors: 10 }, true, "an honest update with errors is accepted", now);
upd(A, "alice", { progress: 40, wpm: 96, accuracy: 97, typedChars: 79, errors: 2 }, false, "typed characters cannot go down", now);
upd(B, "bob", { progress: 50, wpm: 300, accuracy: 100, typedChars: 100, errors: 0 }, false, "WPM above what the keys allow is refused", now);
upd(B, "bob", { progress: 90, wpm: 80, accuracy: 100, typedChars: 50, errors: 0 }, false, "progress beyond the keys typed is refused", now);
upd(B, "bob", { progress: 10, wpm: 50, accuracy: 100, typedChars: 5000, errors: 0 }, false, "more than 22 keys a second is refused", now);
upd(B, "bob", { progress: 10, wpm: 50, accuracy: 50, typedChars: 40, errors: 50 }, false, "more errors than keys is refused", now);
upd(B, "bob", { progress: 10, wpm: 50, accuracy: 100, typedChars: 40, errors: 10 }, false, "accuracy cannot be higher than the keys allow", now);
upd(B, "bob", { name: "Admin" }, false, "the name cannot be changed mid-race", now);
upd(A, "bob", { progress: 10, wpm: 50, accuracy: 75, typedChars: 41, errors: 10 }, false, "nobody can write another player's result", now);
try_("a heartbeat is allowed", "write", ROOMP + "/players/alice/seen", now, A, true, now);
try_("seen must be a number", "write", ROOMP + "/players/alice/seen", "x", A, false, now);
upd(B, "bob", { progress: 100, wpm: 240, accuracy: 100, typedChars: 200, errors: 0, finished: true, finishAt: start + 5000 }, false, "finishing 200 characters in 5 s is impossible", start + 5000);
now = start + 30_000;   // 30 s in: 200 chars at 7 cps is fine
upd(A, "alice", { progress: 100, wpm: 70, accuracy: 97, typedChars: 205, errors: 5, finished: true, finishAt: now - 5 }, false, "finish time must be the server's time", now);
upd(A, "alice", { progress: 100, wpm: 70, accuracy: 97, typedChars: 205, errors: 5, finished: true }, false, "a finish needs a finish time", now);
upd(A, "alice", { progress: 100, wpm: 70, accuracy: 97, typedChars: 205, errors: 5, finishAt: now }, false, "a finish time without finishing is refused", now);
upd(A, "alice", { progress: 100, wpm: 70, accuracy: 97, typedChars: 205, errors: 5, finished: true, finishAt: now }, true, "a genuine finish is accepted", now);
upd(A, "alice", { progress: 100, wpm: 70, accuracy: 97, typedChars: 205, errors: 5, finished: true, finishAt: now - 20000 }, false, "a finished result cannot be rewritten", now);
upd(A, "alice", { wpm: 260 }, false, "a finished WPM cannot be raised", now);
upd(A, "alice", { online: false, leftAt: now }, true, "a finished racer can still go offline", now);
upd(B, "bob", { online: false, leftAt: now }, true, "going offline is allowed", now);
try_("the race cannot be deleted mid-race", "write", ROOMP, null, A, false, now);
try_("a finished result cannot be deleted mid-race", "write", ROOMP + "/players/alice", null, A, false, now);
try_("an unfinished racer can leave", "write", ROOMP + "/players/bob", null, B, true, now);
now = start + 100_000 + 6000;
try_("after the race ends a participant can remove the room", "write", ROOMP, null, A, true, now);
try_("room is gone", "read", ROOMP, null, A, false, now);

// ---- the owner can cancel an unstarted room; a late join is refused; a stamp is needed again after 15 s
db = null; now = T0;
create("owner creates a room", "r2", A, true);
try_("owner takes slot 0", "write", "rooms/r2/slots/0", "alice", A, true);
try_("owner joins", "write", "rooms/r2/players/alice", rec(), A, true);
try_("a room that is more than 30 s old cannot be joined", "write", "rooms/r2/slots/1", "bob", B, false, T0 + 31_000);
try_("a non-owner cannot delete it", "write", "rooms/r2", null, B, false);
try_("the owner can delete it before the start", "write", "rooms/r2", null, A, true);
create("a new room 20 s later works again", "r3", A, true, {}, T0 + 20_000);

// ---- stale clean-up by anyone
db = null; now = T0;
put("lobby/1/old", { createdAt: T0 - 120000, open: true }); put("lobby/1/fresh", { createdAt: T0 - 5000, open: true });
put("lobby/1/started", { createdAt: T0 - 120000, open: false }); put("lobby/1/ancient", { createdAt: T0 - 4000000, open: false });
put("rooms/old", { createdAt: T0 - 120000, textId: 1, textLen: 100, maxMs: 100000, owner: "x" });
put("rooms/ancient", { createdAt: T0 - 4000000, textId: 1, textLen: 100, maxMs: 100000, owner: "x", startAt: T0 - 3990000, players: { x: { name: "x", avatar: "lv:1", slot: "0", joinedAt: 1, finished: false, online: true } } });
T("anyone can delete an abandoned open lobby entry", check(db, "write", "lobby/1/old", null, Z, now), true);
T("a fresh lobby entry is protected", check(db, "write", "lobby/1/fresh", null, Z, now), false);
T("a running race's entry is protected", check(db, "write", "lobby/1/started", null, Z, now), false);
T("an hour-old entry can be cleaned", check(db, "write", "lobby/1/ancient", null, Z, now), true);
T("an abandoned lobby room can be cleaned", check(db, "write", "rooms/old", null, Z, now), true);
T("an hour-old room can be cleaned", check(db, "write", "rooms/ancient", null, Z, now), true);

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
