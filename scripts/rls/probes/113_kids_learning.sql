-- 00113/00114: the games write with the family code only; only parents read.
begin;
\i scripts/rls/seed.sql

insert into kids_progress.access (write_hash)
values (encode(sha256(convert_to('PROBECODE', 'utf8')), 'hex'))
on conflict (id) do update set write_hash = excluded.write_hash;

create or replace function rls.denied(q text) returns boolean language plpgsql as $$
begin execute q; return false;
exception when insufficient_privilege or invalid_authorization_specification then return true; end $$;
grant execute on all functions in schema rls to anon, authenticated;

set local role anon;
select rls.as_anon();
select rls.check('anon with the code writes', public.kids_push('PROBECODE', 'ella',
  '{"days":[{"d":"2026-11-01","a":5,"c":4,"s":60}]}'::jsonb) = 'ok');
select rls.check('wrong code refused', rls.denied($q$select public.kids_push('x', 'ella', '{"days":[]}'::jsonb)$q$));
select rls.check('anon cannot read the report', rls.denied('select public.kids_learning_report()'));
select rls.check('anon cannot read the tables', rls.denied('select * from kids_progress.day'));

set local role authenticated;
select rls.as_kid();
select rls.check('kid cannot read the report', rls.denied('select public.kids_learning_report()'));
select rls.as_guest();
select rls.check('guest cannot read the report', rls.denied('select public.kids_learning_report()'));
select rls.as_revoked();
select rls.check('revoked guest cannot read the report', rls.denied('select public.kids_learning_report()'));
select rls.as_outsider();
select rls.check('outsider cannot read the report', rls.denied('select public.kids_learning_report()'));
select rls.as_owner();
select rls.check('owner cannot read the tables directly', rls.denied('select * from kids_progress.access'));
select rls.check('owner reads both kids', jsonb_array_length(public.kids_learning_report()) = 2);
reset role;
select rls.check('the old link function is gone', to_regprocedure('public.kids_report(text)') is null);
rollback;
