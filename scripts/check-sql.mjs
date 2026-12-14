#!/usr/bin/env node
/* Static checks for the database files (no database needed). Run:  node scripts/check-sql.mjs
   - supabase/schema.sql must be byte-identical to the newest migration (one source of truth)
   - every table has row level security enabled and is never granted to anon / authenticated
   - every SECURITY DEFINER function pins its search_path and has an explicit grant decision
   - "_internal" functions are never granted; $$ blocks and begin/end are balanced */
import { readFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
const root = join(dirname(fileURLToPath(import.meta.url)), "..", "supabase");
const migs = readdirSync(join(root, "migrations")).filter((f) => f.endsWith(".sql")).sort();
const base = readFileSync(join(root, "migrations", migs[migs.length - 1]), "utf8");
const snap = readFileSync(join(root, "schema.sql"), "utf8");
const errs = [];
const fail = (m) => errs.push(m);

if (migs.length !== 1) fail(`expected exactly one baseline migration, found ${migs.length}: ${migs.join(", ")}`);
if (base !== snap) fail("supabase/schema.sql differs from the newest migration (copy it over)");

const code = base.replace(/--.*$/gm, "");
const tables = [...code.matchAll(/create table if not exists public\.(\w+)/g)].map((m) => m[1]);
for (const t of tables) {
  if (!new RegExp(`alter table public\\.${t}\\s+enable row level security`).test(code)) fail(`table ${t}: RLS not enabled`);
  if (new RegExp(`grant[^;]*public\\.${t}[^;]*to[^;]*(anon|authenticated)`, "i").test(code)) fail(`table ${t}: granted to a client role`);
}
if (/create policy/i.test(code)) fail("policies found: tables are meant to be private (no policies)");

const fns = [...code.matchAll(/create or replace function public\.(\w+)\(([^)]*)\)([\s\S]*?)\$\$([\s\S]*?)\$\$;/g)];
const grants = [...code.matchAll(/grant execute on function([\s\S]*?)to (anon, authenticated|authenticated);/g)].map((m) => m[1]).join("\n");
for (const [, name, , head] of fns) {
  if (!/set search_path\s*=\s*public/.test(head)) fail(`function ${name}: search_path not pinned`);
  const granted = new RegExp(`public\\.${name}\\(`).test(grants);
  const internal = name.startsWith("_") || name === "tn_level";
  if (internal && granted && name.startsWith("_")) fail(`internal function ${name} is granted to clients`);
  if (!internal && !granted) fail(`function ${name}: no grant (clients could not call it, or the grant was forgotten)`);
}
const defs = fns.filter(([, , , h]) => /security definer/i.test(h)).length;
const dd = (code.match(/\$\$/g) || []).length;
if (dd % 2) fail("unbalanced $$ delimiters");
for (const [, name, , head, body] of fns)
  if (/language plpgsql/i.test(head) && !/^\s*(declare[\s\S]*?)?begin[\s\S]*\bend\s*$/i.test(body)) fail(`function ${name}: PL/pgSQL body is not wrapped in begin ... end`);
for (const gone of ["submit_xp", "submit_score", "submit_stats", "submit_typing_stats", "xp_leaderboard", "tn_effective_xp"])
  if (code.includes(gone)) fail(`legacy object still present: ${gone}`);
if (/drop table/i.test(code)) fail("destructive DROP TABLE in the baseline");

console.log(`${tables.length} tables, ${fns.length} functions (${defs} security definer)`);
if (errs.length) { console.error("FAILED:\n - " + errs.join("\n - ")); process.exit(1); }
console.log("SQL checks passed.");
