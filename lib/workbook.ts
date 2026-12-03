// The class workbooks Omer solves in his game (book.js in masa-omer): the game
// sends the results with its snapshot (kids_push, 00113), and the parents
// share them from here as a PDF for the teacher. The snapshot is written with
// the kid's game token, so everything in it is treated as untrusted: the
// shape is checked, text is only drawn on a canvas, and the symbol drawings
// load as <img> data URLs, where an SVG cannot run scripts.

export type BookAnswer = { ans: number; t: number[] } | null;
export type BookPage = { n: number; l: string[]; a: BookAnswer[] };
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
const LINE = /^[a-zA-Z0-9+\-]+=(\d+|\?)$/;
const SYMBOL = /^[a-zA-Z]{1,20}$/;

/** The workbook in a snapshot, or null when it is missing or malformed. */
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
    const { n, l, a } = p as Record<string, unknown>;
    if (!isNum(n) || !Array.isArray(l) || !Array.isArray(a) || l.length !== a.length || l.length > 12) return null;
    if (!l.every((x) => typeof x === "string" && x.length < 120 && LINE.test(x))) return null;
    const answers: BookAnswer[] = [];
    for (const x of a) {
      if (x === null) answers.push(null);
      else if (typeof x === "object" && isNum((x as { ans?: unknown }).ans) && Array.isArray((x as { t?: unknown }).t)) {
        const t = ((x as { t: unknown[] }).t).filter(isNum).slice(0, 10);
        answers.push({ ans: (x as { ans: number }).ans, t });
      } else return null;
    }
    pages.push({ n, l: l as string[], a: answers });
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

export type PdfText = { title: string; summary: string; legend: string };

const loadImg = (src: string) =>
  new Promise<HTMLImageElement>((ok, no) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = no;
    i.src = src;
  });

const TOKENS = /[a-zA-Z]+|\d+|[+\-]/g;

/** A4 pages at 150 dpi: a header, then each workbook page as on paper, with
 *  every wrong answer crossed out in red before the right one in green. */
export async function workbookCanvases(b: Workbook, text: PdfText): Promise<HTMLCanvasElement[]> {
  const W = 1240, H = 1754, M = 70, ROW = 96, IC = 76;
  const imgs: Record<string, HTMLImageElement> = {};
  for (const [k, svg] of Object.entries(b.icons)) {
    try {
      imgs[k] = await loadImg("data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg));
    } catch {
      // a broken drawing is left out; its name is drawn instead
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
    const h = p.l.length * ROW + 50;
    if (y + h > H - M) page();
    g.direction = "ltr";
    g.textAlign = "left";
    g.strokeStyle = "#fdba74";
    g.lineWidth = 10;
    g.strokeRect(M, y, W - 2 * M, h);
    g.fillStyle = "#64748b";
    g.font = "28px Arial";
    g.fillText(String(p.n), M + 20, y + h - 28);
    p.l.forEach((line, i) => {
      const [left, right] = line.split("=");
      const cy = y + 30 + i * ROW + ROW / 2;
      let x = M + 170;
      const txt = (t: string, color: string, size = 58) => {
        g.font = `bold ${size}px Arial`;
        g.fillStyle = color;
        g.fillText(t, x, cy);
        const w = g.measureText(t).width;
        x += w + 18;
        return w;
      };
      for (const t of left.match(TOKENS) ?? []) {
        if (imgs[t]) {
          g.drawImage(imgs[t], x, cy - IC / 2, IC, IC);
          x += IC + 18;
        } else txt(t === "-" ? "−" : t, "#111");
      }
      txt("=", "#111");
      const a = p.a[i];
      if (!a) {
        txt(right, "#111");
        return;
      }
      for (const v of a.t) {
        if (v === a.ans) continue;
        const x0 = x;
        const w = txt(String(v), "#dc2626");
        g.strokeStyle = "#dc2626";
        g.lineWidth = 5;
        g.beginPath();
        g.moveTo(x0 - 4, cy + 16);
        g.lineTo(x0 + w + 4, cy - 16);
        g.stroke();
      }
      if (!a.t.length) txt("?", "#94a3b8");
      else {
        txt(String(a.ans), "#16a34a");
        if (a.t[0] === a.ans) txt("✓", "#16a34a", 50);
      }
    });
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
