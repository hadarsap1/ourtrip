import { describe, expect, it } from "vitest";
import { clearTextDraft, draftKey, hasTextDraft, loadTextDraft, saveTextDraft } from "@/lib/textDraft";

function memStore() {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
    removeItem: (k: string) => void m.delete(k),
    size: () => m.size,
  };
}

describe("text draft", () => {
  it("keeps the text and its context until cleared", () => {
    const s = memStore();
    saveTextDraft("ella", "friend:l1", "היי, מה נשמע", { replyTo: "m1" }, s);
    const d = loadTextDraft("ella", "friend:l1", s);
    expect(d?.text).toBe("היי, מה נשמע");
    expect(d?.meta).toEqual({ replyTo: "m1" });
    expect(hasTextDraft("ella", "friend:l1", s)).toBe(true);
    clearTextDraft("ella", "friend:l1", s);
    expect(loadTextDraft("ella", "friend:l1", s)).toBeNull();
  });

  it("an empty text removes what was stored", () => {
    const s = memStore();
    saveTextDraft("ella", "wall:t", "x", {}, s);
    saveTextDraft("ella", "wall:t", "   ", {}, s);
    expect(s.size()).toBe(0);
  });

  it("is per member and per place", () => {
    const s = memStore();
    saveTextDraft("ella", "friend:l1", "x", {}, s);
    expect(loadTextDraft("omer", "friend:l1", s)).toBeNull();
    expect(loadTextDraft("ella", "friend:l2", s)).toBeNull();
    expect(loadTextDraft("ella", "wall:t", s)).toBeNull();
  });

  it("survives broken storage content", () => {
    const s = memStore();
    s.setItem(draftKey("ella", "wall:t"), "{not json");
    expect(loadTextDraft("ella", "wall:t", s)).toBeNull();
    s.setItem(draftKey("ella", "wall:t"), JSON.stringify({ text: 5, meta: [] }));
    expect(loadTextDraft("ella", "wall:t", s)).toBeNull();
    s.setItem(draftKey("ella", "wall:t"), JSON.stringify({ text: "שלום", meta: ["x"] }));
    expect(loadTextDraft("ella", "wall:t", s)?.meta).toEqual({});
  });

  it("works with no storage at all", () => {
    expect(loadTextDraft("ella", "wall:t", null)).toBeNull();
    expect(() => saveTextDraft("ella", "wall:t", "x", {}, null)).not.toThrow();
    expect(() => clearTextDraft("ella", "wall:t", null)).not.toThrow();
  });
});
