# Frokey – Typing Practice, Speed Test & Multiplayer Race Template

A static website (HTML/CSS/JS, no build step) with free practice, timed typing tests, a global leaderboard, statistics, Google sign-in profiles and live multiplayer races.

* **Supabase**: Google sign-in, profiles, leaderboard
* **Firebase Realtime Database**: multiplayer races (anonymous auth)

Everything works without either service except sign-in/leaderboard (Supabase) and multiplayer (Firebase). Practice, tests and statistics run entirely in the browser.

## 1. Folder overview
| Path                               | Purpose                                                                    |
|------------------------------------|----------------------------------------------------------------------------|
| `*.html`, `styles.css`, `profile-games.css` | Pages and design (themes and colour tokens)                  |
| `practice-engine.js`, `practice-words.js`   | Practice engine (guided lesson) and its word list; see "Practice engine" below |
| `supabase-config.js`               | Paste Supabase URL + publishable key                                       |
| `firebase-config.js`               | Paste Firebase web-app values                                              |
| `supabase/schema.sql`              | Full database setup for a NEW project (run once). Identical copy of `supabase/migrations/20261127000000_baseline.sql` |
| `supabase/tests/security.sql`      | Database regression test (run in the SQL Editor; it rolls back)             |
| `firebase/tests/`                  | `build-rules.py` generates the rules; `run-rules-tests.mjs` tests them offline |
| `scripts/check-sql.mjs`, `scripts/pin-supabase-cdn.mjs` | Static SQL checks; pin the Supabase script to an exact version |
| `firebase/database.rules.json`,`firebase.json`, `.firebaserc` | Realtime Database rules and CLI config          |
| `motion.css`, `motion-boot.js`, `motion.js` | Motion layer on every page: boot loader, page transitions, split-text, scroll effects, 3D hero (see "Motion layer") |
| `_redirects`, `vercel.json`        | Clean URLs (`/practice`) for Netlify, Cloudflare Pages, Vercel             |

## 2. Quick start (local)
Serve the folder with any static server that supports clean URLs, e.g. `npx serve .` (clean URLs on by default). Opening files directly via `file://` will not work for sign-in or multiplayer.

## 3. Rebrand and set your domain
1. Search all files for `https://frokey.pages.dev` and replace it with your real URL (canonical tags, Open Graph, sitemap, robots).
2. The contact address `frokey.support@gmail.com` is used in `contact.html`, `contact.js`, `privacy.html` and `terms.html`.
3. Replace `favicon.svg`, `favicon*.png`, `icon-*.png`, `apple-touch-icon.png`, `og-image.png` (1200×630) with your logo.
4. Rename "Frokey" in the HTML files and `site.webmanifest`.
5. Edit `about.html` (About page, styled by `about.css`, scripted by `about.js`): intro, feature tabs and the journey timeline. The GitHub link (https://github.com/raiditz/frokey) is in every footer and on this page.
6. Review the Privacy Policy and Terms with a lawyer; they are templates.

## 4. Supabase (sign-in, profiles, verified tests, XP, leaderboard)
Use a **new, empty** Supabase project (the old v1/v2 files had a different, client-trusting design and cannot be upgraded in place).
1. Create a project at supabase.com.
2. **SQL Editor → New query**, paste all of `supabase/schema.sql`, click **Run**. (Or `supabase link --project-ref <ref>` then `supabase db push`.) Optional check: run `supabase/tests/security.sql` the same way; it must end with `ALL CHECKS PASSED` and changes nothing.
3. **Project Settings → API**: copy the Project URL and the *publishable* key into `supabase-config.js`. Never use the `service_role` key in the browser.
4. **Google sign-in**
   * Google Cloud Console → APIs & Services → Credentials → Create **OAuth client ID** (Web application).
   * Authorized redirect URI: `https://<your-project-id>.supabase.co/auth/v1/callback`.
   * Supabase → **Authentication → Providers → Google**: enable it and paste the Client ID and Client Secret.
5. Supabase → **Authentication → URL Configuration**: set *Site URL* to your domain and add your domain (and `http://localhost:3000`) to *Redirect URLs*, e.g. `https://frokey.pages.dev/**`.
6. Test: sign in on `/typing-test`, finish a 30 s test, then open `/leaderboard`.

How the database is built (see the comments at the top of the SQL file):
* Every table is private (RLS on, no policies, no grants). The browser reaches data only through a short list of functions, each acting on `auth.uid()`.
* **Typing tests**: `start_test()` on the first key (server notes the time, one open session per account), `finish_test()` at the end. The server measures time itself, recomputes speed and accuracy, checks the per-second keystroke counts, records the result once, then awards XP and achievements. Nothing the browser sends is ever used as an XP or score total.
* **XP** is a ledger (`xp_events`); `player_stats.xp` changes only through `_award_xp()`. Achievements the server can verify live in `achievement_defs` (20 of them). The other achievements are local badges that pay no XP.
* **Leaderboard**: `leaderboard_page()` (cached totals, up to 200 rows per page, rank filter in SQL) and `leaderboard_place()`. No user ids are returned.
* **Progress sync**: `save_my_progress(data, expected)` rejects stale writes (`conflict`) and drops unknown or wrongly-typed keys.
* Rules: usernames 3–20 (`a-z 0-9 _`), 3 changes per 7 days, a released name is held 7 days; leaderboard needs ≥90% accuracy and ≥15 s; profile pictures must be Google picture addresses.
* Old accounts: this is a fresh design. There is deliberately no import of old XP.

## 5. Firebase (multiplayer)
1. Create a Firebase project, then **Project settings → Your apps → Web app** and copy the config into `firebase-config.js` (`apiKey`, `authDomain`, `databaseURL`, `projectId`, `appId`).
2. **Authentication → Sign-in method → Anonymous → Enable.**
3. **Build → Realtime Database → Create database**; copy its URL into `databaseURL`.
4. **Realtime Database → Rules**: paste `firebase/database.rules.json` and **Publish** (or `firebase deploy --only database`; edit `.firebaserc` first). The file is generated by `python3 firebase/tests/build-rules.py`; run `node firebase/tests/run-rules-tests.mjs` after any change (it also needs a pass in the Firebase Emulator before you publish).
5. **Authentication → Settings → Authorized domains**: add your domain. Strongly recommended: enable **App Check** for the Realtime Database and Authentication.
6. Test with two browsers on `/multiplayer`. A race starts a countdown 10 seconds after the room opened. Race passages live in `passages.js`.

Layout and limits enforced by the rules: `/lobby/<shard 0-7>/<room>` is the only public index (creation time, open, full); `/rooms/<room>` is readable only by its racers; at most 5 slots per room; results are bounded by the server clock (22 keys/second, speed must fit the keys), the finish time is the server's, a finished result cannot change, rooms and lobby entries have a time-to-live that any visitor may clean. **Races are casual: they are not verified server-side and earn no XP.** To make races count, finalise results in a Firebase Cloud Function (Blaze plan) and write them to the database from there. If hundreds of racers search at once, raise the shard count in `multiplayer.js` (`LOBBY_SHARDS`) and in `build-rules.py` (`SHARDS`).

## 6. Deploy
Upload the folder to any static host (Netlify, Cloudflare Pages, Vercel, GitHub Pages, or your own server). Hosts without clean-URL support need rewrites mapping `/practice` → `/practice.html` etc.

## 7. Notes
* Libraries load from public CDNs (Supabase JS from jsDelivr, Firebase from gstatic) and fonts from Google Fonts. Download and host them yourself if you need a fully self-contained site.
* No visible links to third-party sites exist in the pages.
* Practice stats are stored in the visitor's browser (`localStorage`).


## Fun Zone, rewards and daily challenges update

- **Links and navigation**: internal links use clean URLs (`/practice`, `/statistics` ...). `_redirects` sends old `.html` addresses to the clean ones. Opened from a file or a local server, `app.js` maps the clean links back to the `.html` files. `_redirects`, canonical URLs, `sitemap.xml` and `robots.txt` were made consistent. The mobile menu closes on link click, Esc, outside click and resize.
- **`rewards.js` + `rewards.css`** (new, shared): XP and levels, daily challenges (3 a day, same for everyone), daily streak with streak freezes, accuracy streaks (100% / 97% / 95% for practice texts) and 41 achievements. Daily challenges work for everyone. Achievements unlock only when signed in (everything already earned unlocks on sign-in).
- **Home**: the "How it works" section is replaced by a progress dashboard (daily challenges, streak, speed graph, achievements).
- **Practice**: "Daily Achievements" dialog opens the first time the page is visited each day, accuracy streak strip, and an "Explore Fun Zone" section.
- **Fun Zone** (rewritten): Word Invaders, Memory Sprint, Word Scramble (timed unscrambling) and Guess the Word (five-letter word, six tries, three lives), plus a daily Caesar-cipher puzzle. Word banks live in `fz-words.js`.
- Sessions now store a `words` count; `TM.saveResult` fires a `tn:result` event that the rewards engine listens to.


## Typing surface, themes and Google sign-in update
- `typing-ui.js` + `typing-ui.css`: smooth gliding caret, three-line text window that scrolls line by line, and 11 typing themes (shared by Practice and Typing test, remembered in the browser).
- Accuracy is keystroke based: correct key presses / all key presses (blocked wrong presses included).
- Practice: if the cursor stays on the same character for more than 5 seconds the same text restarts from the first character.
- **"Continue to Frokey" on Google sign-in**: set `googleClientId` in `supabase-config.js` to the same OAuth Web client ID used in Supabase. In Google Cloud Console add your site (e.g. `https://frokey.pages.dev`) under *Authorized JavaScript origins*; in Supabase → Authentication → Providers → Google keep that Client ID listed. The Google button now opens straight away in a "Continue to Frokey" dialog (no One Tap). Without the ID the old redirect (which shows the Supabase address) is used. Also set Google Auth Platform → Branding → App name to `Frokey`. The only other way to rename that address is a Supabase custom auth domain (paid add-on).

## Premium game themes removed
The eight premium game themes (and `game-themes.js`, `game-themes.css`, the `img/bg-*.webp` backgrounds, their Settings cards and per-game profile layouts) were removed. Anyone who had one saved falls back to the default look. The 24 standard themes remain.

## Update notes (v8)
- **Themes:** Forza Horizon, Game of Thrones and The Witcher 3 were removed (anyone who had one saved falls back to the default look); **Roblox** was added (picture world + its own home screen) and a 21st casual theme, **Sky**, fills the casual grid. Cyberpunk 2077 now uses a real city picture (`img/bg-cyberpunk.webp`). Backgrounds: `img/bg-elden.webp`, `bg-genshin.webp`, `bg-roblox.webp`, `bg-cyberpunk.webp`.
- **Fun Zone:** every game theme restyles the game cards, the play window, the HUD, chips, tiles and the Word Invaders canvas (`--g-*` variables in game-themes.css, section E).
- **Achievements:** 65 achievements in five families (Accuracy, Goals, Speed, Fun Zone, Multiplayer) and four tiers (Bronze 40 XP, Silver 100, Gold 250, Platinum 600). The old "100,000 words" and "50 perfect texts in a row" style goals are gone.
- **XP:** letters unlocked (+25 each, +500 for all 26), multiplayer 1st/2nd/3rd (+120/+70/+40, +15 for finishing), win streaks (+150 at 3, +300 at 5, +1,000 at 10), typing test records (+300) and Fun Zone records (+200). The rewards window has a new XP tab with the full list and your latest XP.
- **Multiplayer:** the history table was replaced by a position graph (5 lines, 1st at the top; blue dot = moved up, red = moved down, lines blend between the colours). Only races against other typists count. The graph starts fresh because the old table did not keep race order.


## XP ranks, leaderboard and achievements (current)
- **Ranks** (`ranks.js`): Newbie (under 10,000 XP), Mid-typist 10,000, Pro 30,000, Advance 75,000, Master 150,000, Expert 300,000, Legend 500,000+.
- **XP when signed in is the server's number** (`TNR.applyServer` in `rewards.js`): typing tests the server verified, plus the achievements listed in `SRV_ACH` (keep that list in step with `achievement_defs`). Signed out, local XP is only a preview. Races, practice and the other badges pay no leaderboard XP.
- Test XP: words × 1.4 × speed factor × accuracy factor, soft cap 2,500/day (then 40%), hard cap 12,000/day; record bonus 20–100, twice a day. Tune in `_test_xp()` / `finish_test()`.

## Frokey simplification pass (2026-11)

- Practice and letter unlocking are XP-free. They update typing history, per-key performance, unlocked letters and practice statistics only.
- Leaderboard XP comes from completed typing tests, multiplayer race results and earned achievements. Fun Zone games, daily puzzles, daily streaks and letter unlocks do not award XP.
- Adaptive letter unlocking does not let a previously unlocked weak key block the next unlock. Weak keys can still be surfaced as review focus. Strict mode remains an optional higher-difficulty setting.
- Fun Zone achievements were replaced with practice-quality milestones; Fun Zone remains a standalone collection of casual activities.
- Existing saved XP is preserved for compatibility; this change stops new XP from being generated by the removed sources.

## Security hardening and fixes (2026-11-28)
Implements the security audit (`Frokey-Security-Audit-Bug-Report.md`): new Supabase baseline (server-authoritative XP, verified test sessions, private tables, safe leaderboard RPCs, validated + conflict-safe progress sync), tightened Firebase rules with sharded lobby and room slots, HSTS + CSP (`_headers`, `vercel.json`), Google-only profile pictures, leaderboard redesign and loading fixes, accurate result graph with error markers and an inline replay, hover cards on the letter bar and speed-per-key bars, and per-target-speed letter unlocking.
- **CSP**: the full policy ships as `Content-Security-Policy-Report-Only`. Browse every page, fix what the console reports, then rename the header to `Content-Security-Policy`.
- **Pin the Supabase script**: run `node scripts/pin-supabase-cdn.mjs` (looks up a release at least 14 days old) or pass a version you have tested: `node scripts/pin-supabase-cdn.mjs 2.x.y`.
- **Checks**: `node scripts/check-sql.mjs`, `node firebase/tests/run-rules-tests.mjs`.

## Practice engine: guided lesson (2026-12)
- `practice-engine.js` replaces the old unlock system and text generator. Contains: `Target` (confidence = goal time per key / time to type), `LessonKey(s)`, `GuidedLesson.update()` (six starting letters in the order E N I T R L S A U O D Y C H G M P B K V W F Z X Q J, alphabet size, recover keys, the focused weakest key), `GuidedLesson.generate()` (natural words from the dictionary, phonetic words as the fallback, unique and mangled words) and `LearningRate` (verified against keybr's own test values: certainty 0.99903, rate 4.1649, 3 lessons left).
- Three helper parts are built in-house: the key-statistics filter (an exponential filter, alpha 0.1, over each key's per-lesson time to type, in `ALPHA`), the phonetic model (an n-gram letter model trained on `practice-words.js`, not keybr's trained model), and the polynomial fit. `practice-words.js` is a ranked list of about 3,300 words, much smaller than keybr's, so while fewer than 80 natural words fit the unlocked letters the generator mixes in phonetic words.
- Nothing is stored about which letters are unlocked: `TM.letterState()` works it out from each key's record (`keyStatsV1[k].kb`, a list of `[time, hits, misses, time to type, smoothed time to type]`). Older data (`recent` sessions) is turned into samples on first read. `unlockStateV1` and `unlockedCountV1` are no longer used.
- Settings: see "Settings redesign" below.

## Fixes in this round (2026-12)
- **Leaderboard**: `leaderboard_page` was declared `STABLE` but writes its cache, which PostgreSQL forbids; it is volatile now. Re-run `supabase/schema.sql` on an existing project (it is idempotent). The public display name now starts as the username, not the Google full name. `save_my_progress` accepts `frokeyClearedAt_v1`.
- **Erase all progress** now also calls `reset_my_stats()` (XP, results, achievements, leaderboard entry), clears every progress key, writes an erase time to the account (other devices drop older data instead of merging it back) and reloads the page.
- **Sync**: the history is capped at 2,000 sessions on the device and again before every upload (the server dropped the whole key above 2,500), the cloud copy is compared order-independently, and plain text values no longer merge as "larger string wins".
- **Backups**: export includes lesson progress and custom lessons; import checks the shape of every key and writes everything or nothing.
- **Multiplayer**: the final "finished" write is retried; `404.html` loads its CSS from `/`; the unsupported `/* /404.html 404` redirect was removed; the CSP now allows Google Identity's `connect-src`.
- **Typing test text** uses only passages with little punctuation (`TP_testEligible` in `passages.js`) and simplifies them (`TP_simplify`): no quotes, brackets, dashes, colons, semicolons or ! ?, one comma per sentence at most, capitals only at sentence starts and for "I". Multiplayer still uses the untouched passages.
- **Practice page**: clicking the text reveals it (like the typing test page). **Statistics keyboard**: the per-key graph called an undefined `trend()`, which stopped the hover panel updating; fixed, and it now plots each key's own speed and the goal line.
- Still open: pin the Supabase script (`node scripts/pin-supabase-cdn.mjs`), run the Firebase rules in the emulator and test a two-browser race, enable App Check, and enforce the CSP after a browse-through.

### Hardening checklist (do these in the consoles; they cannot be done from code)
* **Supabase → Authentication → Providers**: turn **Email** off and keep **Anonymous sign-ins** off, so only Google can create accounts. Turn on CAPTCHA/rate limits under Authentication → Attack Protection.
* **Firebase → App Check**: register the web app (reCAPTCHA Enterprise or v3) and **enforce** it for Realtime Database and Authentication. Without it anyone can mint unlimited anonymous accounts.
* **Google Cloud → Credentials**: restrict the Firebase API key to your site's HTTP referrers.
* **Firebase rules**: paste `firebase/database.rules.json` as is. Every line is short and has no backslashes, so copy and paste keeps it intact. A room is now created together with an owner stamp (`owners/<uid>`), one new room per user every 15 s.


## Typing-test and practice update
- **Practice words** (`practice-engine.js`, `practice-words.js`): about 4,750 everyday words ranked by how familiar they are (short and medium words most often, long but very familiar words only now and then; Normal never goes above 9 letters). `PRACTICE_WORDS_EXTRA` holds slightly less common real words that are used only while very few common words fit the unlocked letters (the first lessons). Made-up words are the very last resort. Practice text is plain lowercase words: Capitals and Punctuation no longer apply to it.
- **Letter order**: `e n i t r l s a u o d y c h g m p k b f v w j q x z` (set in `practice-engine.js` and `app.js`).
- **Typing test settings** (Settings → Typing test): *Capital letters*, *Punctuation marks* and *Jump cursor*. `TP_simplify(text, {capitals, punctuation})` in `passages.js` builds the text. The *Highlight mistakes* and *Calm mode* settings were removed (mistakes are always highlighted).
- **No copy / paste**: `no-copy.js` (loaded on Practice, Typing test and Multiplayer) blocks selecting, copying, cutting, dragging and pasting for the typing texts and their input boxes.
- **Security**: the Content-Security-Policy in `_headers` and `vercel.json` is now enforced (it used to be report-only). `save_my_progress` allows one save per 2 seconds per account and drops any single value over 1.5 MB.


## File renames (2026-12)
Old names were replaced with plain ones: `monkeytype.css` → `styles.css`, `keybr-engine.js` → `practice-engine.js`, `kb-words.js` → `practice-words.js`, `tn-rewards.js` → `rewards.js`, `tn-ranks.js` → `ranks.js`, `tn-dialog.js` → `dialog.js`. Globals: `KeybrEngine` → `PracticeEngine`, `KB_WORDS(_EXTRA)` → `PRACTICE_WORDS(_EXTRA)`. Browser storage keys were NOT renamed, so existing users keep their data.


## Practice words, more passages, settings redesign (v5)
- **Focused letter.** `generate()` in `practice-engine.js` now builds a separate pool of every word (from the whole word list, plus the extra list while few common words fit) that contains the focused letter. About 85% of the words come from that pool (words with the letter twice are preferred); the rest are ordinary words from the unlocked letters. When fewer than a dozen real words contain the letter (first lessons), made-up but familiar-looking words that contain it fill the gap. Checked by simulation: 85-91% of words contain the focused letter at every alphabet size.
- **Passages.** 39 new passages were appended to `TP_PASSAGES` (never reorder: old rooms and the recent-passage memory use the numbers): 8 long stories of about 50-60 lines, 31 shorter ones. Classics are short public-domain excerpts; the "Frokey original" stories (shinobi, mecha, isekai, samurai, sea adventure, fantasy, sci-fi, mystery and lighter anime-flavoured tales) are written for Frokey. The typing test uses whole passages. Races use `TP_RACE_TEXTS`: every passage up to 480 characters is one piece, longer ones are cut at sentence ends into 2-6 line pieces (about 150-465 characters). Pieces are derived from the passage list alone, so a room still stores one number (below the rules' limit of 500; there are 188 pieces) and its length, which every joiner checks. Old passages keep their numbers.
- **Settings.** Removed: Adaptive key focus, Natural words, Enable letter unlocking, Text visibility (all core or unpractical; old saved values are ignored and deleted on the next save). Added: category list (Practice, Typing test, Behaviour, Appearance, Sound, Your data, Themes), Recover keys switch (replaces the Unlock rule select; older "strict" saves still work), Text size, Caret style (line / block / underline), Smooth caret, Keypress click. Themes are at the bottom, full width and centred, with a live preview and card previews grouped Light / Dark, then Game themes.

## Matchmaking, contact page and themes (2026-12-13)
- **Publish the rules again**: `firebase deploy --only database` (or paste `firebase/database.rules.json` into the console). Without this, full rooms still wait the whole window.
- Matchmaking: sign-in starts when the page opens, every network step has a timeout and retry, the 15 s room cooldown is waited out instead of shown as an error, a full room starts early, a lone typist is re-queued once.
- Rules: early start only for full rooms; a room can only be marked full or delisted when it is full (or started); heartbeat and leave times must be the server time.
- CSP allows Firebase long polling, for networks that block WebSockets.
- New `/contact` page; themes Peach, Aurora and Graphite; theme preview cursors no longer blink.

## Motion layer (animations and transitions)
Three dependency-free files, loaded on every page, sit on top of the existing site and never touch the typing engines:
* `motion-boot.js` (in `<head>`, runs before first paint): shows the "connecting" boot loader once per browser session on the home page, and keeps the page curtain closed when you arrive through a page transition so nothing flashes.
* `motion.css`: all the motion styles. It only uses theme tokens (`--bg`, `--ink`, `--sub`, `--line` ...), so every theme keeps working. Display headings use Manrope (already loaded); 
* `motion.js`: page transitions (column curtain with the page name), split-text headline reveals, scroll reveals, count-up numbers, hero 3D tilt and floating keycaps, scroll-driven words, pinned "How it works" story, scroll-speed marquee, header (hide on scroll, sliding indicator, text-roll links, full-screen mobile menu), footer wordmark.

Good to know:
* Everything is skipped for visitors who prefer reduced motion (`prefers-reduced-motion`).
* Press any key (or tap) during the loader to skip it. It waits for the page and fonts to finish loading, with a 4.5 s cap.
* Links that should not play the curtain can carry `data-no-wipe`. Downloads, `target="_blank"`, `#anchors` and external links never play it.
* Add `class="magnet"` to a button for the magnetic hover; add `class="fk-r"` to any block to make it fade up when scrolled into view.
* The numbers on the home page (26 letters, 109 passages, 5 racers, 24 themes, 4 games) are written in `index.html`; update them if those change.
* No CSP change is needed: all new files are same-origin.

## Transitions, About page, multiplayer text (latest)
* Page transitions are decided by the destination page: navigation-bar pages (Home, Practice, Typing test, Fun Zone, Statistics, Settings, Help) play the column curtain; footer Company pages (About, Contact, Privacy, Terms) play a circular sheet; Leaderboard, Multiplayer and any other page have none. Each plays once per page per browser session (`sessionStorage` key `fk-seen`, cleared when the tab closes); later visits use a quick fade-and-glide. Edit the `NAV` / `CO` lists at the top of the transitions block in `motion.js`.
* Footer wordmark sizes itself from the footer's own width (so Terms/Privacy no longer wrap) and its hover lift is driven by pointer X, which removed the flicker on the "y".
* `about.html`, `about.css`, `about.js`: portfolio-style About page (cursor glow, keycap parallax, scroll-lit statement, scroll-reactive marquee, cursor-following previews, spotlight cards, journey line).
* Multiplayer: race text line count is drawn first with weights 4 lines 40%, 3 lines 30%, 5 lines 20%, 2 lines 10% (`TP_RACE_LINE_WEIGHTS` in `passages.js`). 6-line pieces are not used. Piece numbers are unchanged.
