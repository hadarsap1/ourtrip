-- 00125: Ella's English chat (decision #99). The same kid-chat function and
-- tables as the spelling chat (00123), with two English characters. Only the
-- persona list changes; the token check, the AI budget, the daily cap (shared
-- with the spelling chat), the 30-day transcript and the owners-only report
-- stay as they are. On an English message the fixes column holds
-- [{wrong: what she said, right: how to say it better, why: ''}].

alter table kids_progress.chat_message drop constraint if exists chat_message_persona_check;
alter table kids_progress.chat_message add constraint chat_message_persona_check
  check (persona in ('camel', 'owl', 'dolphin', 'unicorn', 'parrot', 'panda'));
