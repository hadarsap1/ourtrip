-- 00113-00115: a game writes only with its own kid's token; a kid gets only
-- their own token; only parents read the stats.
begin;
\i scripts/rls/seed.sql

-- the seeded kid becomes one of the two who have a game
update members set display_name = 'אלה' where id = '00000000-0000-0000-0000-0000000000b2';
create table rls.tokens as select child, token from kids_progress.token;
grant select on rls.tokens to anon, authenticated;

create or replace function rls.denied(q text) returns boolean language plpgsql as $$
begin execute q; return false;
exception when insufficient_privilege or invalid_authorization_specification then return true; end $$;
create or replace function rls.push(who text, with_token text) returns text language sql as $$
  select public.kids_push((select token from rls.tokens where child = with_token), who,
    '{"days":[{"d":"2026-11-01","a":5,"c":4,"s":60}]}'::jsonb) $$;
grant execute on all functions in schema rls to anon, authenticated;

set local role anon;
select rls.as_anon();
select rls.check('a game writes with its own token', rls.push('ella', 'ella') = 'ok');
select rls.check('not for the other kid', rls.denied($q$select rls.push('omer', 'ella')$q$));
select rls.check('wrong token refused', rls.denied($q$select public.kids_push('x', 'ella', '{"days":[]}'::jsonb)$q$));
select rls.check('no token refused', rls.denied($q$select public.kids_push(null, 'ella', '{"days":[]}'::jsonb)$q$));
select rls.check('anon cannot get a token', rls.denied('select public.kids_game_token()'));
select rls.check('anon cannot read the report', rls.denied('select public.kids_learning_report()'));
select rls.check('anon cannot read the tables', rls.denied('select * from kids_progress.token'));

set local role authenticated;
select rls.as_kid();
select rls.check('kid gets their own token', public.kids_game_token() =
  (select token from rls.tokens where child = 'ella'));
select rls.check('kid cannot read the token table', rls.denied('select * from kids_progress.token'));
select rls.check('kid cannot read the report', rls.denied('select public.kids_learning_report()'));
select rls.as_guest();
select rls.check('guest cannot get a token', rls.denied('select public.kids_game_token()'));
select rls.check('guest cannot read the report', rls.denied('select public.kids_learning_report()'));
select rls.as_revoked();
select rls.check('revoked guest cannot get a token', rls.denied('select public.kids_game_token()'));
select rls.check('revoked guest cannot read the report', rls.denied('select public.kids_learning_report()'));
select rls.as_outsider();
select rls.check('outsider cannot get a token', rls.denied('select public.kids_game_token()'));
select rls.check('outsider cannot read the report', rls.denied('select public.kids_learning_report()'));
select rls.as_owner();
select rls.check('owner gets no kid token', rls.denied('select public.kids_game_token()'));
select rls.check('owner cannot read the token table', rls.denied('select * from kids_progress.token'));
select rls.check('owner reads both kids', jsonb_array_length(public.kids_learning_report()) = 2);
reset role;
update members set display_name = 'Kid' where id = '00000000-0000-0000-0000-0000000000b2';
set local role authenticated;
select rls.as_kid();
select rls.check('a kid without a game gets nothing', public.kids_game_token() is null);
reset role;
select rls.check('the old link function is gone', to_regprocedure('public.kids_report(text)') is null);
select rls.check('the family code is gone', to_regclass('kids_progress.access') is null);
rollback;
