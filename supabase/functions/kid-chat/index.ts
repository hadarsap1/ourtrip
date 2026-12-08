// kid-chat: Ella's spelling chat (decision 96). The game sends her new message
// with a short history; a character answers, and the words she misspelled
// come back as fixes the game marks on her message. With an English character
// (decision 99) the answer is simple English, its Hebrew translation, and
// "better": how to say her message right, when it needed it.
//
// Deployed with verify_jwt=false: the game runs on the tablet with no OurTrip
// session, only the kid's game token (00115). The token is checked in the
// database by kids_chat_reserve, which also holds the trip's monthly AI budget
// (00053) and a daily cap of its own; every database call here uses the
// service role, and kids_chat_reserve / kids_chat_save are granted to it only.
//
// What the model returns is not trusted: a fix is kept only if its wrong word
// is one she actually wrote and its right word is a plain Hebrew word
// (_shared/kidChat.ts), and the game escapes everything it shows.

import Anthropic from "npm:@anthropic-ai/sdk";
import { createClient } from "npm:@supabase/supabase-js@2";
import { recordAi } from "../_shared/aiBudget.ts";
import {
  ANSWER_SCHEMA,
  cleanHistory,
  dropLatin,
  EN_ANSWER_SCHEMA,
  englishSystemPrompt,
  hasLatin,
  isEnglishPersona,
  isPersona,
  KID_CHAT_DAILY_CAP,
  KID_CHAT_EFFORT,
  KID_CHAT_MAX_TEXT,
  KID_CHAT_MODEL,
  modelMessages,
  parseAnswer,
  parseEnglishAnswer,
  systemPrompt,
} from "../_shared/kidChat.ts";

const FN = "kid-chat";
/** The kids whose game has the chat, and the name the character calls them. */
const CHAT_KIDS: Record<string, string> = { ella: "אלה" };
/** ...and in the English chat (decision 99). */
const EN_NAMES: Record<string, string> = { ella: "Ella" };
/** What the character says when the model declines to answer. */
const DECLINED = "בואי נדבר על משהו אחר. מה הדבר הכי מעניין שראית היום?";
const DECLINED_EN = {
  reply: "Let's talk about something else! What animal did you see today?",
  he: "בואי נדבר על משהו אחר! איזו חיה ראית היום?",
  better: "",
};

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const reply = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return reply({ ok: false, error: "method" }, 405);

  let body: { token?: unknown; child?: unknown; persona?: unknown; history?: unknown; text?: unknown };
  try {
    body = await req.json();
  } catch {
    return reply({ ok: false, error: "bad request" }, 400);
  }
  const child = typeof body.child === "string" ? body.child : "";
  const token = typeof body.token === "string" ? body.token : "";
  const text = typeof body.text === "string" ? body.text.trim() : "";
  const name = Object.hasOwn(CHAT_KIDS, child) ? CHAT_KIDS[child] : null;
  if (!name || !token || !isPersona(body.persona) || !text || text.length > KID_CHAT_MAX_TEXT) {
    return reply({ ok: false, error: "bad request" }, 400);
  }
  const persona = body.persona;
  const history = cleanHistory(body.history);

  if (!Deno.env.get("ANTHROPIC_API_KEY")) return reply({ ok: false, error: "not_configured" }, 503);
  const service = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

  // the token, the monthly budget and today's cap; fails closed
  const { data: gate, error: gateError } = await service.rpc("kids_chat_reserve", {
    p_code: token,
    p_child: child,
    p_daily_cap: KID_CHAT_DAILY_CAP,
  });
  if (gateError || !gate || typeof gate !== "object") {
    console.error(`${FN}: kids_chat_reserve unavailable`);
    return reply({ ok: false, error: "not_configured" }, 503);
  }
  const g = gate as { ok?: boolean; reason?: string; member_id?: string };
  if (!g.ok || !g.member_id) {
    const reason = g.reason === "ai_budget" || g.reason === "ai_daily_limit" ? g.reason : "forbidden";
    return reply({ ok: false, error: reason }, reason === "forbidden" ? 403 : 429);
  }

  const failed = (err: unknown) => {
    console.error(`${FN}: anthropic call failed:`, (err as Error).message);
    if (/credit balance is too low|insufficient/i.test((err as Error).message ?? "")) {
      return reply({ ok: false, error: "no_credit" }, 402);
    }
    return reply({ ok: false, error: "ai_failed" }, 502);
  };

  // the English chat (decision 99): simple English, its Hebrew, and "better"
  if (isEnglishPersona(persona)) {
    let enResponse;
    try {
      enResponse = await new Anthropic().messages.create({
        model: KID_CHAT_MODEL,
        max_tokens: 2000,
        system: englishSystemPrompt(persona, EN_NAMES[child] ?? "Ella"),
        messages: modelMessages(history, text),
        output_config: { effort: KID_CHAT_EFFORT, format: { type: "json_schema", schema: EN_ANSWER_SCHEMA } },
      });
    } catch (err) {
      return failed(err);
    }
    await recordAi(g.member_id, FN, [enResponse]);
    let en: { reply: string; he: string; better: string } | null;
    if (enResponse.stop_reason === "refusal") en = DECLINED_EN;
    else {
      const block = enResponse.content.find((b) => b.type === "text");
      en = block && block.type === "text" ? parseEnglishAnswer(block.text, text) : null;
    }
    if (!en) return reply({ ok: false, error: "ai_failed" }, 502);
    // the transcript keeps "better" in the fixes column, as {wrong: what she said, right: better},
    // so /learning shows it the way it shows a spelling fix
    const { error: enSaveError } = await service.rpc("kids_chat_save", {
      p_child: child,
      p_persona: persona,
      p_kid: text,
      p_fixes: en.better ? [{ wrong: text, right: en.better, why: "" }] : [],
      p_bot: en.reply,
    });
    if (enSaveError) console.error(`${FN}: kids_chat_save failed`);
    return reply({ ok: true, reply: en.reply, he: en.he, better: en.better, fixes: [] });
  }

  const ask = () =>
    new Anthropic().messages.create({
      model: KID_CHAT_MODEL,
      max_tokens: 2000,
      system: systemPrompt(persona, name),
      messages: modelMessages(history, text),
      output_config: { effort: KID_CHAT_EFFORT, format: { type: "json_schema", schema: ANSWER_SCHEMA } },
    });
  const read = (r: Anthropic.Message) => {
    if (r.stop_reason === "refusal") return { reply: DECLINED, fixes: [] };
    const block = r.content.find((b) => b.type === "text");
    return block && block.type === "text" ? parseAnswer(block.text, text) : null;
  };

  let response;
  try {
    response = await ask();
  } catch (err) {
    return failed(err);
  }
  await recordAi(g.member_id, FN, [response]);
  let answer = read(response);

  // English slipped into the reply: ask once more (same reservation), then drop
  // whatever Latin is left. Her fixes come from the first answer unless the
  // retry has an answer of its own.
  if (answer && hasLatin(answer.reply)) {
    try {
      const again = await ask();
      await recordAi(g.member_id, FN, [again]);
      const second = read(again);
      if (second && !hasLatin(second.reply)) answer = second;
    } catch (err) {
      console.error(`${FN}: retry failed:`, (err as Error).message);
    }
    if (hasLatin(answer.reply)) answer = { ...answer, reply: dropLatin(answer.reply) || DECLINED };
  }
  if (!answer) return reply({ ok: false, error: "ai_failed" }, 502);

  const { error: saveError } = await service.rpc("kids_chat_save", {
    p_child: child,
    p_persona: persona,
    p_kid: text,
    p_fixes: answer.fixes,
    p_bot: answer.reply,
  });
  // the chat goes on even if the transcript could not be kept
  if (saveError) console.error(`${FN}: kids_chat_save failed`);

  return reply({ ok: true, reply: answer.reply, fixes: answer.fixes });
});
