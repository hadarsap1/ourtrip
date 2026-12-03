import { describe, expect, it } from "vitest";
import { pdfFromJpegs, readWorkbook, readWorkbooks } from "./workbook";

const good = {
  id: "hanukkah",
  t: "חוברת חנוכה",
  done: "2026-12-03",
  first: 1,
  total: 2,
  pages: [{ n: 2, l: ["cake=2", "cake+candleP=?", "menC+1+cake=?"], a: [null, { ans: 3, t: [4, 3] }, { ans: 8, t: [8] }] }],
  icons: { cake: "<svg xmlns='http://www.w3.org/2000/svg'/>", candleP: "<svg/>", bad: "<script>x</script>" },
};

describe("readWorkbook", () => {
  it("keeps a well formed workbook and drops icons that are not drawings", () => {
    const b = readWorkbook(good)!;
    expect(b.pages[0].a[1]).toEqual([{ ans: 3, t: [4, 3] }]);
    expect(b.pages[0].l[1]).toEqual(["cake", "+", "candleP", "=", "?"]);
    expect(Object.keys(b.icons)).toEqual(["cake", "candleP"]);
  });
  it("refuses lines that are not exercises", () => {
    expect(readWorkbook({ ...good, pages: [{ n: 2, l: ["<b>x</b>=1"], a: [null] }] })).toBeNull();
    expect(readWorkbook({ ...good, pages: [{ n: 2, l: ["cake=2"], a: [] }] })).toBeNull();
  });
  it("is null for a missing or broken snapshot", () => {
    expect(readWorkbook(undefined)).toBeNull();
    expect(readWorkbook({ t: 5 })).toBeNull();
    expect(readWorkbook({ ...good, done: "yesterday" })!.done).toBe("");
  });
});

describe("readWorkbooks", () => {
  const math = {
    ...good,
    id: "hanukkah-math",
    pages: [
      { n: 4, l: ["8*suf ? ?s ? 6*suf"], a: [[{ ans: 8, t: [8] }, { ans: 1, t: [2, 1] }, { ans: 6, t: [6] }]], h: "מַשְׁוִים", i: "x".repeat(300) },
      { n: 11, l: ["jug ?i ?i candleP"], a: [[{ ans: 3, t: [3] }, { ans: 2, t: [] }]], o: ["jug", "candleP", "dreidel", "menC"] },
    ],
  };
  it("reads every workbook, with several answer places in a row", () => {
    const [a, b] = readWorkbooks({ books: [good, math] });
    expect(a.id).toBe("hanukkah");
    expect(b.pages[0].a[0]).toHaveLength(3);
    expect(b.pages[1].o).toEqual(["jug", "candleP", "dreidel", "menC"]);
    // the title is kept, an instruction too long to be one is dropped
    expect([b.pages[0].h, b.pages[0].i, b.pages[1].h]).toEqual(["מַשְׁוִים", "", ""]);
  });
  it("falls back to the single workbook the game sent before", () => {
    expect(readWorkbooks({ book: good })).toHaveLength(1);
    expect(readWorkbooks(null)).toEqual([]);
  });
  it("reads the questions in words and the maze marks", () => {
    const words = {
      ...good,
      pages: [
        { n: 2, l: [], a: [], x: [{ q: "מִי?", o: ["אַבָּא", "אִמָּא"], a: { ans: 0, t: [1, 0] } }] },
        { n: 10, l: ["doll ?b suf ?b"], a: [[{ ans: 0, t: [1, 0] }, { ans: 1, t: [1] }]] },
      ],
    };
    const [b] = readWorkbooks({ books: [words] });
    expect(b.pages[0].x[0].a).toEqual({ ans: 0, t: [1, 0] });
    expect(b.pages[1].a[0]).toHaveLength(2);
    expect(readWorkbook({ ...words, pages: [{ n: 2, l: [], a: [], x: [{ q: 5, o: [], a: { ans: 0, t: [] } }] }] })).toBeNull();
  });
  it("refuses a row whose answers do not match its places", () => {
    const bad = { ...math, pages: [{ n: 4, l: ["8*suf ? ?s"], a: [[{ ans: 8, t: [] }]] }] };
    expect(readWorkbooks({ books: [bad] })).toEqual([]);
    expect(readWorkbook({ ...math, pages: [{ n: 4, l: ["<img> ?"], a: [[{ ans: 1, t: [] }]] }] })).toBeNull();
  });
});

describe("pdfFromJpegs", () => {
  it("writes an xref that points at each object", async () => {
    const blob = pdfFromJpegs([{ w: 2, h: 2, data: new Uint8Array([1, 2, 3]) }]);
    const text = new TextDecoder("latin1").decode(await blob.arrayBuffer());
    const xref = Number(text.match(/startxref\n(\d+)/)![1]);
    expect(text.slice(xref, xref + 4)).toBe("xref");
    const offsets = [...text.slice(xref).matchAll(/^(\d{10}) 00000 n $/gm)].map((m) => Number(m[1]));
    offsets.forEach((o, i) => expect(text.slice(o).startsWith(`${i + 1} 0 obj`)).toBe(true));
  });
});
