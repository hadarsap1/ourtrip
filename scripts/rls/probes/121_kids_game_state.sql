-- 00121: a game reads and writes only its own kid's progress, with that kid's
-- token, and never over a newer version; only parents get a kid's token.
begin;
\i scripts/rls/seed.sql

create table rls.tokens as select child, token from kids_progress.token;
grant select on rls.tokens to anon, authenticated;
create or replace function rls.denied(q text) returns boolean language plpgsql as $$
begin execute q; return false;
exception when insufficient_privilege or invalid_authorization_specification then return true; end $$;
create or replace function rls.tok(c text) returns text language sql as $$ select token from rls.tokens where child = c $$;
grant execute on all functions in schema rls to anon, authenticated;

set local role anon;
select rls.as_anon();
select rls.check('game: nothing saved yet', public.kids_state_get(rls.tok('omer'), 'omer') = '{"state":null,"v":0}'::jsonb);
select rls.check('game: writes over the version it read',
  public.kids_state_put(rls.tok('omer'), 'omer', '{"passed":{"0":1}}', 0) = '{"ok":true,"v":1}'::jsonb);
select rls.check('game: a write over an older version is refused and names the new one',
  public.kids_state_put(rls.tok('omer'), 'omer', '{"passed":{}}', 0) = '{"ok":false,"v":1}'::jsonb);
select rls.check('game: the refused write changed nothing',
  public.kids_state_get(rls.tok('omer'), 'omer') = '{"state":{"passed":{"0":1}},"v":1}'::jsonb);
select rls.check('game: a write with no version is refused',
  (public.kids_state_put(rls.tok('omer'), 'omer', '{}', null)->>'ok')::boolean = false);
select rls.check('not with the other kid''s token (read)', rls.denied($q$select public.kids_state_get(rls.tok('ella'), 'omer')$q$));
select rls.check('not with the other kid''s token (write)', rls.denied($q$select public.kids_state_put(rls.tok('ella'), 'omer', '{}', 1)$q$));
select rls.check('wrong token refused', rls.denied($q$select public.kids_state_get('x', 'omer')$q$));
select rls.check('no token refused', rls.denied($q$select public.kids_state_put(null, 'omer', '{}', 1)$q$));
do $$ begin
  perform public.kids_state_put(rls.tok('omer'), 'omer', '[1]', 1);
  perform rls.check('a state that is not an object is refused', false);
exception when invalid_parameter_value then perform rls.check('a state that is not an object is refused', true); end $$;
select rls.check('the other kid untouched', public.kids_state_get(rls.tok('ella'), 'ella') = '{"state":null,"v":0}'::jsonb);
select rls.check('anon cannot get a kid''s token', rls.denied($q$select public.kids_game_token_for('omer')$q$));

set local role authenticated;
select rls.as_kid();
select rls.check('kid cannot get a token for a game', rls.denied($q$select public.kids_game_token_for('omer')$q$));
select rls.as_guest();
select rls.check('guest cannot get a token for a game', rls.denied($q$select public.kids_game_token_for('omer')$q$));
select rls.as_revoked();
select rls.check('revoked guest cannot get a token for a game', rls.denied($q$select public.kids_game_token_for('omer')$q$));
select rls.as_outsider();
select rls.check('outsider cannot get a token for a game', rls.denied($q$select public.kids_game_token_for('omer')$q$));
select rls.as_owner();
select rls.check('owner gets each kid''s own token', public.kids_game_token_for('omer') = rls.tok('omer')
  and public.kids_game_token_for('ella') = rls.tok('ella'));
select rls.check('owner gets nothing for an unknown kid', public.kids_game_token_for('nobody') is null);
select rls.check('owner still cannot read the tables', rls.denied('select * from kids_progress.child'));
rollback;
