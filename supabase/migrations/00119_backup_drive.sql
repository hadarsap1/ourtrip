-- 00119: daily backup to Google Drive (DECISIONS #87, Hadar 04/12/2026).
--
-- backup-drive copies the texts (every table but the vault and live
-- credentials) and the podcast audio to the owner's Google Drive every night.
-- This migration:
--   1. lets that function read the kids' game progress, which lives in the
--      kids_progress schema the API does not expose (00113) and so was in no
--      backup at all;
--   2. schedules backup-drive daily;
--   3. makes check_backup_freshness watch both backups, daily.
--
-- RLS: no table is created and no policy changes. backup_kids_progress() is
-- service_role only (revoked from public, anon and authenticated); it returns
-- the children and their daily stats, never kids_progress.access (the code
-- hashes) or kids_progress.token.

-- ============ 1. kids' game progress for the backup ============

create or replace function public.backup_kids_progress()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'child', coalesce((select jsonb_agg(to_jsonb(c) order by c.id) from kids_progress.child c), '[]'::jsonb),
    'day',   coalesce((select jsonb_agg(to_jsonb(d) order by d.child, d.day) from kids_progress.day d), '[]'::jsonb)
  );
$$;

comment on function public.backup_kids_progress() is
  'For backup-drive (00119): the kids'' game progress (kids_progress.child and .day) as jsonb. '
  'Service role only. Never returns kids_progress.access or .token.';

revoke execute on function public.backup_kids_progress() from public, anon, authenticated;
grant execute on function public.backup_kids_progress() to service_role;

-- ============ 2. schedule: daily 02:30 UTC ============
-- 04:30/05:30 in Israel, before the family's day starts in most time zones
-- of the trip; after backup-weekly (Sunday 03:00) would not matter - they are
-- independent.

select cron.unschedule('backup-drive')
where exists (select 1 from cron.job where jobname = 'backup-drive');

select cron.schedule(
  'backup-drive',
  '30 2 * * *',
  $job$
  select net.http_post(
    url := public.functions_base_url() || '/backup-drive',
    headers := public.cron_secret_header(),
    body := '{}'::jsonb
  );
  $job$
);

-- ============ 3. freshness: both backups, daily ============
-- Weekly: newest backup-*.json older than 8 days (unchanged rule; now ignores
-- drive/last-ok.json, which would otherwise make a dead weekly backup look
-- fresh). Drive: drive/last-ok.json older than 2 days, or never written.
-- Runs daily now: a missing Drive backup should be known the next morning.
-- A stale weekly backup also pushes daily until fixed - that is the point.

create or replace function public.check_backup_freshness()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_newest timestamptz;
  v_age_days numeric;
  v_drive timestamptz;
  v_drive_age numeric;
  v_trip uuid;
  v_weekly jsonb;
  v_drive_res jsonb;
begin
  select id into v_trip from trips where is_active limit 1;

  -- weekly backup (backup-weekly → backups/backup-*.json)
  select max(created_at) into v_newest
  from storage.objects
  where bucket_id = 'backups' and name like 'backup-%';

  if v_newest is null then
    perform net.http_post(
      url := public.functions_base_url() || '/push-send',
      headers := public.cron_secret_header(),
      body := jsonb_build_object('type', 'backup-stale', 'age_days', -1, 'trip_id', v_trip)
    );
    v_weekly := jsonb_build_object('ok', false, 'reason', 'no backups at all');
  else
    v_age_days := extract(epoch from (now() - v_newest)) / 86400.0;
    if v_age_days <= 8 then
      v_weekly := jsonb_build_object('ok', true, 'age_days', round(v_age_days, 2));
    else
      perform net.http_post(
        url := public.functions_base_url() || '/push-send',
        headers := public.cron_secret_header(),
        body := jsonb_build_object('type', 'backup-stale', 'age_days', round(v_age_days, 1), 'trip_id', v_trip)
      );
      v_weekly := jsonb_build_object('ok', false, 'age_days', round(v_age_days, 2));
    end if;
  end if;

  -- Drive backup (backup-drive → backups/drive/last-ok.json on success)
  select coalesce(updated_at, created_at) into v_drive
  from storage.objects
  where bucket_id = 'backups' and name = 'drive/last-ok.json';

  v_drive_age := case when v_drive is null then null
                      else extract(epoch from (now() - v_drive)) / 86400.0 end;

  if v_drive_age is null or v_drive_age > 2 then
    perform net.http_post(
      url := public.functions_base_url() || '/push-send',
      headers := public.cron_secret_header(),
      body := jsonb_build_object('type', 'backup-stale', 'kind', 'drive',
                                 'age_days', coalesce(round(v_drive_age, 1), -1), 'trip_id', v_trip)
    );
    v_drive_res := jsonb_build_object('ok', false, 'age_days', round(v_drive_age, 2));
  else
    v_drive_res := jsonb_build_object('ok', true, 'age_days', round(v_drive_age, 2));
  end if;

  return jsonb_build_object('weekly', v_weekly, 'drive', v_drive_res);
end;
$$;

comment on function public.check_backup_freshness() is
  'Daily guard (00026, 00119): pushes the owners when the weekly backup is older than 8 days '
  'or the Google Drive backup has not succeeded for 2 days. Exists because cron reports '
  'success for a merely-queued net.http_post, so a failing backup is otherwise invisible.';

revoke execute on function public.check_backup_freshness() from public, anon, authenticated;

-- 05:00 UTC daily, after backup-drive (02:30) has had time to finish.
select cron.unschedule('backup-freshness')
where exists (select 1 from cron.job where jobname = 'backup-freshness');

select cron.schedule(
  'backup-freshness',
  '0 5 * * *',
  $job$ select public.check_backup_freshness(); $job$
);
