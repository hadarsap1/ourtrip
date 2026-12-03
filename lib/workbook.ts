// The class workbooks Omer solves in his game (book.js in masa-omer): the game
// sends the results with its snapshot (kids_push, 00113), and the parents
// share them from here as a PDF for the teacher. The snapshot is written with
// the kid's game token, so everything in it is treated as untrusted: the
// shape is checked, text is only drawn on a canvas, and the symbol drawings
// load as <img> data URLs, where an SVG cannot run scripts.

export type BookAnswer = { ans: number; t: number[] };
/** A row as on paper: tokens (a number, a symbol, "3*sym" a group, + - =, and the answer places
 *  "?" a number, "?s" which side is bigger, "?i" a symbol of `o`), with what he answered at each place. */
/** A question in words: the question, the choices that matter, what he answered (indices into o). */
export type BookText = { q: string; o: string[]; a: BookAnswer };
export type BookPage = { n: number; l: string[][]; a: BookAnswer[][]; o: string[]; h: string; i: string; x: BookText[] };
export type Workbook = {
  id: string;
  t: string;
  done: string;
  first: number;
  total: number;
  pages: BookPage[];
  icons: Record<string, string>;
};

const isNum = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);
const TOKEN = /^(\d{1,3}|[a-zA-Z]{1,20}|\d{1,2}\*[a-zA-Z]{1,20}|[+\-=]|\?|\?s|\?i|\?b)$/;
const SYMBOL = /^[a-zA-Z]{1,20}$/;
const OLD_LINE = /^[a-zA-Z0-9+\-]+=(\d+|\?)$/;

/** A row in either form the game has sent: "a b = ?" now, "a+b=?" before. */
function rowTokens(line: string): string[] | null {
  if (line.length > 200) return null;
  if (!line.includes(" ")) {
    if (!OLD_LINE.test(line)) return null;
    const [left, right] = line.split("=");
    return [...(left.match(/[a-zA-Z]+|\d+|[+\-]/g) ?? []), "=", right];
  }
  const toks = line.split(" ");
  return toks.length <= 16 && toks.every((t) => TOKEN.test(t)) ? toks : null;
}

function readAnswer(x: unknown): BookAnswer | null {
  if (!x || typeof x !== "object") return null;
  const { ans, t } = x as { ans?: unknown; t?: unknown };
  if (!isNum(ans) || !Array.isArray(t)) return null;
  return { ans, t: t.filter(isNum).slice(0, 10) };
}

/** A workbook from the snapshot, or null when it is malformed. */
export function readWorkbook(raw: unknown): Workbook | null {
  if (!raw || typeof raw !== "object") return null;
  const b = raw as Record<string, unknown>;
  if (typeof b.t !== "string" || b.t.length > 60 || !Array.isArray(b.pages) || b.pages.length > 60) return null;
  if (!b.icons || typeof b.icons !== "object") return null;
  const icons: Record<string, string> = {};
  for (const [k, v] of Object.entries(b.icons as Record<string, unknown>)) {
    if (SYMBOL.test(k) && typeof v === "string" && v.length < 6000 && v.startsWith("<svg")) icons[k] = v;
  }
  const pages: BookPage[] = [];
  for (const p of b.pages as unknown[]) {
    if (!p || typeof p !== "object") return null;
    const { n, l, a, o, h, i: ins, x } = p as Record<string, unknown>;
    if (!isNum(n) || !Array.isArray(l) || !Array.isArray(a) || l.length !== a.length || l.length > 24) return null;
    const rows: string[][] = [];
    const answers: BookAnswer[][] = [];
    for (let i = 0; i < l.length; i++) {
      const toks = typeof l[i] === "string" ? rowTokens(l[i] as string) : null;
      if (!toks) return null;
      // before: one answer or null per row; now: a list, one per answer place
      const raw = a[i] === null ? [] : Array.isArray(a[i]) ? (a[i] as unknown[]) : [a[i]];
      const got = raw.map(readAnswer);
      if (got.some((x) => !x) || got.length !== toks.filter((t) => t[0] === "?").length) return null;
      rows.push(toks);
      answers.push(got as BookAnswer[]);
    }
    const syms = Array.isArray(o) ? o.filter((x): x is string => typeof x === "string" && SYMBOL.test(x)).slice(0, 8) : [];
    // the page title and instruction, as on the worksheet; only ever drawn on the canvas
    const text = (x: unknown) => (typeof x === "string" && x.length <= 200 ? x : "");
    const texts: BookText[] = [];
    if (x !== undefined) {
      if (!Array.isArray(x) || x.length > 20) return null;
      for (const it of x) {
        const { q, o: opts, a: ans } = (it ?? {}) as Record<string, unknown>;
        const got = readAnswer(ans);
        if (typeof q !== "string" || q.length > 200 || !Array.isArray(opts) || opts.length > 12 || !got) return null;
        if (!opts.every((v) => typeof v === "string" && v.length <= 80)) return null;
        texts.push({ q, o: opts as string[], a: got });
      }
    }
    pages.push({ n, l: rows, a: answers, o: syms, h: text(h), i: text(ins), x: texts });
  }
  return {
    id: typeof b.id === "string" ? b.id : "",
    t: b.t,
    done: typeof b.done === "string" && /^\d{4}-\d{2}-\d{2}$/.test(b.done) ? b.done : "",
    first: isNum(b.first) ? b.first : 0,
    total: isNum(b.total) ? b.total : 0,
    pages,
    icons,
  };
}

/** Every workbook in a snapshot: `books` now, a single `book` before. */
export function readWorkbooks(snapshot: { books?: unknown; book?: unknown } | null): Workbook[] {
  const list = Array.isArray(snapshot?.books) ? snapshot.books.slice(0, 10) : snapshot?.book ? [snapshot.book] : [];
  return list.map(readWorkbook).filter((b): b is Workbook => b !== null);
}

export type PdfText = { title: string; summary: string; legend: string };

const loadImg = (src: string) =>
  new Promise<HTMLImageElement>((ok, no) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = no;
    i.src = src;
  });

const SIGN: Record<number, string> = { 1: ">", 2: "<", 3: "=" };
type Imgs = Record<string, HTMLImageElement>;

/** A row of a symbol grid (the sudoku, the maze): fixed cells, the answer framed (green on the first
 *  try, orange after mistakes), the wrong symbols small and crossed out beside it. "?b" marks the
 *  cell before it: a right thing framed, a wrong pick crossed out. */
function gridRow(g: CanvasRenderingContext2D, toks: string[], ans: BookAnswer[], o: string[], imgs: Imgs, x0: number, cy: number) {
  const CW = 150, IC = 76, SM = 34;
  const cells = toks.filter((t) => t !== "?b").length;
  let ai = 0, c = -1;
  const pic = (id: string | undefined, px: number, py: number, sz: number) => {
    if (id && imgs[id]) g.drawImage(imgs[id], px, py - sz / 2, sz, sz);
  };
  toks.forEach((t) => {
    if (t === "?b") {
      const a = ans[ai++] ?? { ans: 0, t: [] };
      const x = x0 + c * CW;
      if (!a.t.length) return;
      if (a.ans === 1) {
        g.strokeStyle = a.t[0] === 1 ? "#16a34a" : "#f59e0b";
        g.lineWidth = 5;
        g.strokeRect(x + 8, cy - IC / 2 - 4, IC + 8, IC + 8);
      }
      if (a.ans === 0 && a.t.includes(1)) {
        g.strokeStyle = "#dc2626";
        g.lineWidth = 5;
        g.beginPath();
        g.moveTo(x + 8, cy + IC / 2);
        g.lineTo(x + IC + 16, cy - IC / 2);
        g.stroke();
      }
      return;
    }
    c++;
    const x = x0 + c * CW;
    g.strokeStyle = "#94a3b8";
    g.lineWidth = 2;
    g.strokeRect(x, cy - 48, CW, 96);
    if (t !== "?i") return pic(t, x + 12, cy, IC);
    const a = ans[ai++] ?? { ans: 0, t: [] };
    if (!a.t.length) {
      g.fillStyle = "#94a3b8";
      g.font = "bold 58px Arial";
      g.fillText("?", x + 30, cy);
      return;
    }
    pic(o[a.ans], x + 12, cy, IC);
    g.strokeStyle = a.t[0] === a.ans ? "#16a34a" : "#f59e0b";
    g.lineWidth = 5;
    g.strokeRect(x + 8, cy - IC / 2 - 4, IC + 8, IC + 8);
    a.t.filter((v) => v !== a.ans).slice(0, 2).forEach((v, k) => {
      const py = cy - 22 + k * 44;
      pic(o[v], x + CW - SM - 8, py, SM);
      g.strokeStyle = "#dc2626";
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(x + CW - SM - 12, py + SM / 2);
      g.lineTo(x + CW - 4, py - SM / 2);
      g.stroke();
    });
  });
  return cells * CW;
}

/** A question in words, right to left: the question, the wrong answers crossed out, the right one in green. */
function textRow(g: CanvasRenderingContext2D, it: BookText, right: number, cy: number) {
  let xr = right;
  g.direction = "rtl";
  g.textAlign = "right";
  g.font = "32px Arial";
  g.fillStyle = "#111";
  g.fillText(it.q, xr, cy);
  xr -= g.measureText(it.q).width + 40;
  const put = (t: string, color: string, cross = false) => {
    g.font = "bold 32px Arial";
    g.fillStyle = color;
    g.fillText(t, xr, cy);
    const w = g.measureText(t).width;
    if (cross) {
      g.strokeStyle = "#dc2626";
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(xr + 4, cy - 12);
      g.lineTo(xr - w - 4, cy + 12);
      g.stroke();
    }
    xr -= w + 24;
  };
  const a = it.a;
  for (const v of a.t) if (v !== a.ans) put(it.o[v] ?? "?", "#dc2626", true);
  if (!a.t.length) put("?", "#94a3b8");
  else {
    put(it.o[a.ans] ?? "", "#16a34a");
    if (a.t[0] === a.ans) put("✓", "#16a34a");
  }
  g.direction = "ltr";
  g.textAlign = "left";
}

/** One row left to right at scale s; returns its width (dry: measure only). */
function drawRow(g: CanvasRenderingContext2D, toks: string[], ans: BookAnswer[], o: string[], imgs: Imgs, x0: number, cy: number, s: number, dry: boolean) {
  if (o.length || toks.includes("?b")) return dry ? toks.filter((t) => t !== "?b").length * 150 : gridRow(g, toks, ans, o, imgs, x0, cy);
  let x = x0, ai = 0;
  const IC = 76 * s, GAP = 18 * s;
  const txt = (t: string, color: string, size = 58) => {
    g.font = `bold ${size * s}px Arial`;
    const w = g.measureText(t).width;
    if (!dry) {
      g.fillStyle = color;
      g.fillText(t, x, cy);
    }
    x += w + GAP;
    return w;
  };
  const pic = (id: string, size = IC, step = size) => {
    if (imgs[id]) {
      if (!dry) g.drawImage(imgs[id], x, cy - size / 2, size, size);
      x += step;
    } else txt(id, "#111", 30); // a broken drawing: its name instead
  };
  const cross = (x1: number, w: number) => {
    if (dry) return;
    g.strokeStyle = "#dc2626";
    g.lineWidth = 5 * s;
    g.beginPath();
    g.moveTo(x1 - 4, cy + 16 * s);
    g.lineTo(x1 + w + 4, cy - 16 * s);
    g.stroke();
  };
  for (const t of toks) {
    const grp = /^(\d+)\*([a-zA-Z]+)$/.exec(t);
    if (grp) {
      for (let i = 0; i < +grp[1]; i++) pic(grp[2], IC * 0.62, IC * 0.5);
      x += GAP;
      continue;
    }
    if (t[0] !== "?") {
      if (SYMBOL.test(t)) {
        pic(t);
        x += GAP;
      } else txt(t === "-" ? "−" : t, "#111");
      continue;
    }
    const a = ans[ai++] ?? { ans: 0, t: [] };
    const show = (v: number) => (t === "?s" ? SIGN[v] ?? "?" : String(v));
    for (const v of a.t) if (v !== a.ans) cross(x, txt(show(v), "#dc2626"));
    if (!a.t.length) {
      txt("?", "#94a3b8");
      continue;
    }
    txt(show(a.ans), "#16a34a");
    if (a.t[0] === a.ans) txt("✓", "#16a34a", 50);
  }
  return x - x0;
}

/** The page's title and instruction wrapped to the box width. */
function headLines(g: CanvasRenderingContext2D, p: BookPage, width: number) {
  const out: { t: string; b: boolean }[] = [];
  const wrap = (text: string, font: string, b: boolean) => {
    g.font = font;
    let ln = "";
    for (const w of text.split(" ")) {
      const t = ln ? `${ln} ${w}` : w;
      if (ln && g.measureText(t).width > width) {
        out.push({ t: ln, b });
        ln = w;
      } else ln = t;
    }
    if (ln) out.push({ t: ln, b });
  };
  if (p.h) wrap(p.h, "bold 36px Arial", true);
  if (p.i) wrap(p.i, "32px Arial", false);
  return out;
}

/** A4 pages at 150 dpi: a header, then each workbook page as on paper, with every wrong answer
 *  crossed out in red before the right one in green. The game (book.js) draws the same. */
export async function workbookCanvases(b: Workbook, text: PdfText): Promise<HTMLCanvasElement[]> {
  const W = 1240, H = 1754, M = 70, ROW = 96, LEFT = M + 150;
  const imgs: Imgs = {};
  for (const [k, svg] of Object.entries(b.icons)) {
    try {
      imgs[k] = await loadImg("data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg));
    } catch {
      // left out; its name is drawn instead
    }
  }
  const out: HTMLCanvasElement[] = [];
  let g!: CanvasRenderingContext2D;
  let y = M;
  const page = () => {
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    g = c.getContext("2d")!;
    g.fillStyle = "#fff";
    g.fillRect(0, 0, W, H);
    g.textBaseline = "middle";
    out.push(c);
    y = M;
  };
  page();
  g.direction = "rtl";
  g.textAlign = "right";
  g.fillStyle = "#134e4a";
  g.font = "bold 60px Arial";
  g.fillText(text.title, W - M, y + 30);
  g.fillStyle = "#334155";
  g.font = "34px Arial";
  g.fillText(text.summary, W - M, y + 100);
  g.font = "28px Arial";
  g.fillText(text.legend, W - M, y + 150);
  y += 200;
  for (const p of b.pages) {
    const head = headLines(g, p, W - 2 * M - 60);
    const headH = head.length ? head.length * 44 + 20 : 0;
    const XR = 58;
    const fix = headH + p.x.length * XR + 50;
    // a long page (16 exercises) gets shorter rows, to stay on one sheet
    const row = Math.min(ROW, p.l.length ? (H - 2 * M - fix) / p.l.length : ROW);
    const h = fix + p.l.length * row;
    if (y + h > H - M) page();
    g.direction = "ltr";
    g.textAlign = "left";
    g.strokeStyle = "#fdba74";
    g.lineWidth = 10;
    g.strokeRect(M, y, W - 2 * M, h);
    g.fillStyle = "#64748b";
    g.font = "28px Arial";
    g.fillText(String(p.n), M + 20, y + h - 28);
    g.direction = "rtl";
    g.textAlign = "right";
    head.forEach((ln, k) => {
      g.font = ln.b ? "bold 36px Arial" : "32px Arial";
      g.fillStyle = ln.b ? "#134e4a" : "#334155";
      g.fillText(ln.t, W - M - 30, y + 40 + k * 44);
    });
    g.direction = "ltr";
    g.textAlign = "left";
    p.l.forEach((toks, i) => {
      const cy = y + headH + 30 + i * row + row / 2;
      const w = drawRow(g, toks, p.a[i], p.o, imgs, LEFT, cy, 1, true);
      drawRow(g, toks, p.a[i], p.o, imgs, LEFT, cy, Math.min(row / ROW, (W - M - 30 - LEFT) / w), false);
    });
    p.x.forEach((it, k) => textRow(g, it, W - M - 30, y + headH + 30 + p.l.length * row + k * XR + XR / 2));
    y += h + 36;
  }
  return out;
}

/** A minimal PDF: one JPEG per A4 page, no library needed. */
export function pdfFromJpegs(jpegs: { w: number; h: number; data: Uint8Array }[]): Blob {
  const enc = new TextEncoder();
  const parts: Uint8Array[] = [];
  const offs: number[] = [];
  let len = 0;
  const add = (b: string | Uint8Array) => {
    const u = typeof b === "string" ? enc.encode(b) : b;
    parts.push(u);
    len += u.length;
  };
  const obj = (n: number, body: (string | Uint8Array)[]) => {
    offs[n] = len;
    add(`${n} 0 obj\n`);
    body.forEach(add);
    add("\nendobj\n");
  };
  const PW = 595, PH = 842, N = jpegs.length;
  add("%PDF-1.4\n");
  obj(1, ["<< /Type /Catalog /Pages 2 0 R >>"]);
  obj(2, [`<< /Type /Pages /Kids [${jpegs.map((_, i) => `${3 + i * 3} 0 R`).join(" ")}] /Count ${N} >>`]);
  jpegs.forEach((j, i) => {
    const p = 3 + i * 3;
    const cs = `q ${PW} 0 0 ${PH} 0 0 cm /Im0 Do Q`;
    obj(p, [`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PW} ${PH}] /Resources << /XObject << /Im0 ${p + 2} 0 R >> >> /Contents ${p + 1} 0 R >>`]);
    obj(p + 1, [`<< /Length ${cs.length} >>\nstream\n${cs}\nendstream`]);
    obj(p + 2, [
      `<< /Type /XObject /Subtype /Image /Width ${j.w} /Height ${j.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${j.data.length} >>\nstream\n`,
      j.data,
      "\nendstream",
    ]);
  });
  const xref = len;
  const n = 3 + N * 3;
  add(`xref\n0 ${n}\n0000000000 65535 f \n` + offs.slice(1).map((o) => String(o).padStart(10, "0") + " 00000 n \n").join(""));
  add(`trailer\n<< /Size ${n} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
  return new Blob(parts as BlobPart[], { type: "application/pdf" });
}

export async function workbookPdf(b: Workbook, text: PdfText, fileName: string) {
  const canvases = await workbookCanvases(b, text);
  const jpegs = [];
  for (const c of canvases) {
    const blob = await new Promise<Blob | null>((ok) => c.toBlob(ok, "image/jpeg", 0.88));
    if (!blob) throw new Error("canvas");
    jpegs.push({ w: c.width, h: c.height, data: new Uint8Array(await blob.arrayBuffer()) });
  }
  return { file: new File([pdfFromJpegs(jpegs)], fileName, { type: "application/pdf" }), preview: canvases[0].toDataURL("image/jpeg", 0.7) };
}
