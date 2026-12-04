-- 00119: backup_kids_progress() hands the kids' game progress to backup-drive.
-- Only the service role may call it; no app role (owner, kid, guest) or anon.
begin;
\i scripts/rls/seed.sql

select rls.check('anon cannot call backup_kids_progress',
  not has_function_privilege('anon', 'public.backup_kids_progress()', 'execute'));
select rls.check('authenticated (owner, kid, guest) cannot call backup_kids_progress',
  not has_function_privilege('authenticated', 'public.backup_kids_progress()', 'execute'));
select rls.check('service_role can call backup_kids_progress',
  has_function_privilege('service_role', 'public.backup_kids_progress()', 'execute'));
select rls.check('authenticated cannot call check_backup_freshness',
  not has_function_privilege('authenticated', 'public.check_backup_freshness()', 'execute'));
select rls.check('backup_kids_progress never returns the code hashes',
  (select not (public.backup_kids_progress() ? 'access')));

rollback;
