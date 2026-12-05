-- 00120: only parents set the niqqud marks; a game reads only its own kid's
-- marks and only with that kid's token; unknown marks are refused.
begin;
\i scripts/rls/seed.sql

create table rls.tokens as select child, token from kids_progress.token;
grant select on rls.tokens to anon, authenticated;

create or replace function rls.denied(q text) returns boolean language plpgsql as $$
begin execute q; return false;
exception when insufficient_privilege or invalid_authorization_specification then return true; end $$;
create or replace function rls.marks(who text, with_token text) returns jsonb language sql as $$
  select public.kids_marks((select token from rls.tokens where child = with_token), who) $$;
grant execute on all functions in schema rls to anon, authenticated;

-- ---- before anyone set them: null (the game then uses every mark)
set local role anon;
select rls.as_anon();
select rls.check('game: marks not set yet read as null', rls.marks('omer', 'omer')->'marks' = 'null'::jsonb);
select rls.check('anon cannot set marks', rls.denied($q$select public.kids_set_marks('omer', array['kamatz'])$q$));

-- ---- only a parent sets them
set local role authenticated;
select rls.as_kid();
select rls.check('kid cannot set marks', rls.denied($q$select public.kids_set_marks('omer', array['kamatz'])$q$));
select rls.as_guest();
select rls.check('guest cannot set marks', rls.denied($q$select public.kids_set_marks('omer', array['kamatz'])$q$));
select rls.as_revoked();
select rls.check('revoked guest cannot set marks', rls.denied($q$select public.kids_set_marks('omer', array['kamatz'])$q$));
select rls.as_outsider();
select rls.check('outsider cannot set marks', rls.denied($q$select public.kids_set_marks('omer', array['kamatz'])$q$));
select rls.as_owner();
select rls.check('owner sets marks (one copy each, sorted)',
  public.kids_set_marks('omer', array['patah','kamatz','patah']) = array['kamatz','patah']);
select rls.check('owner sees them in the report',
  (select e->'marks' from jsonb_array_elements(public.kids_learning_report()) e where e->>'id' = 'omer')
  = '["kamatz","patah"]'::jsonb);
do $$ begin
  perform public.kids_set_marks('omer', array['kamatz','nope']);
  perform rls.check('an unknown mark is refused', false);
exception when check_violation then perform rls.check('an unknown mark is refused', true); end $$;
do $$ begin
  perform public.kids_set_marks('nobody', array['kamatz']);
  perform rls.check('an unknown child is refused', false);
exception when invalid_parameter_value then perform rls.check('an unknown child is refused', true); end $$;
select rls.check('owner can clear to none', public.kids_set_marks('omer', array[]::text[]) = '{}');
select public.kids_set_marks('omer', array['kamatz','patah','hiriq']);
select rls.check('owner cannot read the child table directly', rls.denied('select * from kids_progress.child'));

-- ---- the game reads with its own token only
set local role anon;
select rls.as_anon();
select rls.check('game reads its marks with its token',
  rls.marks('omer', 'omer')->'marks' = '["hiriq","kamatz","patah"]'::jsonb);
select rls.check('not with the other kid''s token', rls.denied($q$select rls.marks('omer', 'ella')$q$));
select rls.check('wrong token refused', rls.denied($q$select public.kids_marks('x', 'omer')$q$));
select rls.check('no token refused', rls.denied($q$select public.kids_marks(null, 'omer')$q$));
select rls.check('the other kid''s marks untouched', rls.marks('ella', 'ella')->'marks' = 'null'::jsonb);
rollback;
