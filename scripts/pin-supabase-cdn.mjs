#!/usr/bin/env node
/* Pins the Supabase script tag in every HTML file to an exact version (a floating "@2" means a new upstream release reaches
   your visitors untested). Usage:
     node scripts/pin-supabase-cdn.mjs              look up the newest 2.x release that is at least 14 days old (needs internet)
     node scripts/pin-supabase-cdn.mjs 2.x.y        use exactly this version (offline)
   Test sign-in on the site afterwards. Re-run with a newer version when you choose to upgrade. */
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
const root = join(dirname(fileURLToPath(import.meta.url)), "..");
let version = process.argv[2];
if (!version) {
  const r = await fetch("https://registry.npmjs.org/@supabase/supabase-js");
  if (!r.ok) { console.error("Could not read the npm registry: pass a version explicitly."); process.exit(1); }
  const j = await r.json(), cutoff = Date.now() - 14 * 864e5;
  version = Object.keys(j.versions).filter((v) => /^2\.\d+\.\d+$/.test(v) && Date.parse(j.time[v]) < cutoff)
    .sort((a, b) => { const x = a.split(".").map(Number), y = b.split(".").map(Number); return x[1] - y[1] || x[2] - y[2]; }).pop();
}
if (!/^2\.\d+\.\d+$/.test(version || "")) { console.error("Version must look like 2.x.y"); process.exit(1); }
let n = 0;
for (const f of readdirSync(root).filter((f) => f.endsWith(".html"))) {
  const s = readFileSync(join(root, f), "utf8");
  const t = s.replace(/https:\/\/cdn\.jsdelivr\.net\/npm\/@supabase\/supabase-js@[^"'\s]+/g, `https://cdn.jsdelivr.net/npm/@supabase/supabase-js@${version}`);
  if (t !== s) { writeFileSync(join(root, f), t); n++; }
}
console.log(`Pinned @supabase/supabase-js@${version} in ${n} file(s).`);
