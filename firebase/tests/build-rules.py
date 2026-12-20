#!/usr/bin/env python3
"""Generates firebase/database.rules.json. Run: python3 firebase/tests/build-rules.py

Design goals (v2):
  * Every rule line is SHORT (the build fails above MAX_LINE characters) and contains NO backslashes, so the file survives
    copy and paste into the Firebase console. Long conditions are split into per-field .write / .validate rules.
  * One slot per user, rooms have an owner, room creation is throttled per user, lobby entries are tied to the room.
"""
import json, os

MAX_LINE = 460
SHARDS = 8                     # lobby shards: raise this (and the regex) when many hundreds of racers search at once
R = "root.child('rooms').child($roomId)"
START = R + ".child('startAt')"
LEN = R + ".child('textLen').val()"
MAXMS = R + ".child('maxMs').val()"
IN_ROOM = R + ".child('players').child(auth.uid).exists()"
P = "newData.parent()"                           # the player record as it will be after the write
TYPED, ERRS = P + ".child('typedChars').val()", P + ".child('errors').val()"
E = f"(now - {START}.val())"                      # milliseconds since the race started
WINDOW = f"{START}.exists() && now >= {START}.val() && now <= {START}.val() + {MAXMS} + 5000"
UNFINISHED = "data.parent().child('finished').val() !== true"
ME = "auth != null && $pid === auth.uid"
RACE_WRITE = f"{ME} && {UNFINISHED} && {WINDOW}"
INT = "newData.val() % 1 === 0"

def v(expr): return {".validate": expr}

# ------------------------------------------------------------------ owners: a room can only be created together with a fresh stamp here,
# and a stamp can be written at most once every 15 seconds per user (one atomic update: rooms/<id> + owners/<uid>)
owners = {"$uid": {
    ".write": "auth != null && $uid === auth.uid && newData.exists() && (!data.exists() || data.val() < now - 15000)",
    ".validate": "newData.isNumber() && newData.val() === now"}}

LAST = R + ".child('slots').child('4').exists()"  # the fifth seat is taken (seats fill in order), so the room is full

# ------------------------------------------------------------------ lobby index
STALE = ("data.exists() && !newData.exists() && ((data.child('open').val() === true && data.child('createdAt').val() < now - 60000)"
         " || data.child('createdAt').val() < now - 3600000)")
lobby_room = {
    ".write": f"auth != null && $shard.matches(/^[0-{SHARDS-1}]$/) && ({IN_ROOM} || ({STALE}))",
    ".validate": ("newData.hasChildren(['createdAt', 'open']) && (data.exists() || (newData.child('open').val() === true"
                  " && !newData.child('full').exists()))"),
    "createdAt": v(f"newData.isNumber() && newData.val() === {R}.child('createdAt').val()"),
    "open": v(f"newData.isBoolean() && (data.val() !== false || newData.val() === false) && (newData.val() === true || {START}.exists() || {LAST})"),
    "full": v(f"newData.isBoolean() && (data.val() !== true || newData.val() === true) && (newData.val() === false || {LAST})"),
    "$other": v("false"),
}

# ------------------------------------------------------------------ slots: five, in order, one per user, before the start
def slot(i):
    others = " && ".join(f"{P}.child('{j}').val() !== auth.uid" for j in range(5) if j != i)
    prev = "true" if i == 0 else f"{P}.child('{i-1}').exists()"
    return {
        ".write": ("auth != null && (!data.exists() || (data.val() === auth.uid && !newData.exists()))"
                   f" && !{START}.exists()"),
        ".validate": (f"newData.isString() && newData.val() === auth.uid && {R}.exists() && now < {R}.child('createdAt').val() + 30000"
                      f" && {prev} && {others}")}

# ------------------------------------------------------------------ one player record
def num(lo, hi, extra=""):
    return f"newData.isNumber() && newData.val() >= {lo} && newData.val() <= {hi}" + (" && " + extra if extra else "")

player = {
    # whole-record write: join (create) and leave (delete). Everything else is changed field by field below.
    ".write": (f"{ME} && (!data.exists() || (!newData.exists() && (!{START}.exists()"
               f" || now > {START}.val() + {MAXMS} + 5000 || data.child('finished').val() !== true)))"),
    ".validate": ("newData.hasChildren(['name', 'avatar', 'slot', 'joinedAt', 'finished', 'online'])"
                  f" && (data.exists() || (!{START}.exists() && now < {R}.child('createdAt').val() + 30000))"),
    # fixed at join (no .write of their own, so they can never change afterwards)
    "name": v("newData.isString() && newData.val().length >= 1 && newData.val().length <= 24"),
    "avatar": v("newData.isString() && newData.val().matches(/^lv:[0-9]{1,3}$/)"),
    "slot": v(f"newData.isString() && newData.val().matches(/^[0-4]$/) && (data.exists() || {R}.child('slots').child(newData.val()).val() === auth.uid)"),
    "photo": v("newData.isString() && newData.val().length <= 500 && newData.val().beginsWith('https://lh3.googleusercontent.com/')"
               " && newData.val().replace('/', '').matches(/^[A-Za-z0-9._~%=?&:+-]+$/)"),
    "tl": v(f"newData.isNumber() && newData.val() >= 0 && newData.val() <= 6 && {INT}"),
    "joinedAt": v("newData.isNumber() && (data.exists() || newData.val() === now)"),
    # race results: only the owner, only inside the race window, only while unfinished
    "progress": {".write": RACE_WRITE,
        ".validate": num(0, 100, f"(newData.val() === 0 || newData.val() * {LEN} / 100 <= {TYPED} - {ERRS} + 2)")},
    "wpm": {".write": RACE_WRITE,
        ".validate": num(0, 260, f"(newData.val() === 0 || {E} <= 2000 || newData.val() <= {TYPED} * 12000 / ({E} - 1000) + 2)")},
    "accuracy": {".write": RACE_WRITE,
        ".validate": num(0, 100, f"(!{P}.child('typedChars').exists() || {TYPED} < 1 || newData.val() <= ({TYPED} - {ERRS}) * 100 / {TYPED} + 1)")},
    "errors": {".write": RACE_WRITE,
        ".validate": num(0, 6000, f"{INT} && newData.val() <= {TYPED}")},
    "typedChars": {".write": RACE_WRITE,
        ".validate": num(0, 6000, f"{INT} && (!data.exists() || newData.val() >= data.val()) && newData.val() <= {E} / 1000 * 22 + 12")},
    "finished": {".write": RACE_WRITE,
        ".validate": ("newData.isBoolean() && (data.exists() || newData.val() === false) && (newData.val() !== true"
                      f" || ({P}.child('progress').val() === 100 && {TYPED} - {ERRS} >= {LEN} && {P}.child('finishAt').val() === now))")},
    "finishAt": {".write": RACE_WRITE,
        ".validate": f"newData.isNumber() && newData.val() === now && {P}.child('finished').val() === true"},
    # presence: always the owner's to change
    "online": {".write": ME, ".validate": "newData.isBoolean()"},
    "leftAt": {".write": ME, ".validate": "newData.isNumber() && newData.val() === now"},
    "seen": {".write": ME, ".validate": "newData.isNumber() && newData.val() === now"},
    "$other": v("false"),
}

# ------------------------------------------------------------------ the room
CREATE = ("newData.child('createdAt').val() === now && newData.child('owner').val() === auth.uid"
          " && !newData.child('players').exists() && !newData.child('slots').exists() && !newData.child('startAt').exists()"
          " && newData.parent().parent().child('owners').child(auth.uid).val() === now")
REMOVE = ("!newData.exists() && ((data.child('owner').val() === auth.uid && !data.child('startAt').exists())"
          " || (data.child('players').child(auth.uid).exists() && data.child('startAt').exists() && now > data.child('startAt').val() + data.child('maxMs').val() + 5000)"
          " || (!data.child('startAt').exists() && data.child('createdAt').val() < now - 60000)"
          " || data.child('createdAt').val() < now - 3600000)")
room = {
    ".read": "auth != null && data.child('players').child(auth.uid).exists()",
    ".write": f"auth != null && (!data.exists() || ({REMOVE}))",
    ".validate": f"newData.hasChildren(['createdAt', 'textId', 'textLen', 'maxMs', 'owner']) && (data.exists() || ({CREATE}))",
    "createdAt": v("newData.isNumber()"),
    "owner": v("newData.isString() && newData.val().length <= 128"),
    "textId": v(f"newData.isNumber() && newData.val() >= 0 && newData.val() < 500 && {INT}"),
    "textLen": v(f"newData.isNumber() && newData.val() >= 50 && newData.val() <= 2000 && {INT}"),
    "maxMs": v("newData.isNumber() && newData.val() >= 100000 && newData.val() <= 900000"),
    "startAt": {
        ".write": f"auth != null && !data.exists() && newData.exists() && {IN_ROOM}",
        ".validate": (f"newData.isNumber() && newData.val() >= now + 1000 && newData.val() <= now + 8000"
                      f" && (now >= {R}.child('createdAt').val() + 9000 || ({LAST} && now >= {R}.child('createdAt').val() + 1500))"
                      f" && now <= {R}.child('createdAt').val() + 60000")},
    "slots": {**{str(i): slot(i) for i in range(5)}, "$other": v("false")},
    "players": {"$pid": player},
    "$other": v("false"),
}

rules = {"rules": {".read": False, ".write": False,
    "owners": owners,
    "lobby": {"$shard": {".read": f"auth != null && $shard.matches(/^[0-{SHARDS-1}]$/)", ".indexOn": ["open", "createdAt"], "$roomId": lobby_room}},
    "rooms": {"$roomId": room}}}

text = json.dumps(rules, indent=2)
assert "\\" not in text, "rules must not contain backslashes (they break copy and paste)"
longest = max(len(l) for l in text.splitlines())
for l in text.splitlines():
    if len(l) > MAX_LINE: print(len(l), l[:110])
assert longest <= MAX_LINE, f"a rule line is {longest} characters long (limit {MAX_LINE})"
out = os.path.join(os.path.dirname(__file__), "..", "database.rules.json")
with open(out, "w", newline="\n") as f: f.write(text + "\n")
print("wrote", os.path.normpath(out), "- longest line", longest)
