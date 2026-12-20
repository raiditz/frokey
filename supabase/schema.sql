-- =====================================================================
-- Frokey · Supabase database, version 3 (fresh install)
--
-- This file is the single source of truth for the database. supabase/schema.sql is an identical copy kept for people
-- who paste into the SQL Editor (scripts/check-sql.mjs fails if the two ever differ).
--
-- HOW TO INSTALL (new, empty Supabase project):
--   Dashboard -> SQL Editor -> New query -> paste this whole file -> Run.     (or: supabase db push)
-- Do NOT run it on top of a database created by the old v1/v2 files: those had a different, client-trusting design.
-- Export anything you want to keep, then use a new project (or drop the old public objects first).
--
-- DESIGN RULES
--   1. The browser is untrusted. It never writes a table and never sends an XP total, a score or an aggregate.
--   2. Every table is private (RLS on, no policies, no grants to anon / authenticated). The only doors are the RPCs
--      at the bottom, and each one derives what it stores from the signed-in account (auth.uid()).
--   3. XP is a ledger (xp_events). player_stats.xp is only ever changed by _award_xp(), which writes the ledger row
--      and the total together. A given event id can pay once.
--   4. Typing-test results come from server-issued sessions: start_test() opens one, finish_test() closes it. The server
--      measures the time itself, recomputes speed/accuracy, checks the per-second keystroke timing, and then awards
--      XP and achievements. Nothing a browser asserts is used as proof of XP.
--   5. One statistics pipeline: player_stats is updated from accepted results; the community histogram reads it.
--   6. Multiplayer results are NOT accepted here (Firebase cannot call this database from a trusted place).
--      Races are casual and earn no leaderboard XP until a trusted backend finalises them.
-- =====================================================================

-- ---------- 0. clean defaults: nothing is exposed unless granted below ----------
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke execute on functions from anon, authenticated;
alter default privileges revoke execute on functions from public;

-- ---------- 1. profiles: the public face of an account ----------
create table if not exists public.profiles (
  user_id       uuid primary key references auth.users(id) on delete cascade,
  username      text not null,
  display_name  text not null,
  photo_url     text,
  name_changes  timestamptz[] not null default '{}',
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint profiles_username_format check (username ~ '^[a-z0-9_]{3,20}$'),
  constraint profiles_display_name_len check (char_length(display_name) between 1 and 40),
  -- Only Google account pictures are allowed: other people's browsers load this address, so it must not point at an arbitrary server.
  constraint profiles_photo_url check (photo_url is null or (char_length(photo_url) <= 500
    and photo_url ~ '^https://[a-z0-9-]+\.googleusercontent\.com/[A-Za-z0-9._~%/=?&:+-]*$'))
);
create unique index if not exists profiles_username_key on public.profiles (lower(username));

-- a name someone just left stays reserved for them for a week
create table if not exists public.username_holds (
  username   text primary key,                                          -- lower case
  user_id    uuid not null references auth.users(id) on delete cascade, -- who may take it back
  held_until timestamptz not null
);
create index if not exists username_holds_until_idx on public.username_holds (held_until);

-- ---------- 2. player_stats: one row per account, derived from accepted results only ----------
create table if not exists public.player_stats (
  user_id       uuid primary key references auth.users(id) on delete cascade,
  xp            int  not null default 0 check (xp >= 0),
  achievements  int  not null default 0 check (achievements >= 0),
  tests         int  not null default 0 check (tests >= 0),           -- accepted typing tests
  wpm_sum       numeric(14,2) not null default 0,                     -- sums, so averages need no extra table
  acc_sum       numeric(14,2) not null default 0,
  top_wpm       int  not null default 0,                              -- best speed of any accepted test
  top_acc       numeric(5,2) not null default 0,                      -- best accuracy of any accepted test
  best_wpm      int  not null default 0,                              -- leaderboard score: 90%+ accuracy, 15 s or more
  best_acc      numeric(5,2) not null default 0,
  best_dur      int  not null default 0,
  best_at       timestamptz,
  clean_wpm     int  not null default 0,                              -- best speed at 92%+ accuracy (speed achievements)
  clean_tests   int  not null default 0,                              -- 93%+ accuracy, 25 s or more
  record_wpm    int  not null default 0,
  records       int  not null default 0,
  perfect_tests int  not null default 0,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists player_stats_xp_idx    on public.player_stats (xp desc, updated_at asc, user_id) where xp > 0;
create index if not exists player_stats_speed_idx on public.player_stats (best_wpm desc, best_acc desc, best_at asc, user_id) where best_wpm > 0;

-- ---------- 3. accepted typing tests (append-only) and the XP ledger ----------
create table if not exists public.typing_results (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users(id) on delete cascade,
  mode       text not null check (mode in ('time', 'words')),
  target     int  not null,
  duration   numeric(7,2) not null,
  net_chars  int  not null,
  keys       int  not null,
  errors     int  not null,
  wpm        int  not null check (wpm between 0 and 260),
  accuracy   numeric(5,2) not null check (accuracy between 0 and 100),
  created_at timestamptz not null default now()
);
create index if not exists typing_results_user_idx on public.typing_results (user_id, created_at desc);

create table if not exists public.xp_events (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references auth.users(id) on delete cascade,
  event_id   text not null,                                           -- 'test:<result id>', 'rec:<result id>', 'ach:<achievement id>'
  kind       text not null check (kind in ('test', 'record', 'achievement')),
  xp         int  not null check (xp > 0),
  created_at timestamptz not null default now(),
  unique (user_id, event_id)                                          -- an event can pay only once
);
create index if not exists xp_events_user_kind_idx on public.xp_events (user_id, kind, created_at);

-- ---------- 4. achievements the server can verify (from accepted tests and server XP only) ----------
create table if not exists public.achievement_defs (
  id text primary key,
  xp int  not null check (xp >= 0)
);
insert into public.achievement_defs (id, xp) values
  ('tst1', 100), ('onboard', 200), ('tst10', 200), ('tst100', 1000),
  ('rec1', 50), ('rec5', 100), ('ptest1', 100),
  ('s20', 200), ('s30', 300), ('s50', 500), ('s70', 700), ('s100', 2000), ('s120', 300), ('s150', 5000),
  ('t80', 1000),
  ('lv2', 200), ('lv5', 100), ('lv10', 200), ('lv25', 500), ('lv50', 500)
on conflict (id) do update set xp = excluded.xp;

create table if not exists public.user_achievements (
  user_id        uuid not null references auth.users(id) on delete cascade,
  achievement_id text not null references public.achievement_defs(id),
  earned_at      timestamptz not null default now(),
  primary key (user_id, achievement_id)
);

-- ---------- 5. test sessions: issued by the server, used once ----------
create table if not exists public.test_sessions (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users(id) on delete cascade,
  mode       text not null check (mode in ('time', 'words')),
  target     int  not null,                                           -- seconds (time) or words (words)
  started_at timestamptz not null default now()
);
create unique index if not exists test_sessions_user_key on public.test_sessions (user_id);  -- one open test per account

-- ---------- 6. account progress (practice history, lessons, settings): private, versioned, validated ----------
create table if not exists public.user_progress (
  user_id        uuid primary key references auth.users(id) on delete cascade,
  data           jsonb not null default '{}'::jsonb,
  schema_version int   not null default 1,
  updated_at     timestamptz not null default now()
);

-- ---------- 7. cached community histogram ----------
create table if not exists public.distribution_cache (
  id          int primary key check (id in (1, 2)),   -- 1 = typist histogram, 2 = leaderboard totals
  data        jsonb not null,
  computed_at timestamptz not null
);

-- ---------- 8. row level security: on everywhere, no policies, no grants ----------
alter table public.profiles           enable row level security;
alter table public.username_holds     enable row level security;
alter table public.player_stats       enable row level security;
alter table public.typing_results     enable row level security;
alter table public.xp_events          enable row level security;
alter table public.achievement_defs   enable row level security;
alter table public.user_achievements  enable row level security;
alter table public.test_sessions      enable row level security;
alter table public.user_progress      enable row level security;
alter table public.distribution_cache enable row level security;
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;

-- =====================================================================
-- FUNCTIONS. Every one is SECURITY DEFINER with a fixed search_path and derives the user from auth.uid().
-- Names starting with "_" are internal: nobody can call them through the API.
-- =====================================================================

-- ---------- helpers ----------
-- Level L needs 50*(L-1)*L XP in total (same curve as ranks.js).
create or replace function public.tn_level(p_xp int) returns int
language sql immutable set search_path = public, pg_temp as $$
  select greatest(1, floor((1 + sqrt(1 + 4.0 * greatest(coalesce(p_xp, 0), 0) / 50.0)) / 2.0)::int)
$$;

-- XP a finished typing test is worth before the daily limits (same formula the rewards screen shows).
create or replace function public._test_xp(p_words numeric, p_wpm numeric, p_acc numeric) returns numeric
language sql immutable set search_path = public, pg_temp as $$
  select p_words * 1.4 * least(2, 0.3 + p_wpm / 70.0) * (case
    when p_acc >= 99.95 then 1.2 when p_acc >= 98 then 1.1 when p_acc >= 95 then 1.0
    when p_acc >= 90 then 0.8 when p_acc >= 80 then 0.3 else 0 end)
$$;

-- The ONLY way XP changes. Writes the ledger row and the total together; a repeated event id pays nothing.
create or replace function public._award_xp(p_uid uuid, p_event text, p_kind text, p_xp int) returns int
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if p_xp is null or p_xp <= 0 then return 0; end if;
  insert into public.xp_events (user_id, event_id, kind, xp) values (p_uid, p_event, p_kind, p_xp)
    on conflict (user_id, event_id) do nothing;
  if not found then return 0; end if;
  update public.player_stats set xp = xp + p_xp, updated_at = now() where user_id = p_uid;
  return p_xp;
end $$;

-- Grants every achievement the account has earned from verified facts. Returns the newly granted ones: [{"id": "...", "xp": 100}].
-- Level achievements can chain off the XP of earlier ones, so it loops until nothing new appears.
create or replace function public._grant_achievements(p_uid uuid) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_ps public.player_stats%rowtype;
  v_lvl int; v_avg10 numeric; v_n10 int; v_new int; v_pass int;
  v_a record;
  v_out jsonb := '[]'::jsonb;
begin
  for v_pass in 1..4 loop
    select * into v_ps from public.player_stats where user_id = p_uid;
    if not found then exit; end if;
    v_lvl := public.tn_level(v_ps.xp);
    select coalesce(avg(r.wpm), 0), count(*) into v_avg10, v_n10 from (
      select t.wpm from public.typing_results t
       where t.user_id = p_uid and t.accuracy >= 93 and t.duration >= 25
       order by t.created_at desc limit 10) r;
    v_new := 0;
    for v_a in
      select d.id, d.xp from public.achievement_defs d
       where not exists (select 1 from public.user_achievements u where u.user_id = p_uid and u.achievement_id = d.id)
         and (case d.id
           when 'tst1'    then v_ps.tests >= 1
           when 'tst10'   then v_ps.tests >= 10
           when 'tst100'  then v_ps.tests >= 100
           when 'onboard' then v_ps.best_wpm > 0
           when 'rec1'    then v_ps.records >= 1
           when 'rec5'    then v_ps.records >= 5
           when 'ptest1'  then v_ps.perfect_tests >= 1
           when 's20'     then v_ps.clean_wpm >= 20
           when 's30'     then v_ps.clean_wpm >= 30
           when 's50'     then v_ps.clean_wpm >= 50
           when 's70'     then v_ps.clean_wpm >= 70
           when 's100'    then v_ps.clean_wpm >= 100
           when 's120'    then v_ps.clean_wpm >= 120
           when 's150'    then v_ps.clean_wpm >= 150
           when 't80'     then v_n10 >= 10 and v_avg10 >= 80
           when 'lv2'     then v_lvl >= 2
           when 'lv5'     then v_lvl >= 5
           when 'lv10'    then v_lvl >= 10
           when 'lv25'    then v_lvl >= 25
           when 'lv50'    then v_lvl >= 50
           else false end)
    loop
      insert into public.user_achievements (user_id, achievement_id) values (p_uid, v_a.id) on conflict do nothing;
      if found then
        perform public._award_xp(p_uid, 'ach:' || v_a.id, 'achievement', v_a.xp);
        v_new := v_new + 1;
        v_out := v_out || jsonb_build_array(jsonb_build_object('id', v_a.id, 'xp', v_a.xp));
      end if;
    end loop;
    exit when v_new = 0;
  end loop;
  update public.player_stats
     set achievements = (select count(*) from public.user_achievements where user_id = p_uid)
   where user_id = p_uid;
  return v_out;
end $$;

-- ---------- profile ----------
create or replace function public._profile_json(p public.profiles, created boolean default false) returns jsonb
language sql stable set search_path = public, pg_temp as $$
  select jsonb_build_object(
    'user_id', p.user_id, 'username', p.username, 'display_name', p.display_name, 'photo_url', p.photo_url,
    'created', created, 'changes_limit', 3,
    'changes_remaining', greatest(0, 3 - (select count(*) from unnest(p.name_changes) t where t > now() - interval '7 days')),
    'next_change_at', (select min(t) + interval '7 days' from unnest(p.name_changes) t where t > now() - interval '7 days')
  )
$$;

-- First sign-in builds the profile from the Google account. Safe to call on every page load.
create or replace function public.ensure_profile() returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_uid uuid := auth.uid();
  v_u auth.users%rowtype;
  v_p public.profiles%rowtype;
  v_stem text; v_cand text; v_n int := 0; v_dn text; v_ph text;
begin
  if v_uid is null then raise exception 'Sign in first.'; end if;
  select * into v_p from public.profiles where user_id = v_uid;
  if found then return public._profile_json(v_p, false); end if;

  select * into v_u from auth.users where id = v_uid;
  -- The first name is NOT built from the email address (usernames are public). 'typist' + 6 digits; people change it in their profile.
  v_stem := 'typist';
  v_cand := v_stem || floor(random() * 900000 + 100000)::int;
  v_dn := v_cand;
  v_ph := coalesce(v_u.raw_user_meta_data ->> 'avatar_url', v_u.raw_user_meta_data ->> 'picture');
  if v_ph is not null and (char_length(v_ph) > 500 or v_ph !~ '^https://[a-z0-9-]+\.googleusercontent\.com/[A-Za-z0-9._~%/=?&:+-]*$') then v_ph := null; end if;

  loop
    if not exists (select 1 from public.profiles where lower(username) = v_cand)
       and not exists (select 1 from public.username_holds where username = v_cand and held_until > now()) then
      begin
        insert into public.profiles (user_id, username, display_name, photo_url) values (v_uid, v_cand, v_dn, v_ph)
          returning * into v_p;
        return public._profile_json(v_p, true);
      exception when unique_violation then
        select * into v_p from public.profiles where user_id = v_uid;   -- another tab created it first
        if found then return public._profile_json(v_p, false); end if;
      end;
    end if;
    v_n := v_n + 1;
    if v_n > 25 then raise exception 'Could not pick a free username. Choose one in your profile.'; end if;
    v_cand := v_stem || floor(random() * 900000 + 100000)::int;
  end loop;
end $$;

-- Which of these usernames are taken or held? (signed-in only; at most 20 names)
create or replace function public.taken_usernames(p_names text[]) returns setof text
language sql stable security definer set search_path = public, pg_temp as $$
  select lower(x) from unnest(p_names[1:20]) x
   where auth.uid() is not null
     and (exists (select 1 from public.profiles p where lower(p.username) = lower(x) and p.user_id is distinct from auth.uid())
       or exists (select 1 from public.username_holds h where h.username = lower(x) and h.held_until > now() and h.user_id is distinct from auth.uid()));
$$;

-- Name, username (3 changes per 7 days) and whether to show the Google picture.
create or replace function public.save_profile(p_username text, p_display_name text, p_photo_url text default null) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_uid uuid := auth.uid();
  v_p public.profiles%rowtype;
  v_uname text := lower(trim(coalesce(p_username, '')));
  v_dname text := trim(coalesce(p_display_name, ''));
  v_used int;
begin
  if v_uid is null then raise exception 'Sign in first.'; end if;
  if v_uname !~ '^[a-z0-9_]{3,20}$' then raise exception 'Use 3–20 letters, numbers, or underscores.'; end if;
  if v_uname in ('admin','administrator','root','support','moderator','staff','system','official','typenets','frokey','null','undefined','anonymous')
     or v_uname like 'typist%' and v_uname <> coalesce((select username from public.profiles where user_id = v_uid), '') then
    raise exception 'That username is reserved. Please pick another.';
  end if;
  if char_length(v_dname) not between 1 and 40 then raise exception 'Name must be 1–40 characters.'; end if;
  if p_photo_url is not null and (char_length(p_photo_url) > 500
     or p_photo_url !~ '^https://[a-z0-9-]+\.googleusercontent\.com/[A-Za-z0-9._~%/=?&:+-]*$') then
    raise exception 'That picture address is not valid.';
  end if;

  select * into v_p from public.profiles where user_id = v_uid for update;
  if not found then raise exception 'Profile not found. Reload the page and try again.'; end if;

  if v_uname <> v_p.username then
    delete from public.username_holds where held_until <= now();
    v_p.name_changes := array(select t from unnest(v_p.name_changes) t where t > now() - interval '30 days');
    select count(*) into v_used from unnest(v_p.name_changes) t where t > now() - interval '7 days';
    if v_used >= 3 then raise exception 'You have used all 3 username changes this week.'; end if;
    if exists (select 1 from public.profiles where lower(username) = v_uname and user_id <> v_uid)
       or exists (select 1 from public.username_holds where username = v_uname and held_until > now() and user_id <> v_uid) then
      raise exception 'That username is already taken.';
    end if;
    insert into public.username_holds (username, user_id, held_until) values (lower(v_p.username), v_uid, now() + interval '7 days')
      on conflict (username) do update set user_id = excluded.user_id, held_until = excluded.held_until;
    delete from public.username_holds where username = v_uname and user_id = v_uid;
    v_p.name_changes := array_append(v_p.name_changes, now());
  end if;

  begin
    update public.profiles
       set username = v_uname, display_name = v_dname, photo_url = p_photo_url,
           name_changes = v_p.name_changes, updated_at = now()
     where user_id = v_uid returning * into v_p;
  exception when unique_violation then
    raise exception 'That username is already taken.';
  end;
  return public._profile_json(v_p, false);
end $$;

-- "Erase everything" in Settings: progress, XP, results and the leaderboard entry go; the account and profile stay.
create or replace function public.reset_my_stats() returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  delete from public.test_sessions     where user_id = auth.uid();
  delete from public.typing_results    where user_id = auth.uid();
  delete from public.xp_events         where user_id = auth.uid();
  delete from public.user_achievements where user_id = auth.uid();
  delete from public.player_stats      where user_id = auth.uid();
  delete from public.user_progress     where user_id = auth.uid();
end $$;

-- Deleting the auth user cascades to every table above.
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = public, auth, pg_temp as $$
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  delete from auth.users where id = auth.uid();
end $$;

-- ---------- typing tests ----------
-- Called by the browser when the first key of a test is pressed. The server remembers when that happened.
-- p_mode: 'time' (p_target = seconds) or 'words' (p_target = number of words).
create or replace function public.start_test(p_mode text, p_target int) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_uid uuid := auth.uid();
  v_id uuid;
begin
  if v_uid is null then return jsonb_build_object('status', 'signed-out'); end if;
  if not exists (select 1 from public.profiles where user_id = v_uid) then return jsonb_build_object('status', 'no-profile'); end if;
  if p_mode is null or p_target is null
     or not ((p_mode = 'time' and p_target between 10 and 600) or (p_mode = 'words' and p_target between 5 and 100)) then
    return jsonb_build_object('status', 'bad-input');
  end if;
  insert into public.test_sessions (user_id, mode, target, started_at) values (v_uid, p_mode, p_target, now())
    on conflict (user_id) do update
      set id = gen_random_uuid(), mode = excluded.mode, target = excluded.target, started_at = excluded.started_at
    returning id into v_id;
  return jsonb_build_object('status', 'ok', 'session', v_id);
end $$;

-- Called when a test ends. The browser sends what it counted; the server checks it against the clock and against itself,
-- recomputes speed and accuracy, then records the result and pays XP / achievements.
--   p_net_chars  correct characters in the final text      p_keys    characters typed        p_errors  wrong characters typed
--   p_duration   seconds the browser measured              p_per_sec characters typed in each second of the test
create or replace function public.finish_test(p_session uuid, p_net_chars int, p_keys int, p_errors int, p_duration numeric, p_per_sec int[])
returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_uid uuid := auth.uid();
  v_s public.test_sessions%rowtype;
  v_ps public.player_stats%rowtype;
  v_elapsed numeric; v_dur numeric; v_wpm int; v_acc numeric; v_words numeric;
  v_nb int; v_tsum numeric; v_tmax int; v_tmin int; v_tavg numeric; v_tsd numeric; v_active int;
  v_day timestamptz := date_trunc('day', now() at time zone 'utc') at time zone 'utc';
  v_res uuid;
  v_eligible boolean; v_better boolean; v_clean boolean; v_beaten boolean; v_perfect boolean; v_is_record boolean := false;
  v_new_clean int; v_new_record int;
  v_xp_raw numeric; v_xp_test int := 0; v_xp_rec int := 0; v_room numeric;
  v_today_test int; v_today_all int; v_rec_today int; v_n_today int;
  v_ach jsonb; v_gain int := 0; v_total int; v_status text;
begin
  if v_uid is null then return jsonb_build_object('status', 'signed-out'); end if;
  if not exists (select 1 from public.profiles where user_id = v_uid) then return jsonb_build_object('status', 'no-profile'); end if;
  if p_session is null then return jsonb_build_object('status', 'no-session'); end if;

  select * into v_s from public.test_sessions where id = p_session and user_id = v_uid for update;
  if not found then return jsonb_build_object('status', 'no-session'); end if;
  delete from public.test_sessions where id = v_s.id;                       -- single use, even if the result is rejected below
  v_elapsed := extract(epoch from (now() - v_s.started_at));

  -- what the browser claims must be internally consistent
  if p_net_chars is null or p_keys is null or p_errors is null or p_duration is null or p_per_sec is null
     or p_net_chars < 0 or p_errors < 0 or p_errors > p_keys or p_keys + 3 < p_net_chars then
    return jsonb_build_object('status', 'rejected', 'reason', 'bad-input');
  end if;

  -- time: the server measured it, the browser's number is only used (and capped) as a hint
  if v_elapsed < 2 then return jsonb_build_object('status', 'rejected', 'reason', 'too-fast'); end if;
  if v_s.mode = 'time' then
    if v_elapsed > v_s.target + 900 then return jsonb_build_object('status', 'rejected', 'reason', 'expired'); end if;
    if v_elapsed >= v_s.target - 3 then
      v_dur := v_s.target;                                                   -- ran the full time
    else                                                                     -- finished the whole text early (very fast typists)
      v_dur := v_elapsed + least(4, greatest(0, p_duration - v_elapsed));
    end if;
  else
    if v_elapsed > 3600 then return jsonb_build_object('status', 'rejected', 'reason', 'expired'); end if;
    if p_net_chars < v_s.target * 2 or p_net_chars > v_s.target * 20 then
      return jsonb_build_object('status', 'rejected', 'reason', 'bad-length');
    end if;
    v_dur := v_elapsed + least(4, greatest(0, p_duration - v_elapsed));      -- never shorter than what the server saw
  end if;

  v_wpm := round(p_net_chars / 5.0 / (v_dur / 60.0));
  v_acc := case when p_keys > 0 then round((p_keys - p_errors) * 100.0 / p_keys, 2) else 100 end;
  if v_wpm > 260 or p_keys > v_dur * 22 + 20 then return jsonb_build_object('status', 'rejected', 'reason', 'implausible'); end if;

  -- timing envelope: one keystroke count per second; must add up, stay human, and not be a flat line
  v_nb := coalesce(array_length(p_per_sec, 1), 0);
  if v_nb < 1 or v_nb > 700 or v_nb < floor(v_dur) - 2 or v_nb > ceil(v_dur) + 2 then
    return jsonb_build_object('status', 'rejected', 'reason', 'bad-timing');
  end if;
  select coalesce(sum(x), 0), coalesce(max(x), 0), coalesce(min(x), 0), coalesce(avg(x), 0), coalesce(stddev_pop(x), 0),
         count(*) filter (where x > 0)
    into v_tsum, v_tmax, v_tmin, v_tavg, v_tsd, v_active
    from unnest(p_per_sec) as x;
  if v_tmin < 0 or v_tmax > 30 or abs(v_tsum - p_keys) > greatest(5, p_keys * 0.05) then
    return jsonb_build_object('status', 'rejected', 'reason', 'bad-timing');
  end if;
  if v_nb >= 10 and (v_tavg <= 0 or v_tsd / v_tavg < 0.06 or v_active < v_nb * 0.5) then
    return jsonb_build_object('status', 'rejected', 'reason', 'bad-timing');
  end if;

  -- too short to count at all (also keeps trivial one-word "perfect" runs out of the statistics)
  v_words := round(p_net_chars / 5.0);
  if v_words < 5 or v_dur < 5 then return jsonb_build_object('status', 'rejected', 'reason', 'too-short'); end if;
  -- a real run cannot finish within 5 seconds of the previous one: stops scripts that loop the endpoint
  if exists (select 1 from public.typing_results where user_id = v_uid and created_at > now() - interval '5 seconds') then
    return jsonb_build_object('status', 'rejected', 'reason', 'cooldown');
  end if;

  select count(*) into v_n_today from public.typing_results where user_id = v_uid and created_at >= v_day;
  if v_n_today >= 500 then return jsonb_build_object('status', 'rejected', 'reason', 'daily-limit'); end if;

  -- ---- accepted: record it ----
  insert into public.typing_results (user_id, mode, target, duration, net_chars, keys, errors, wpm, accuracy)
    values (v_uid, v_s.mode, v_s.target, round(v_dur, 2), p_net_chars, p_keys, p_errors, v_wpm, v_acc)
    returning id into v_res;
  insert into public.player_stats (user_id) values (v_uid) on conflict (user_id) do nothing;
  select * into v_ps from public.player_stats where user_id = v_uid for update;

  v_eligible := v_acc >= 90 and v_dur >= 15 and v_wpm >= 1;
  v_better   := v_eligible and (v_ps.best_wpm < v_wpm or (v_ps.best_wpm = v_wpm and v_ps.best_acc < v_acc));
  v_clean    := v_acc >= 93 and v_dur >= 25;
  v_perfect  := v_acc >= 99.95 and v_dur >= 25;
  v_new_clean := v_ps.clean_tests + (case when v_clean then 1 else 0 end);
  v_beaten := v_clean and v_wpm >= 25 and v_ps.record_wpm > 0 and v_wpm >= v_ps.record_wpm + 2 and v_new_clean > 5;
  v_new_record := v_ps.records + (case when v_beaten then 1 else 0 end);

  -- ---- XP: soft daily limit on test XP (full rate up to 2,500, then 40%), hard daily ceiling of 12,000 on test + record XP ----
  select coalesce(sum(xp) filter (where kind = 'test'), 0), coalesce(sum(xp) filter (where kind in ('test', 'record')), 0),
         count(*) filter (where kind = 'record')
    into v_today_test, v_today_all, v_rec_today
    from public.xp_events where user_id = v_uid and created_at >= v_day and kind in ('test', 'record');
  v_xp_raw := public._test_xp(v_words, v_wpm, v_acc);
  v_room := greatest(0, 2500 - v_today_test);
  if v_xp_raw > v_room then v_xp_raw := v_room + (v_xp_raw - v_room) * 0.4; end if;
  v_xp_test := least(round(v_xp_raw)::int, greatest(0, 12000 - v_today_all));
  if v_beaten and v_rec_today < 2 then
    v_xp_rec := least(greatest(20, least(100, round(v_wpm * 0.8)::int)), greatest(0, 12000 - v_today_all - v_xp_test));
  end if;

  update public.player_stats set
    tests = tests + 1, wpm_sum = wpm_sum + v_wpm, acc_sum = acc_sum + v_acc,
    top_wpm = greatest(top_wpm, v_wpm), top_acc = greatest(top_acc, v_acc),
    best_wpm = case when v_better then v_wpm else best_wpm end,
    best_acc = case when v_better then v_acc else best_acc end,
    best_dur = case when v_better then round(v_dur)::int else best_dur end,
    best_at  = case when v_better then now() else best_at end,
    clean_wpm = case when v_acc >= 92 and (v_words >= 15 or v_dur >= 20) then greatest(clean_wpm, v_wpm) else clean_wpm end,
    clean_tests = v_new_clean,
    record_wpm = case when v_clean then greatest(record_wpm, v_wpm) else record_wpm end,
    records = v_new_record,
    perfect_tests = perfect_tests + (case when v_perfect then 1 else 0 end),
    updated_at = now()
   where user_id = v_uid;

  v_gain := public._award_xp(v_uid, 'test:' || v_res, 'test', v_xp_test);
  if v_xp_rec > 0 then v_gain := v_gain + public._award_xp(v_uid, 'rec:' || v_res, 'record', v_xp_rec); end if;
  v_is_record := v_beaten;
  v_ach := public._grant_achievements(v_uid);
  select xp into v_total from public.player_stats where user_id = v_uid;

  -- keep each account's history bounded (aggregates live in player_stats, so nothing is lost)
  if v_ps.tests % 50 = 49 then
    delete from public.typing_results where user_id = v_uid and id in (
      select id from public.typing_results where user_id = v_uid order by created_at desc offset 1000);
  end if;

  v_status := case when v_better then 'saved' when v_eligible then 'kept' else 'ineligible' end;
  return jsonb_build_object('status', v_status, 'wpm', v_wpm, 'accuracy', v_acc, 'best', greatest(v_ps.best_wpm, case when v_better then v_wpm else 0 end),
    'record', v_is_record, 'xp_gain', v_gain, 'xp', v_total, 'achievements', v_ach);
end $$;

-- Everything the rewards screen needs about this account, as the server sees it.
create or replace function public.my_stats() returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_uid uuid := auth.uid();
  v_ps public.player_stats%rowtype;
  v_ach jsonb;
begin
  if v_uid is null then return jsonb_build_object('status', 'signed-out'); end if;
  select coalesce(jsonb_object_agg(achievement_id, floor(extract(epoch from earned_at) * 1000)::bigint), '{}'::jsonb)
    into v_ach from public.user_achievements where user_id = v_uid;
  select * into v_ps from public.player_stats where user_id = v_uid;
  if not found then
    return jsonb_build_object('status', 'ok', 'xp', 0, 'level', 1, 'tests', 0, 'best_wpm', 0, 'best_acc', 0, 'achievements', v_ach);
  end if;
  return jsonb_build_object('status', 'ok', 'xp', v_ps.xp, 'level', public.tn_level(v_ps.xp), 'tests', v_ps.tests,
    'best_wpm', v_ps.best_wpm, 'best_acc', v_ps.best_acc, 'achievements', v_ach);
end $$;

-- ---------- leaderboard: the only public data, and only these fields ----------
-- NOT declared STABLE: it refreshes the cached totals (an INSERT), which PostgreSQL forbids inside a stable function.
-- p_board 'speed' (everyone with a qualifying test, fastest first) or 'xp' (everyone with XP). Up to 200 people per page.
-- p_min_xp / p_max_xp optionally keep one rank's XP range (min inclusive, max exclusive) across ALL pages, not just the one on screen.
create or replace function public.leaderboard_page(p_board text, p_limit int default 100, p_offset int default 0,
                                                   p_min_xp int default 0, p_max_xp int default null) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_lim int := greatest(1, least(coalesce(p_limit, 100), 200));
  v_off int := greatest(0, least(coalesce(p_offset, 0), 100000));
  v_min int := greatest(0, coalesce(p_min_xp, 0));
  v_max int := p_max_xp;
  v_total int; v_rows jsonb; v_c public.distribution_cache%rowtype;
begin
  if p_board not in ('xp', 'speed') then return jsonb_build_object('status', 'bad-board'); end if;
  if v_min = 0 and v_max is null then
    -- Counting a huge table on every page view is the expensive part, so the unfiltered totals are cached for a minute (row 2).
    select * into v_c from public.distribution_cache where id = 2;
    -- only one caller recomputes; the others keep serving the previous numbers (no stampede when the minute is up)
    if not found or (v_c.computed_at < now() - interval '60 seconds' and pg_try_advisory_xact_lock(7002)) then
      insert into public.distribution_cache (id, data, computed_at)
        values (2, jsonb_build_object('xp', (select count(*) from public.player_stats where xp > 0),
                                      'speed', (select count(*) from public.player_stats where best_wpm > 0)), now())
        on conflict (id) do update set data = excluded.data, computed_at = excluded.computed_at
        returning * into v_c;
    end if;
    v_total := (v_c.data ->> p_board)::int;
  elsif p_board = 'xp' then
    select count(*) into v_total from public.player_stats where xp > 0 and xp >= v_min and (v_max is null or xp < v_max);
  else
    select count(*) into v_total from public.player_stats where best_wpm > 0 and xp >= v_min and (v_max is null or xp < v_max);
  end if;

  if p_board = 'xp' then
    select coalesce(jsonb_agg(jsonb_build_object('name', r.display_name, 'username', r.username, 'photo_url', r.photo_url,
             'wpm', r.best_wpm, 'accuracy', r.best_acc, 'xp', r.xp) order by r.rn), '[]'::jsonb)
      into v_rows from (
        select p.display_name, p.username, p.photo_url, s.best_wpm, s.best_acc, s.xp,
               row_number() over (order by s.xp desc, s.updated_at asc, s.user_id asc) as rn
          from public.player_stats s join public.profiles p on p.user_id = s.user_id
         where s.xp > 0 and s.xp >= v_min and (v_max is null or s.xp < v_max)
         order by s.xp desc, s.updated_at asc, s.user_id asc
         limit v_lim offset v_off) r;
  else
    select coalesce(jsonb_agg(jsonb_build_object('name', r.display_name, 'username', r.username, 'photo_url', r.photo_url,
             'wpm', r.best_wpm, 'accuracy', r.best_acc, 'xp', r.xp) order by r.rn), '[]'::jsonb)
      into v_rows from (
        select p.display_name, p.username, p.photo_url, s.best_wpm, s.best_acc, s.xp,
               row_number() over (order by s.best_wpm desc, s.best_acc desc, s.best_at asc, s.user_id asc) as rn
          from public.player_stats s join public.profiles p on p.user_id = s.user_id
         where s.best_wpm > 0 and s.xp >= v_min and (v_max is null or s.xp < v_max)
         order by s.best_wpm desc, s.best_acc desc, s.best_at asc, s.user_id asc
         limit v_lim offset v_off) r;
  end if;
  return jsonb_build_object('status', 'ok', 'total', v_total, 'rows', v_rows);
end $$;

-- The signed-in account's own place on a board (1 = first), or null when it is not on the board.
create or replace function public.leaderboard_place(p_board text) returns int
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare
  v_uid uuid := auth.uid();
  v_s public.player_stats%rowtype;
  v_n int;
begin
  if v_uid is null then return null; end if;
  select * into v_s from public.player_stats where user_id = v_uid;
  if not found then return null; end if;
  if p_board = 'xp' then
    if v_s.xp <= 0 then return null; end if;
    select count(*) + 1 into v_n from public.player_stats o
     where o.xp > 0 and (o.xp > v_s.xp or (o.xp = v_s.xp and (o.updated_at < v_s.updated_at
           or (o.updated_at = v_s.updated_at and o.user_id < v_s.user_id))));
  elsif p_board = 'speed' then
    if v_s.best_wpm <= 0 then return null; end if;
    select count(*) + 1 into v_n from public.player_stats o
     where o.best_wpm > 0 and (o.best_wpm > v_s.best_wpm or (o.best_wpm = v_s.best_wpm and (o.best_acc > v_s.best_acc
           or (o.best_acc = v_s.best_acc and (o.best_at < v_s.best_at or (o.best_at = v_s.best_at and o.user_id < v_s.user_id))))));
  else
    return null;
  end if;
  return v_n;
end $$;

-- Anonymous histogram of all typists (counts only). Speed: 151 buckets (0..150 WPM). Accuracy: 101 buckets (50.0..100 % in 0.5 steps).
-- Only accounts with at least 3 accepted tests count. The result is cached for 10 minutes, so it is cheap however often it is requested.
create or replace function public.typist_distribution() returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_c public.distribution_cache%rowtype;
  v_d jsonb;
begin
  select * into v_c from public.distribution_cache where id = 1;
  if found and v_c.computed_at > now() - interval '10 minutes' then return v_c.data; end if;
  if found and not pg_try_advisory_xact_lock(7001) then return v_c.data; end if;   -- someone else is recomputing: serve the old numbers

  with s as (
    select (wpm_sum / tests) as avg_wpm, (acc_sum / tests) as avg_acc, top_wpm::numeric as top_wpm, top_acc
      from public.player_stats where tests >= 3),
  sp as (select g as b from generate_series(0, 150) g),
  ac as (select g as b from generate_series(0, 100) g)
  select jsonb_build_object(
    'n', (select count(*) from s),
    'avg_wpm', (select coalesce(jsonb_agg(coalesce(x.c, 0) order by sp.b), '[]'::jsonb) from sp
                left join (select least(150, floor(avg_wpm)::int) as b, count(*) as c from s group by 1) x on x.b = sp.b),
    'top_wpm', (select coalesce(jsonb_agg(coalesce(x.c, 0) order by sp.b), '[]'::jsonb) from sp
                left join (select least(150, floor(top_wpm)::int) as b, count(*) as c from s group by 1) x on x.b = sp.b),
    'avg_acc', (select coalesce(jsonb_agg(coalesce(x.c, 0) order by ac.b), '[]'::jsonb) from ac
                left join (select least(100, greatest(0, floor((avg_acc - 50) * 2)::int)) as b, count(*) as c from s group by 1) x on x.b = ac.b),
    'top_acc', (select coalesce(jsonb_agg(coalesce(x.c, 0) order by ac.b), '[]'::jsonb) from ac
                left join (select least(100, greatest(0, floor((top_acc - 50) * 2)::int)) as b, count(*) as c from s group by 1) x on x.b = ac.b)
  ) into v_d;

  insert into public.distribution_cache (id, data, computed_at) values (1, v_d, now())
    on conflict (id) do update set data = excluded.data, computed_at = excluded.computed_at;
  return v_d;
end $$;

-- ---------- progress sync (optimistic concurrency + validation) ----------
create or replace function public.get_my_progress() returns jsonb
language plpgsql stable security definer set search_path = public, pg_temp as $$
declare v_r public.user_progress%rowtype;
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  select * into v_r from public.user_progress where user_id = auth.uid();
  if not found then return null; end if;
  return jsonb_build_object('data', v_r.data, 'updated_at', v_r.updated_at, 'schema_version', v_r.schema_version);
end $$;

-- p_expected is the updated_at the browser last saw (null when it saw no saved progress). If the account has moved on since,
-- nothing is written and {"status":"conflict"} comes back: the browser pulls, merges and tries again.
-- Only known keys of the expected kind are stored; anything else is dropped and counted in "dropped".
create or replace function public.save_my_progress(p_data jsonb, p_expected timestamptz default null) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  v_uid uuid := auth.uid();
  v_cur public.user_progress%rowtype;
  v_clean jsonb := '{}'::jsonb;
  v_k text; v_v jsonb; v_t text; v_cap int; v_dropped int := 0;
  v_stamp timestamptz := clock_timestamp();
  v_kinds constant jsonb := jsonb_build_object(
    'typeSettings', 'object', 'typingHistory', 'array', 'keyStatsV1', 'object', 'unlockStateV1', 'object',
    'lessonProgressV2', 'object', 'lessonProgressV3', 'object', 'customProgressV1', 'object', 'customLessonsV1', 'array',
    'uiStats', 'object', 'typenets_rewards_v2', 'object', 'typepilotSoloHighScores', 'array', 'typepilotMultiHighScores', 'array',
    'typepilotTestSeconds', 'number', 'frokeyTestMode_v1', 'string', 'frokeyTestWords_v1', 'number',
    'typenetsTypingTheme_v1', 'string', 'typenetsGhostRawCps_v1', 'any', 'frokeyClearedAt_v1', 'number');
begin
  if v_uid is null then raise exception 'Sign in first.'; end if;
  if p_data is null or jsonb_typeof(p_data) <> 'object' then raise exception 'Invalid progress data.'; end if;
  if pg_column_size(p_data) > 3000000 then raise exception 'Progress data is too large.'; end if;
  -- at most one save per 2 seconds per account (the browser batches its saves, so a normal session never hits this)
  if exists (select 1 from public.user_progress where user_id = v_uid and updated_at > clock_timestamp() - interval '2 seconds') then
    return jsonb_build_object('status', 'too-fast');
  end if;

  for v_k, v_v in select key, value from jsonb_each(p_data) loop
    v_t := v_kinds ->> v_k;
    if v_t is null then v_dropped := v_dropped + 1; continue; end if;                       -- unknown key
    if v_t <> 'any' and jsonb_typeof(v_v) <> v_t then v_dropped := v_dropped + 1; continue; end if;   -- wrong kind of value
    if v_t = 'string' and char_length(v_v #>> '{}') > 200 then v_dropped := v_dropped + 1; continue; end if;
    if pg_column_size(v_v) > 1500000 then v_dropped := v_dropped + 1; continue; end if;                  -- one oversized value
    if v_t = 'array' then
      v_cap := case v_k when 'typingHistory' then 2500 when 'customLessonsV1' then 500 else 200 end;
      if jsonb_array_length(v_v) > v_cap then v_dropped := v_dropped + 1; continue; end if;
    end if;
    v_clean := v_clean || jsonb_build_object(v_k, v_v);
  end loop;

  select * into v_cur from public.user_progress where user_id = v_uid for update;
  if found then
    if p_expected is null or v_cur.updated_at <> p_expected then
      return jsonb_build_object('status', 'conflict', 'updated_at', v_cur.updated_at);
    end if;
    update public.user_progress set data = v_clean, schema_version = 1, updated_at = v_stamp where user_id = v_uid;
  else
    if p_expected is not null then return jsonb_build_object('status', 'conflict', 'updated_at', null); end if;
    begin
      insert into public.user_progress (user_id, data, schema_version, updated_at) values (v_uid, v_clean, 1, v_stamp);
    exception when unique_violation then                                                       -- another device created it first
      select * into v_cur from public.user_progress where user_id = v_uid;
      return jsonb_build_object('status', 'conflict', 'updated_at', v_cur.updated_at);
    end;
  end if;
  return jsonb_build_object('status', 'saved', 'updated_at', v_stamp, 'dropped', v_dropped);
end $$;

-- =====================================================================
-- PERMISSIONS: start from nothing, then open exactly these doors.
-- =====================================================================
revoke all on all functions in schema public from public, anon, authenticated;

grant execute on function
  public.ensure_profile(),
  public.save_profile(text, text, text),
  public.taken_usernames(text[]),
  public.reset_my_stats(),
  public.delete_my_account(),
  public.start_test(text, int),
  public.finish_test(uuid, int, int, int, numeric, int[]),
  public.my_stats(),
  public.leaderboard_place(text),
  public.get_my_progress(),
  public.save_my_progress(jsonb, timestamptz)
to authenticated;

grant execute on function
  public.leaderboard_page(text, int, int, int, int),
  public.typist_distribution()
to anon, authenticated;
