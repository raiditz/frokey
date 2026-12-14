/* Frokey leaderboard page: two boards (Top speed, Top XP), a rank filter that works across every page, a podium for the top three,
   and your own standing. Data comes from TPLeaderboard.top() / topXp() (the public leaderboard_page() function). While it loads,
   the last good copy is shown at once; if the server cannot be reached the page says why and offers to retry. */
document.addEventListener("DOMContentLoaded", () => {
  const $ = (id) => document.getElementById(id);
  const esc = (v) => String(v == null ? "" : v).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const fmt = (n) => Number(n || 0).toLocaleString();
  const LIMIT = 200; // people per page
  const LB = () => window.TPLeaderboard;
  const RANKS = () => (LB() && LB().ranks ? LB().ranks() : []);
  let page = 0, totalNow = null, seq = 0, rankFilter = "all";
  let board = location.hash === "#xp" ? "xp" : "speed";
  let rowsNow = [], infoNow = {};

  const localXp = () => { try { return window.TNR && TNR.state ? Number(TNR.state().xp) || 0 : 0; } catch (_) { return 0; } };
  const myName = () => {
    try {
      const p = (LB() && LB().cachedProfile && LB().cachedProfile()) || null;
      return p && p.username ? String(p.username).toLowerCase() : "";
    } catch (_) { return ""; }
  };
  const isMe = (x) => !!x.username && x.username.toLowerCase() === myName();
  const rankRange = () => {
    if (rankFilter === "all") return null;
    const list = RANKS(), i = list.findIndex((r) => r.id === rankFilter);
    return i < 0 ? null : { min: list[i].min, max: list[i + 1] ? list[i + 1].min : null };
  };
  const badge = (xp) => { const r = LB().rank(xp); return `<span class="rk" style="--rk:${r.color}" title="${esc(r.name)}"><span aria-hidden="true">${r.icon}</span>${esc(r.name)}</span>`; };
  const avatar = (x, big) => {
    try {
      return window.TPAvatars ? TPAvatars.emblem({ name: x.name || x.username, photo: x.photoUrl, level: LB().levelLabel(LB().xpLevel(x.xp)), color: LB().rank(x.xp).color }, big ? "lb-ava-lg" : "") : "";
    } catch (_) { return ""; }
  };
  const who = (x) => `<span class="lb-who"><span class="lb-ava">${avatar(x)}</span><span class="lb-nm"><b>${esc(x.name)}</b>${x.username && x.username.toLowerCase() !== x.name.toLowerCase() ? `<small>@${esc(x.username)}</small>` : ""}${isMe(x) ? '<span class="lb-tag">you</span>' : ""}</span></span>`;
  const thr = (r, i, list) => (i === 0 ? `under ${fmt(list[1].min)} XP` : i === list.length - 1 ? `${fmt(r.min)}+ XP` : `${fmt(r.min)}–${fmt(list[i + 1].min - 1)} XP`);

  function controls() {
    const list = RANKS();
    $("lbTabs").innerHTML =
      `<button type="button" role="tab" data-board="speed" aria-selected="${board === "speed"}">⚡ Top speed</button>` +
      `<button type="button" role="tab" data-board="xp" aria-selected="${board === "xp"}">⭐ Top XP</button>`;
    $("lbRanks").innerHTML =
      `<button type="button" class="rk-chip${rankFilter === "all" ? " on" : ""}" data-rank="all" aria-pressed="${rankFilter === "all"}">All ranks</button>` +
      list.slice().reverse().map((r) => { const i = list.indexOf(r); return `<button type="button" class="rk-chip${rankFilter === r.id ? " on" : ""}" style="--rk:${r.color}" data-rank="${r.id}" aria-pressed="${rankFilter === r.id}" title="${esc(r.name)}: ${thr(r, i, list)}"><span aria-hidden="true">${r.icon}</span>${esc(r.name)}</button>`; }).join("");
  }

  /* podium: the three leaders on the first page of an unfiltered board */
  function podium(rows) {
    if (page !== 0 || rankFilter !== "all" || rows.length < 3) return "";
    const order = [1, 0, 2]; // silver, gold, bronze
    return `<ol class="lb-podium" aria-label="Top three">${order.map((i) => {
      const x = rows[i], val = board === "xp" ? `${fmt(x.xp)}<small>XP</small>` : `${x.wpm}<small>WPM</small>`;
      return `<li class="lb-pod p${i + 1}${isMe(x) ? " lb-me" : ""}"><span class="lb-medal" aria-hidden="true">${["🥇", "🥈", "🥉"][i]}</span><span class="lb-ava lb-ava-lg">${avatar(x, true)}</span><b class="lb-pn">${esc(x.name)}</b>${badge(x.xp)}<span class="lb-pv">${val}</span></li>`;
    }).join("")}</ol>`;
  }

  function table(rows, from) {
    const xpB = board === "xp";
    const head = xpB
      ? '<th scope="col">#</th><th scope="col">Typist</th><th scope="col" aria-sort="descending" class="num">XP</th><th scope="col">Level &amp; rank</th><th scope="col" class="num">Best speed</th>'
      : '<th scope="col">#</th><th scope="col">Typist</th><th scope="col" aria-sort="descending" class="num">Speed</th><th scope="col" class="num">Accuracy</th><th scope="col">Level &amp; rank</th>';
    const lvl = (x) => `<span class="lb-lv" title="Level ${LB().xpLevel(x.xp)}">Lv ${LB().levelLabel(LB().xpLevel(x.xp))}</span> ${badge(x.xp)}`;
    const body = rows.map((x, i) => {
      const pos = from + i + 1;
      const cells = xpB
        ? `<td class="num"><b>${fmt(x.xp)}</b></td><td>${lvl(x)}</td><td class="num">${x.wpm ? `${x.wpm} <small class="muted">WPM</small>` : "—"}</td>`
        : `<td class="num"><b>${x.wpm}</b> <small class="muted">WPM</small></td><td class="num">${x.accuracy}%</td><td>${lvl(x)}</td>`;
      return `<tr class="${isMe(x) ? "lb-me" : ""}"><td class="lb-rank">${pos}</td><td>${who(x)}</td>${cells}</tr>`;
    }).join("");
    return `<div class="table-scroll"><table class="lb-table"><caption class="sr-only">${xpB ? "Top typists by XP" : "Top typists by speed"}</caption><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>`;
  }

  /* your own standing; the place and the numbers come from the server */
  function you() {
    const el = $("lbYou"), st = LB().state ? LB().state() : null;
    if (!st || !st.signedIn) { el.innerHTML = `<div class="lb-you2 lb-you-out"><span>Sign in with Google, finish a typing test and you will appear on this board.</span></div>`; return; }
    const xp = localXp(), i = window.TNRanks ? TNRanks.info(xp) : null, p = infoNow.place;
    const mine = rowsNow.find(isMe);
    const bar = i && i.next ? `<div class="lb-prog"><div class="tn-bar"><i style="width:${i.rankPct}%"></i></div><small>${fmt(i.toNext)} XP to ${esc(i.next.name)}</small></div>` : i ? '<div class="lb-prog"><small>Top rank reached</small></div>' : "";
    el.innerHTML = `<div class="lb-you2"><div class="lb-you-pos"><small>YOUR PLACE</small><b>${p ? "#" + fmt(p) : "—"}</b></div><div class="lb-you-st"><span><small>XP</small><b>${fmt(xp)}</b></span><span><small>LEVEL</small><b>${LB().xpLevel(xp)}</b></span>${mine && mine.wpm ? `<span><small>BEST</small><b>${mine.wpm} WPM</b></span>` : ""}${badge(xp)}</div>${bar}</div>`;
  }

  function paint(rows, info) {
    rowsNow = rows; infoNow = info = info || {};
    const from = page * LIMIT;
    const filt = rankFilter === "all" ? "" : ` · ${esc(RANKS().find((r) => r.id === rankFilter).name)}`;
    $("lbCount").textContent = info.label || (rows.length ? `${fmt(from + 1)}–${fmt(from + rows.length)}${totalNow ? " of " + fmt(totalNow) : ""}${filt}` : "");
    pager(info);
    if (info.noYou) $("lbYou").innerHTML = ""; else you();
    const pod = podium(rows);
    $("lbPodium").innerHTML = pod;
    const notice = info.notice || "";
    if (!rows.length) {
      $("lbBody").innerHTML = notice + (rankFilter !== "all"
        ? '<p class="lb-empty">Nobody has reached this rank yet.</p>'
        : board === "xp" ? '<p class="lb-empty">No XP on the board yet. Finish a typing test while signed in to earn some.</p>' : '<p class="lb-empty">No scores yet. Be the first: finish a typing test while signed in.</p>');
      return;
    }
    const rest = pod ? rows.slice(3) : rows;
    $("lbBody").innerHTML = notice + (rest.length ? table(rest, from + (pod ? 3 : 0)) : "");
  }

  function pager(info) {
    const el = $("lbPager"); if (!el) return;
    const pages = totalNow ? Math.max(1, Math.ceil(totalNow / LIMIT)) : page + 1;
    if (info.noYou || pages <= 1) { el.innerHTML = ""; return; }
    const nums = [];
    for (let i = 0; i < pages; i++) if (i === 0 || i === pages - 1 || Math.abs(i - page) <= 2) nums.push(i);
    let html = `<button type="button" class="btn btn-secondary" data-page="${page - 1}" ${page === 0 ? "disabled" : ""}>← Previous</button>`;
    nums.forEach((i, k) => { if (k && i - nums[k - 1] > 1) html += '<span class="muted">…</span>'; html += `<button type="button" class="btn ${i === page ? "btn-primary" : "btn-secondary"}" data-page="${i}" ${i === page ? 'aria-current="page"' : ""}>${i + 1}</button>`; });
    html += `<button type="button" class="btn btn-secondary" data-page="${page + 1}" ${page >= pages - 1 ? "disabled" : ""}>Next →</button>`;
    el.innerHTML = html;
  }

  async function load() {
    const my = ++seq;
    controls();
    $("lbPage").setAttribute("aria-busy", "true");
    // show the last good copy straight away (first page, all ranks), then refresh it
    const cache = page === 0 && rankFilter === "all" ? (board === "xp" ? LB().cachedTopXp() : LB().cachedTop()) : null;
    if (cache && cache.rows.length) { totalNow = cache.total == null ? totalNow : cache.total; paint(cache.rows, { noYou: true, label: "updating…" }); }
    else { $("lbBody").innerHTML = '<div class="lb-skel" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></div>'; $("lbPodium").innerHTML = ""; $("lbYou").innerHTML = ""; $("lbPager").innerHTML = ""; }
    try {
      const range = rankRange(), off = page * LIMIT;
      const rows = await (board === "xp" ? LB().topXp(LIMIT, off, range) : LB().top(LIMIT, off, range));
      if (my !== seq) return;
      totalNow = rows.total == null ? totalNow : rows.total;
      if (!rows.length && page > 0) { page = 0; return load(); }
      paint(rows, {});
      LB().myPlace(board).then((place) => { if (my === seq && place) { infoNow.place = place; you(); } });
    } catch (err) {
      if (my !== seq) return;
      const why = esc(err && err.message ? err.message : "unknown error");
      const retry = '<button class="btn btn-secondary" id="lbRetry" type="button">Try again</button>';
      if (cache && cache.rows.length) paint(cache.rows, { noYou: true, label: `saved copy from ${new Date(cache.t).toLocaleString()}`, notice: `<p class="lb-note">Could not reach the server (${why}), so this is the last list that loaded. ${retry}</p>` });
      else {
        $("lbCount").textContent = "";
        $("lbPodium").innerHTML = ""; $("lbPager").innerHTML = ""; $("lbYou").innerHTML = "";
        $("lbBody").innerHTML = `<div class="lb-error"><b>The leaderboard could not be loaded.</b><p>${why}.</p>${retry}</div>`;
      }
      const rb = $("lbRetry"); if (rb) rb.addEventListener("click", load);
    } finally {
      if (my === seq) $("lbPage").removeAttribute("aria-busy");
    }
  }

  $("lbTabs").addEventListener("click", (e) => {
    const b = e.target.closest("[data-board]");
    if (!b || b.dataset.board === board) return;
    board = b.dataset.board; page = 0; totalNow = null;
    try { history.replaceState(null, "", board === "xp" ? "#xp" : location.pathname + location.search); } catch (_) {}
    load();
  });
  $("lbRanks").addEventListener("click", (e) => {
    const b = e.target.closest("[data-rank]");
    if (!b || b.dataset.rank === rankFilter) return;
    rankFilter = b.dataset.rank; page = 0; totalNow = null;
    load();
  });
  $("lbPager").addEventListener("click", (e) => {
    const b = e.target.closest("[data-page]");
    if (!b || b.disabled) return;
    page = Math.max(0, Number(b.dataset.page) || 0);
    load();
    try { $("lbPage").scrollIntoView({ behavior: "smooth", block: "start" }); } catch (_) {}
  });
  window.addEventListener("hashchange", () => { const n = location.hash === "#xp" ? "xp" : "speed"; if (n !== board) { board = n; page = 0; totalNow = null; load(); } });
  $("lbRefresh").addEventListener("click", load);
  // sign-in / sign-out / XP changes update "your place" without reloading the board
  window.addEventListener("tn:update", () => { if (rowsNow.length && !infoNow.noYou) you(); });
  if (LB() && LB().onChange) LB().onChange(() => { if (rowsNow.length && !infoNow.noYou) { you(); LB().myPlace(board).then((p) => { infoNow.place = p; you(); }); } });
  load();
});
