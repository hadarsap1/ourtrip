-- rollback for 00114: the column returns empty; restoring the open link also
-- needs the old kids_report function and a new key hash.
alter table kids_progress.access add column if not exists view_hash text;
