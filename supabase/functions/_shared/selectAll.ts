// Two silent ceilings of the Supabase API (QA 14/12/2026):
//
//  * A read returns at most 1,000 rows (the project's "Max rows"), and the
//    rest are dropped without an error: the options bank had 1,267 rows and
//    every screen saw 1,000. selectAll reads page after page until a short one.
//    PAGE_ROWS must not exceed the project's Max rows (1,000 today): a page
//    cut shorter than PAGE_ROWS reads as the last one.
//  * An `in(id, ...)` filter travels in the URL (~37 characters an id), and
//    the guest-media function signs at most 100 ids a call. Lists of ids go
//    in chunks of IDS_PER_REQUEST.
//
// The query passed to selectAll needs a total order (end it with
// `.order("id")`), or rows can move between pages.
//
// Shared by the app (lib/data/*) and the Edge Functions; no imports.

export const PAGE_ROWS = 1000;
export const IDS_PER_REQUEST = 100;

type Page<T> = { data: T[] | null; error: { message: string } | null };

/** Every row of a query, one PAGE_ROWS page at a time. `page(from, to)`
 *  returns the query with `.range(from, to)`. Throws on a failed page. */
export async function selectAll<T>(page: (from: number, to: number) => PromiseLike<Page<T>>): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += PAGE_ROWS) {
    const { data, error } = await page(from, from + PAGE_ROWS - 1);
    if (error) throw new Error(error.message);
    const rows = data ?? [];
    out.push(...rows);
    if (rows.length < PAGE_ROWS) return out;
  }
}

/** `items` in slices of `size`, duplicates dropped. */
export function chunks<T>(items: T[], size = IDS_PER_REQUEST): T[][] {
  const unique = [...new Set(items)];
  const out: T[][] = [];
  for (let i = 0; i < unique.length; i += size) out.push(unique.slice(i, i + size));
  return out;
}

/** Every row for a long list of ids: the ids in chunks, each chunk paged. */
export async function selectAllByIds<T>(
  ids: string[],
  page: (batch: string[], from: number, to: number) => PromiseLike<Page<T>>
): Promise<T[]> {
  const parts = await Promise.all(chunks(ids).map((batch) => selectAll<T>((from, to) => page(batch, from, to))));
  return parts.flat();
}
