import { describe, expect, it, vi } from "vitest";

// guest-media signs at most 100 ids a call and drops the rest (its MAX_IDS):
// the guests' stories feed asked for ~430 and got 100 (QA 14/12/2026).
const invoke = vi.fn(async (_name: string, { body }: { body: { photo_ids: string[]; episode_ids: string[] } }) => ({
  error: null,
  data: {
    ok: true,
    photos: body.photo_ids.slice(0, 100).map((id) => ({ id, url: `u:${id}`, video_url: null, thumb_url: null })),
    episodes: body.episode_ids.slice(0, 100).map((id) => ({ id, url: `a:${id}` })),
  },
}));
vi.mock("@/lib/supabase", () => ({ getSupabase: () => ({ functions: { invoke } }) }));
vi.mock("@/lib/data/photos", () => ({ signFamilyMedia: vi.fn() }));

const { photoMedia, episodeUrls } = await import("./media");

describe("guest signing past guest-media's 100-id cap", () => {
  it("signs every photo of a long feed", async () => {
    invoke.mockClear();
    const ids = Array.from({ length: 437 }, (_, i) => `p${i}`);
    const media = await photoMedia("guest", ids);
    expect(media.size).toBe(437);
    expect(media.get("p436")?.url).toBe("u:p436");
    expect(invoke).toHaveBeenCalledTimes(5);
    for (const [, { body }] of invoke.mock.calls) expect(body.photo_ids.length).toBeLessThanOrEqual(100);
  });

  it("signs every episode too, and asks once for a short list", async () => {
    invoke.mockClear();
    const urls = await episodeUrls("guest", Array.from({ length: 150 }, (_, i) => `e${i}`));
    expect(urls.size).toBe(150);
    invoke.mockClear();
    await photoMedia("guest", ["a", "b"]);
    expect(invoke).toHaveBeenCalledTimes(1);
  });
});
