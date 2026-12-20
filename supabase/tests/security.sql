-- Frokey database regression test. Run AFTER the baseline, in the Supabase SQL Editor (it changes nothing: it ends with ROLLBACK).
-- Every check raises an exception when it fails; "ALL CHECKS PASSED" is printed at the end.
begin;

do $$
declare
  a uuid := '00000000-0000-0000-0000-00000000000a';
  b uuid := '00000000-0000-0000-0000-00000000000b';
  r jsonb; sess uuid; n int; ok boolean;
begin
  insert into auth.users (id, email, aud, role) values (a, 'a@test.local', 'authenticated', 'authenticated'), (b, 'b@test.local', 'authenticated', 'authenticated');

  -- 1. no table is readable or writable by the browser roles
  select count(*) into n from information_schema.role_table_grants
   where table_schema = 'public' and grantee in ('anon', 'authenticated');
  if n > 0 then raise exception 'FAIL: % table grants exist for anon/authenticated', n; end if;
  select count(*) into n from pg_tables t where schemaname = 'public' and not rowsecurity;
  if n > 0 then raise exception 'FAIL: % public tables without RLS', n; end if;

  -- 2. the old client-trusting doors are gone
  select count(*) into n from pg_proc p join pg_namespace s on s.oid = p.pronamespace
   where s.nspname = 'public' and p.proname in ('submit_xp', 'submit_score', 'submit_stats', 'submit_typing_stats');
  if n > 0 then raise exception 'FAIL: legacy submit_* functions still exist'; end if;

  -- 3. internal functions and anonymous callers
  select has_function_privilege('anon', 'public.ensure_profile()', 'execute') into ok;
  if ok then raise exception 'FAIL: anon can execute ensure_profile'; end if;
  select has_function_privilege('authenticated', 'public._award_xp(uuid,text,text,int)', 'execute') into ok;
  if ok then raise exception 'FAIL: authenticated can execute _award_xp'; end if;
  select has_function_privilege('anon', 'public.leaderboard_page(text,int,int,int,int)', 'execute') into ok;
  if not ok then raise exception 'FAIL: anon cannot read the leaderboard'; end if;

  -- 4. act as account A
  perform set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  r := public.ensure_profile();
  if r ->> 'username' is null then raise exception 'FAIL: profile not created'; end if;
  r := public.start_test('time', 30);
  sess := (r ->> 'session')::uuid;

  -- finishing at once is refused (the server measured no time passing)
  r := public.finish_test(sess, 200, 210, 5, 30, array_fill(7, array[30]));
  if r ->> 'status' <> 'rejected' then raise exception 'FAIL: an instant test was accepted: %', r; end if;
  -- the session was single-use
  r := public.finish_test(sess, 200, 210, 5, 30, array_fill(7, array[30]));
  if r ->> 'status' <> 'no-session' then raise exception 'FAIL: a session was reused: %', r; end if;

  -- a real test: pretend it started 31 s ago
  r := public.start_test('time', 30); sess := (r ->> 'session')::uuid;
  update public.test_sessions set started_at = now() - interval '31 seconds' where id = sess;
  r := public.finish_test(sess, 200, 215, 6, 30,
        array[6,8,7,9,6,7,8,7,6,9,7,8,6,7,8,7,9,6,7,8,7,6,8,7,9,7,6,8,7,7]);
  if r ->> 'status' not in ('saved', 'kept') then raise exception 'FAIL: a valid test was refused: %', r; end if;
  if (r ->> 'xp')::int <= 0 then raise exception 'FAIL: no XP for a valid test: %', r; end if;

  -- an impossible speed is refused whatever the browser claims
  r := public.start_test('time', 30); sess := (r ->> 'session')::uuid;
  update public.test_sessions set started_at = now() - interval '31 seconds' where id = sess;
  r := public.finish_test(sess, 5000, 5100, 0, 30, array_fill(30, array[30]));
  if r ->> 'status' <> 'rejected' then raise exception 'FAIL: 1000 WPM was accepted: %', r; end if;

  -- 5. the leaderboard shows no user ids
  r := public.leaderboard_page('speed', 10, 0);
  if r::text like '%user_id%' then raise exception 'FAIL: leaderboard exposes user ids'; end if;

  -- 6. account B cannot see or change A
  perform set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  perform public.ensure_profile();
  r := public.my_stats();
  if (r ->> 'xp')::int <> 0 then raise exception 'FAIL: B sees A''s XP'; end if;
  r := public.save_my_progress('{"typeSettings":{},"evil":1}'::jsonb, null);
  if (r ->> 'dropped')::int <> 1 then raise exception 'FAIL: unknown progress key was kept: %', r; end if;
  r := public.save_my_progress('{"typeSettings":{}}'::jsonb, null);
  if r ->> 'status' <> 'conflict' then raise exception 'FAIL: stale write was not a conflict: %', r; end if;

  raise notice 'ALL CHECKS PASSED';
end $$;

rollback;
