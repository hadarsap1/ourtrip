// Storage refuses to sign more than 1,000 paths in one request (14/12/2026:
// 499 photos with their thumbnails and posters made 1,008, and every photo on
// the family's phones went blank). Paths are signed in batches under the cap,
// one after another, so a trip can grow without a ceiling.
//
// Shared by the app (lib/data/signedUrls.ts) and the guest Edge Functions.

export const SIGN_BATCH = 500;

type Signed = { path: string | null; signedUrl: string | null; error?: string | null };
type SignResult = { data: Signed[] | null; error: { message: string } | null };

/** Every path's signed URL, in batches of SIGN_BATCH. Throws on the first
 *  batch the server refuses, so a failure is never a silent blank. */
export async function signMany(
  sign: (paths: string[]) => Promise<SignResult>,
  paths: string[]
): Promise<Signed[]> {
  const unique = [...new Set(paths)];
  const out: Signed[] = [];
  for (let i = 0; i < unique.length; i += SIGN_BATCH) {
    const { data, error } = await sign(unique.slice(i, i + SIGN_BATCH));
    if (error) throw new Error(error.message);
    out.push(...(data ?? []));
  }
  return out;
}
