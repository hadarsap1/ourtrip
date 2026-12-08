"use client";

import { useCallback, useEffect, useState } from "react";
import { LoadFailed } from "@/components/LoadFailed";
import { SegmentedControl } from "@/components/SegmentedControl";
import { Button } from "@/components/ui/Button";
import { PageHeader } from "@/components/ui/PageHeader";
import { ScreenSkeleton } from "@/components/ui/Skeleton";
import { useOfflineStatus } from "@/components/OfflineBanner";
import { Chip } from "@/components/ui/Chip";
import { loadGameTokenFor, loadKidChats, loadLearning, saveReadingMarks } from "@/lib/data/learning";
import { formatDate, formatShortDate, todayISO } from "@/lib/format";
import {
  activeMarks,
  CHAT_KIDS,
  chatDays,
  dayRows,
  gameFor,
  gameLink,
  READING_MARK_KIDS,
  READING_MARKS,
  toggleMark,
  weekSummary,
  type ChatLine,
  type DayRow,
  type LearningChild,
  type ReadingMark,
} from "@/lib/learning";
import { shareFile } from "@/lib/shareFile";
import { strings } from "@/lib/strings";
import { useMember } from "@/lib/useMember";
import { readWorkbooks, workbookPdf, type Workbook } from "@/lib/workbook";

const s = strings.learning;
const REFRESH_MS = 60_000;
const percentText =(p: number | null) => (p === null ? "-" : `${p}%`);

/** One measure per chart, one hue; a tap names the day. Oldest on the left. */
function DayChart({
  title,
  rows,
  value,
  detail,
}: {
  title: string;
  rows: DayRow[];
  value: (r: DayRow) => number;
  detail: (r: DayRow) => string;
}) {
  const [picked, setPicked] = useState<DayRow | null>(null);
  const max = Math.max(0, ...rows.map(value));
  const text = (r: DayRow) => `${formatShortDate(r.d)}: ${detail(r)}`;
  return (
    <div className="space-y-1">
      <h3 className="font-bold text-ink">{title}</h3>
      <p aria-live="polite" className="min-h-5 text-sm text-muted">
        {picked ? text(picked) : s.chartHint.replace("{max}", String(max))}
      </p>
      <div dir="ltr" className="flex h-28 items-end gap-0.5 border-b border-line">
        {rows.map((r) => (
          // 30 columns cannot each be 44px wide on a phone; the table below
          // carries the same numbers
          <button
            key={r.d}
            type="button"
            data-tap-exempt
            aria-label={text(r)}
            onClick={() => setPicked(r)}
            className={`flex h-full flex-1 items-end ${picked?.d === r.d ? "bg-paper-deep" : ""}`}
          >
            <span
              className="block w-full rounded-t bg-sea"
              style={{ height: value(r) ? `${Math.max(3, (value(r) / max) * 100)}%` : 0 }}
            />
          </button>
        ))}
      </div>
      <div dir="ltr" className="flex justify-between text-xs text-muted">
        <span>{formatShortDate(rows[0].d)}</span>
        <span>{formatShortDate(rows[rows.length - 1].d)}</span>
      </div>
    </div>
  );
}

const card = "space-y-3 rounded-card bg-surface p-4 shadow-soft";

/** The kid's spelling chats (00123), day by day; kids_chat_report refuses
 *  every role but owner. Each day opens on a tap: the words marked show in
 *  red with the right spelling beside them. */
function ChatCard({ child }: { child: LearningChild }) {
  const [lines, setLines] = useState<ChatLine[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let alive = true;
    void loadKidChats()
      .then((l) => alive && setLines(l))
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
    };
  }, []);
  const days = lines ? chatDays(lines, child.id) : [];
  const personas: Record<string, string> = s.chatPersona;
  return (
    <section className={card}>
      <h2 className="text-lg font-extrabold text-ink">{s.chatTitle.replace("{name}", child.name)}</h2>
      <p className="text-sm text-muted">{s.chatHint}</p>
      {!lines && failed && <p className="text-sm text-warning">{s.chatFailed}</p>}
      {lines && days.length === 0 && <p className="text-ink-soft">{s.chatNone}</p>}
      {days.map((d) => (
        <details key={d.day} className="rounded-2xl bg-paper-deep p-3">
          <summary className="cursor-pointer font-bold text-ink">
            {s.chatDay
              .replace("{date}", formatDate(d.day))
              .replace("{n}", String(d.messages))
              .replace("{f}", String(d.fixed))}
          </summary>
          {d.talks.map((t) => (
            <div key={t.persona} className="mt-3">
              <h3 className="text-sm font-bold text-ink-soft">{personas[t.persona] ?? t.persona}</h3>
              <ul className="mt-1 space-y-2">
                {t.lines.map((l, i) => (
                  <li
                    key={l.id ?? i}
                    className={`max-w-[85%] rounded-2xl p-2 text-ink ${
                      l.who === "kid" ? "me-auto bg-surface" : "ms-auto bg-sea/10"
                    }`}
                  >
                    <p>{l.body}</p>
                    {l.who === "kid" && l.fixes.length > 0 && (
                      <p className="mt-1 text-sm">
                        {l.fixes.map((f) => (
                          <span key={f.wrong} className="me-3 inline-block">
                            <s className="text-danger">{f.wrong}</s> ← <b>{f.right}</b>
                          </span>
                        ))}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </details>
      ))}
    </section>
  );
}

/** The class workbook from the game, made into a PDF as soon as the card
 *  shows, so the share tap opens the sheet (WhatsApp to the teacher) at once. */
function WorkbookCard({ book, name }: { book: Workbook; name: string }) {
  const [made, setMade] = useState<{ file: File; preview: string } | null>(null);
  const [status, setStatus] = useState("");
  const fill = (t: string) =>
    t
      .replace("{book}", book.t)
      .replace("{name}", name)
      .replace("{n}", String(book.first))
      .replace("{total}", String(book.total))
      .replace("{date}", formatDate(book.done || todayISO()));
  useEffect(() => {
    let alive = true;
    workbookPdf(
      book,
      { title: fill(s.pdfTitle), summary: fill(s.pdfSummary), legend: s.pdfLegend },
      fill(s.pdfFile).replace(/[\\/:*?"<>|]/g, ""),
    )
      .then((m) => alive && setMade(m))
      .catch(() => alive && setStatus(s.workbookFailed));
    return () => {
      alive = false;
    };
    // the card is keyed by the snapshot, so one run per workbook is enough
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <section className={card}>
      <div>
        <h2 className="text-lg font-extrabold text-ink">
          {s.workbook}: <bdi>{book.t}</bdi>
        </h2>
        <p className="text-sm text-muted">{book.done ? fill(s.workbookDone) : s.workbookOpen}</p>
      </div>
      <p className="text-ink">{fill(s.workbookFirst)}</p>
      {made && (
        // a JPEG data URL drawn here from checked data, never markup
        // eslint-disable-next-line @next/next/no-img-element
        <img src={made.preview} alt={s.workbookPreview} className="w-full rounded-2xl border border-line" />
      )}
      <Button
        loading={!made && !status}
        disabled={!made}
        onClick={() => {
          if (!made) return;
          void shareFile(made.file).then((r) =>
            setStatus(r === "shared" ? s.workbookShared : r === "saved" ? s.workbookSaved : ""),
          );
        }}
      >
        {s.workbookShare}
      </Button>
      <p aria-live="polite" className="min-h-5 text-sm text-muted">
        {status}
      </p>
    </section>
  );
}

/** The niqqud marks the kid knows (00120). Each tap saves at once; the game
 *  pulls them the next time it opens online. Shown before any practice came
 *  in, so the parents can set them before the first game. */
function MarksCard({ child }: { child: LearningChild }) {
  const { online } = useOfflineStatus();
  const [marks, setMarks] = useState(() => activeMarks(child.marks));
  const [set, setSet] = useState(Array.isArray(child.marks));
  const [status, setStatus] = useState("");
  const [saving, setSaving] = useState(false);
  const tap = (mark: ReadingMark) => {
    if (saving || !online) return;
    const next = toggleMark(marks, mark);
    if (next.length === 0) return setStatus(s.marksNone);
    const before = marks;
    setMarks(new Set(next));
    setSaving(true);
    setStatus(s.marksSaving);
    saveReadingMarks(child.id, next)
      .then(() => {
        setSet(true);
        setStatus(s.marksSaved);
      })
      .catch(() => {
        setMarks(before);
        setStatus(s.marksFailed);
      })
      .finally(() => setSaving(false));
  };
  return (
    <section className={card}>
      <div>
        <h2 className="text-lg font-extrabold text-ink">{s.marksTitle.replace("{name}", child.name)}</h2>
        <p className="text-sm text-muted">
          {set
            ? s.marksCount.replace("{n}", String(marks.size)).replace("{total}", String(READING_MARKS.length))
            : s.marksUnset}
        </p>
      </div>
      <p className="text-sm text-ink-soft">{s.marksHint}</p>
      <div className="flex flex-wrap gap-2">
        {READING_MARKS.map((m) => (
          <Chip key={m} selected={marks.has(m)} disabled={!online} onClick={() => tap(m)} className="min-h-11">
            <span aria-hidden="true" className="text-lg leading-none">
              {s.mark[m].sample}
            </span>
            {s.mark[m].name}
          </Chip>
        ))}
      </div>
      <p aria-live="polite" className="min-h-5 text-sm text-muted">
        {online ? status : s.marksOffline}
      </p>
    </section>
  );
}

/** The kid's game on this (parent's) device, with the kid's token: the game
 *  then reads and writes the same progress as the tablet (00121). */
function PlayCard({ child, url }: { child: LearningChild; url: string }) {
  const { online } = useOfflineStatus();
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  // the game is a page of this app (decision 90): the same window, so an
  // installed app does not hand it to the browser
  const open = () => {
    setBusy(true);
    setStatus("");
    loadGameTokenFor(child.id)
      .then((token) => {
        window.location.href = gameLink(url, token);
      })
      .catch(() => {
        setStatus(s.playFailed);
        setBusy(false);
      });
  };
  return (
    <section className={card}>
      <div>
        <h2 className="text-lg font-extrabold text-ink">{s.playTitle.replace("{name}", child.name)}</h2>
        <p className="text-sm text-muted">{s.playHint}</p>
      </div>
      <Button loading={busy} disabled={!online} onClick={open}>
        {s.playOpen}
      </Button>
      <p aria-live="polite" className="min-h-5 text-sm text-muted">
        {online ? status : s.playOffline}
      </p>
    </section>
  );
}

function ChildReport({ child }: { child: LearningChild }) {
  const rows = dayRows(child.days, todayISO());
  const week = weekSummary(rows);
  const active = rows.filter((r) => r.a || r.s).reverse();
  const weak = child.snapshot?.weak ?? [];
  const groups = child.snapshot?.groups ?? [];
  const books = readWorkbooks(child.snapshot);
  const game = gameFor(child.name);
  const playCard = game ? <PlayCard child={child} url={game.url} /> : null;
  const marksCard = READING_MARK_KIDS.has(child.id) ? (
    <MarksCard key={JSON.stringify(child.marks ?? null)} child={child} />
  ) : null;
  const chatCard = CHAT_KIDS.has(child.id) ? <ChatCard child={child} /> : null;
  if (!child.updated)
    return (
      <>
        <p className={`${card} text-ink-soft`}>{s.nothingYet.replace("{name}", child.name)}</p>
        {playCard}
        {marksCard}
        {chatCard}
      </>
    );
  const updated = new Date(child.updated).toLocaleString("he-IL", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
  const tiles = [
    { label: s.practiceDays, value: String(week.days) },
    { label: s.minutes, value: String(week.minutes) },
    { label: s.answers, value: String(week.answers) },
    { label: s.correct, value: percentText(week.percent) },
  ];
  return (
    <>
      <section className={card}>
        <div>
          <h2 className="text-lg font-extrabold text-ink">{s.week}</h2>
          <p className="text-sm text-muted">{s.updated.replace("{when}", updated)}</p>
        </div>
        <ul className="grid grid-cols-2 gap-2">
          {tiles.map((t) => (
            <li key={t.label} className="rounded-2xl bg-paper-deep p-3">
              <p className="text-3xl font-extrabold text-ink tabular-nums">{t.value}</p>
              <p className="text-sm text-ink-soft">{t.label}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className={card}>
        <h2 className="text-lg font-extrabold text-ink">{s.month}</h2>
        <DayChart
          title={s.answersPerDay}
          rows={rows}
          value={(r) => r.a}
          detail={(r) => s.answersDetail.replace("{n}", String(r.a)).replace("{p}", percentText(r.percent))}
        />
        <DayChart
          title={s.minutesPerDay}
          rows={rows}
          value={(r) => r.minutes}
          detail={(r) => s.minutesDetail.replace("{n}", String(r.minutes))}
        />
        <details>
          <summary className="min-h-11 py-2 font-bold text-ink">{s.table}</summary>
          <table className="w-full text-sm">
            <thead className="text-muted">
              <tr>
                {[s.date, s.answers, s.correct, s.minutes].map((h) => (
                  <th key={h} className="py-1 text-start font-medium">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {active.map((r) => (
                <tr key={r.d} className="border-t border-line">
                  <td className="py-1.5">{formatShortDate(r.d)}</td>
                  <td>{r.a}</td>
                  <td>{percentText(r.percent)}</td>
                  <td>{r.minutes || "-"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      </section>

      {playCard}

      {marksCard}

      {chatCard}

      {books.map((book) => (
        <WorkbookCard key={`${book.id}-${child.updated}`} book={book} name={child.name} />
      ))}

      <section className={card}>
        <h2 className="text-lg font-extrabold text-ink">{s.weak}</h2>
        {weak.length === 0 && <p className="text-ink-soft">{s.weakNone}</p>}
        <ul className="space-y-1">
          {weak.map((w, i) => (
            <li key={i} className="flex justify-between gap-3 border-b border-line py-1 text-sm">
              <bdi className="text-ink">{w.t}</bdi>
              <span className="shrink-0 text-muted">{w.n}</span>
            </li>
          ))}
        </ul>
      </section>

      <section className={card}>
        <div>
          <h2 className="text-lg font-extrabold text-ink">{s.stations}</h2>
          {child.snapshot?.note && <p className="text-sm text-muted">{child.snapshot.note}</p>}
        </div>
        {groups.map((g) => (
          <details key={g.g}>
            <summary className="min-h-11 py-2 font-bold text-ink">
              {g.g}:{" "}
              {s.passed
                .replace("{n}", String(g.st.filter((x) => x.s).length))
                .replace("{total}", String(g.st.length))}
            </summary>
            <ul>
              {g.st.map((x, i) => (
                <li key={i} className="flex items-center gap-3 border-t border-line py-1.5 text-sm">
                  <bdi className="min-w-0 flex-1 text-ink">{x.l}</bdi>
                  <span className="text-muted">{percentText(x.p ?? null)}</span>
                  <span className="w-16 text-end">{"⭐".repeat(Math.min(3, Math.max(0, Number(x.s) || 0))) || "-"}</span>
                </li>
              ))}
            </ul>
          </details>
        ))}
      </section>
    </>
  );
}

// The kids' math practice (00113), for the parents. The numbers come from the
// games; kids_learning_report() refuses every other role.
export function LearningScreen() {
  const { member } = useMember();
  const [data, setData] = useState<Awaited<ReturnType<typeof loadLearning>> | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState("");
  const owner = member?.role === "owner";

  const load = useCallback(async () => {
    try {
      setData(await loadLearning());
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    if (!owner) return;
    let alive = true;
    void loadLearning()
      .then((d) => alive && setData(d))
      .catch(() => alive && setFailed(true));
    // the games send on their own; a screen left open (or brought back from
    // the background) picks the new numbers up without a tap
    const again = () => {
      if (document.visibilityState !== "visible") return;
      void loadLearning()
        .then((d) => alive && setData(d))
        .catch(() => {});
    };
    document.addEventListener("visibilitychange", again);
    const timer = setInterval(again, REFRESH_MS);
    return () => {
      alive = false;
      document.removeEventListener("visibilitychange", again);
      clearInterval(timer);
    };
  }, [owner]);

  const child = data?.children.find((c) => c.id === selected) ?? data?.children[0];

  return (
    <div className="mx-auto max-w-lg space-y-4 px-4 pt-6 pb-8 sm:max-w-2xl">
      <PageHeader
        title={s.title}
        end={
          <Button
            variant="secondary"
            loading={busy}
            onClick={() => {
              setBusy(true);
              void load().finally(() => setBusy(false));
            }}
          >
            {s.refresh}
          </Button>
        }
      />
      {!data && failed && <LoadFailed onRetry={load} />}
      {!data && !failed && <ScreenSkeleton variant="cards" />}
      {data && child && (
        <>
          {data.savedAt && <p className="text-sm text-warning">{s.saved}</p>}
          <SegmentedControl
            ariaLabel={s.pickKid}
            options={data.children.map((c) => ({ value: c.id, label: c.name }))}
            value={child.id}
            onChange={setSelected}
          />
          <ChildReport key={child.id} child={child} />
        </>
      )}
    </div>
  );
}
