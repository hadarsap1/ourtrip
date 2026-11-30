-- rollback for 00113: removes the parents' report. The stats tables and
-- kids_push stay, because the games keep sending to them.
drop function if exists public.kids_learning_report();
