import { describe, expect, it } from "vitest";
import { pdfFromJpegs, readWorkbook } from "./workbook";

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
    expect(b.pages[0].a[1]).toEqual({ ans: 3, t: [4, 3] });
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
