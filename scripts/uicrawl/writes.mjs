// Reads and writes per role through PostgREST on the uicrawl stack (real RLS,
// see README.md). Each case expects "ok" (rows returned/affected) or "no"
// (denied or 0 rows); "?" is printed as INFO. Run after up.sh:
//   node scripts/uicrawl/writes.mjs
// It changes the demo database (approves and shares one kid photo, adds an
// expense); run up.sh again for a clean seed.
import { sign } from "./jwt.mjs";
const B = "http://localhost:54321/rest/v1";
const T = "11111111-0000-0000-0000-000000000001";
const tok = {
  owner: sign({ sub: "aaaaaaaa-0000-0000-0000-000000000001", email: "abba@test.local", role: "authenticated", aud: "authenticated" }),
  kid: sign({ sub: "aaaaaaaa-0000-0000-0000-000000000003", email: "kid1@test.local", member_id: "bbbbbbbb-0000-0000-0000-000000000003", role: "authenticated", aud: "authenticated" }),
  guest: sign({ sub: "aaaaaaaa-0000-0000-0000-000000000005", email: "savta@test.local", role: "authenticated", aud: "authenticated" }),
  anon: sign({ role: "anon" }),
};
async function q(role, method, path, body) {
  const r = await fetch(B + path, { method, headers: { authorization: "Bearer " + tok[role], apikey: tok.anon, "content-type": "application/json", prefer: "return=representation" }, body: body ? JSON.stringify(body) : undefined });
  const t = await r.text(); let j; try { j = JSON.parse(t); } catch { j = t; }
  return { status: r.status, n: Array.isArray(j) ? j.length : 0, j };
}
const ownerGet = async (p) => (await q("owner", "GET", p)).j;
const item = (await ownerGet("/itinerary_items?select=id&limit=1"))[0].id;
const day = (await ownerGet("/itinerary_days?select=id&limit=1"))[0].id;
const cat = (await ownerGet("/budget_categories?select=id&limit=1"))[0].id;
const exp = (await ownerGet("/expenses?select=id&limit=1"))[0].id;
const pend = await ownerGet("/photos?select=id,status,shared_with_guests,uploaded_by&status=eq.pending");
const appr = await ownerGet("/photos?select=id&status=eq.approved&shared_with_guests=eq.false");
const cli = (await ownerGet("/checklist_items?select=id&limit=1"))[0].id;
const doc = (await ownerGet("/documents?select=id&limit=1"))[0]?.id;
const jar = (await ownerGet("/jar_quotes?select=id&limit=1"))[0]?.id;
console.log(`seed: pending photos ${pend.length}, approved-not-shared ${appr.length}`);
const cases = [];
const add = (role, name, expect, fn) => cases.push({ role, name, expect, fn });
const reads = ["documents", "expenses", "budget_categories", "trip_budget", "bookings", "kid_devices", "guests_allowlist", "guest_join_requests", "pocket_money", "checklists"];
for (const tb of reads) {
  add("owner", `read ${tb}`, "ok", () => q("owner", "GET", `/${tb}?select=*`));
  for (const r of ["kid", "guest", "anon"]) add(r, `read ${tb}`, tb === "pocket_money" && r === "kid" ? "?" : tb === "checklists" && r === "kid" ? "?" : "no", () => q(r, "GET", `/${tb}?select=*`));
}
add("guest", "read itinerary_days (only days with a shared item)", "?", () => q("guest", "GET", "/itinerary_days?select=id"));
for (const r of ["anon"]) add(r, "read itinerary_days", "no", () => q(r, "GET", "/itinerary_days?select=id"));
add("kid", "read itinerary_days", "ok", () => q("kid", "GET", "/itinerary_days?select=id"));
for (const r of ["kid", "guest", "anon"]) add(r, "read pending photos", r === "kid" ? "?" : "no", () => q(r, "GET", "/photos?select=id&status=eq.pending"));
add("guest", "read approved-not-shared photos (rule 3)", "no", () => q("guest", "GET", "/photos?select=id&status=eq.approved&shared_with_guests=eq.false"));
add("guest", "read approved+shared photos", "ok", () => q("guest", "GET", "/photos?select=id&status=eq.approved&shared_with_guests=eq.true"));
add("guest", "read members (only self)", "?", () => q("guest", "GET", "/members?select=id,role"));
add("kid", "read members", "?", () => q("kid", "GET", "/members?select=id,role"));
// writes that must fail for non-owners
const W = [
  ["update itinerary item", "PATCH", `/itinerary_items?id=eq.${item}`, { title: "X-hacked" }],
  ["update itinerary day", "PATCH", `/itinerary_days?id=eq.${day}`, { notes: "X-hacked" }],
  ["insert expense", "POST", "/expenses", { trip_id: T, category_id: cat, amount: 1, currency: "ILS", amount_ils: 1, description: "X", spent_on: "2026-11-20", created_by: "bbbbbbbb-0000-0000-0000-000000000003" }],
  ["update expense", "PATCH", `/expenses?id=eq.${exp}`, { description: "X-hacked" }],
  ["update budget", "PATCH", `/trip_budget?trip_id=eq.${T}`, { total_budget: 1 }],
  ["delete document", "DELETE", `/documents?id=eq.${doc}`],
  ["share approved photo with guests", "PATCH", `/photos?id=eq.${appr[0]?.id}`, { shared_with_guests: true }],
  ["self-promote to owner", "PATCH", "/members?role=neq.owner", { role: "owner" }],
  ["add guest to allowlist", "POST", "/guests_allowlist", { trip_id: T, email: "evil@x.local" }],
  ["rename trip", "PATCH", `/trips?id=eq.${T}`, { name: "X-hacked" }],
];
for (const [name, m, p, b] of W) for (const r of ["kid", "guest", "anon"]) add(r, name, "no", () => q(r, m, p, b));
// a kid may edit their own photo (caption), so the row comes back: the guard
// trigger must keep it pending and unshared (rule 3)
for (const r of ["kid", "guest", "anon"]) add(r, "approve+share a pending kid photo", "no", async () => {
  const res = await q(r, "PATCH", `/photos?id=eq.${pend[0]?.id}&select=status,shared_with_guests`, { status: "approved", shared_with_guests: true });
  return { ...res, n: (Array.isArray(res.j) ? res.j : []).filter((p) => p.status === "approved" || p.shared_with_guests).length };
});
add("kid", "tick checklist item", "?", () => q("kid", "PATCH", `/checklist_items?id=eq.${cli}`, { checked: true }));
add("guest", "delete jar quote", "no", () => q("guest", "DELETE", `/jar_quotes?id=eq.${jar}`));
add("kid", "delete jar quote", "?", () => q("kid", "DELETE", `/jar_quotes?id=eq.${jar}`));
// owner writes must succeed
add("owner", "update itinerary item", "ok", () => q("owner", "PATCH", `/itinerary_items?id=eq.${item}`, { title: "עודכן" }));
add("owner", "insert expense", "ok", () => q("owner", "POST", "/expenses", { trip_id: T, category_id: cat, amount: 10, currency: "ILS", amount_ils: 10, description: "בדיקה", spent_on: "2026-11-20", created_by: "bbbbbbbb-0000-0000-0000-000000000001" }));
add("owner", "update budget", "ok", () => q("owner", "PATCH", `/trip_budget?trip_id=eq.${T}`, { total_budget: 260000 }));
add("owner", "tick checklist item", "ok", () => q("owner", "PATCH", `/checklist_items?id=eq.${cli}`, { checked: true }));
// rule 3 sequence: approve alone is not enough; then share
if (pend[0]) {
  add("owner", "approve pending kid photo", "ok", () => q("owner", "PATCH", `/photos?id=eq.${pend[0].id}`, { status: "approved" }));
  add("guest", "sees it after approve only? (rule 3)", "no", () => q("guest", "GET", `/photos?select=id&id=eq.${pend[0].id}`));
  add("owner", "share it with guests", "ok", () => q("owner", "PATCH", `/photos?id=eq.${pend[0].id}`, { shared_with_guests: true }));
  add("guest", "sees it after approve+share", "ok", () => q("guest", "GET", `/photos?select=id&id=eq.${pend[0].id}`));
}
let fail = 0;
for (const c of cases) {
  const r = await c.fn();
  const got = r.n > 0 ? "ok" : "no";
  const verdict = c.expect === "?" ? "INFO" : got === c.expect ? "PASS" : "FAIL";
  if (verdict === "FAIL") fail++;
  console.log(`${verdict} ${c.role.padEnd(5)} ${c.name.padEnd(42)} -> ${got} (${r.status}, ${r.n} rows)`);
}
console.log(`\n${cases.length} cases, ${fail} FAIL`);
process.exit(fail ? 1 : 0);
