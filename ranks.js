/* Frokey ranks + levels: the one place that turns XP into a level number and a rank (Newbie … Legend).
   Shared by the rewards engine (rewards.js), the leaderboard (leaderboard.js, leaderboard-page.js) and the
   game-style home screens (game-themes.js). The same thresholds are mirrored in supabase/migrations/20260401000000_xp_ranks.sql.
   Level L needs 50·(L-1)·L XP in total (level 14 ≈ 10,000 XP, level 100 ≈ 495,000 XP). */
(function () {
  "use strict";
  /* min = XP needed for the rank. Edit the numbers here to re-balance the ladder. */
  var RANKS = [
    { id: "newbie", name: "Newbie", min: 0, icon: "🌱", color: "#8b95a7" },
    { id: "mid", name: "Mid-typist", min: 10000, icon: "⌨️", color: "#2fb386" },
    { id: "pro", name: "Pro", min: 30000, icon: "⚡", color: "#3b82f6" },
    { id: "advance", name: "Advance", min: 75000, icon: "🚀", color: "#8b5cf6" },
    { id: "master", name: "Master", min: 150000, icon: "🎓", color: "#f97316" },
    { id: "expert", name: "Expert", min: 300000, icon: "💎", color: "#ef4444" },
    { id: "legend", name: "Legend", min: 500000, icon: "👑", color: "#f5b301" }
  ];
  function need(L) { return 50 * (L - 1) * L; }
  function level(xp) {
    xp = Math.max(0, Number(xp) || 0);
    var L = 1;
    while (xp >= need(L + 1)) L++;
    return L;
  }
  /* Full picture for one XP total: level, rank, progress inside the level and towards the next rank. */
  function info(xp) {
    xp = Math.max(0, Math.floor(Number(xp) || 0));
    var L = level(xp), lo = need(L), hi = need(L + 1), i = 0;
    for (var k = 0; k < RANKS.length; k++) if (xp >= RANKS[k].min) i = k;
    var r = RANKS[i], nx = RANKS[i + 1] || null;
    return {
      xp: xp, level: L, into: xp - lo, span: hi - lo, pct: Math.round(((xp - lo) / (hi - lo)) * 100),
      rank: r, rankIndex: i, next: nx,
      toNext: nx ? nx.min - xp : 0,
      rankPct: nx ? Math.min(100, Math.round(((xp - r.min) / (nx.min - r.min)) * 100)) : 100
    };
  }
  function rank(xp) { return info(xp).rank; }
  window.TNRanks = { RANKS: RANKS, need: need, level: level, info: info, rank: rank };
})();
