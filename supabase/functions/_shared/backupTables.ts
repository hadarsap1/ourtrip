// The tables both server backups read: backup-weekly (every table, to the
// private `backups` bucket) and backup-drive (the same list minus
// DRIVE_EXCLUDED, to the owner's Google Drive). Moved here from backup-weekly
// on 04/12/2026 so the two cannot drift apart. lib/backupTables.test.ts fails
// the build when a table the migrations create is missing from TABLES.

// Every public table carrying trip content. Storage objects (photos, docs,
// booking files) are backed by Supabase's own bucket durability and are not
// re-exported here - this is a structured-data snapshot.
//
// Keep this in step with the schema. `document_pin` in particular is not
// optional: it holds the per-vault salt, and without that row the passphrase
// cannot re-derive the key, so every locked document is lost for good.
export const TABLES = [
  "trips",
  "members",
  "kid_devices",
  "kid_device_registrations",
  "itinerary_days",
  "itinerary_items",
  "bookings",
  "booking_files",
  "budget_categories",
  "expenses",
  "expense_receipts",
  "cash_adjustments",
  "documents",
  "document_pin",
  "document_passkeys",
  // before photos: photos.album_id points here (00087)
  "albums",
  "photos",
  "google_photos",
  "messages",
  "message_reads",
  "guests_allowlist",
  "guest_join_links",
  "guest_join_requests",
  "map_pins",
  "routes",
  "place_options",
  "destination_facts",
  "country_profiles",
  "jar_quotes",
  "visa_requirements",
  "checklists",
  "checklist_items",
  "pocket_money",
  "pocket_expenses",
  "emergency_info",
  "phrasebook_entries",
  "push_subscriptions",
  // what guests were already told by push (00100): restored with it, a
  // restore does not push every old update again
  "guest_update_pushes",
  // comments and likes parents were already told about (00104): restored
  // with it, a restore does not push every old comment again
  "feedback_pushes",
  // guests who asked for the daily email (00101)
  "guest_email_optins",
  "fx_rates",
  // sharing (00043-00045) and steps (00041-00042) - lib/backupTables.test.ts
  // now fails the build when a table is missing here
  "posts",
  "post_photos",
  "episodes",
  "comments",
  "reactions",
  "feedback_seen",
  "content_views",
  // guests opening the app (00118); kept 90 days
  "guest_visits",
  "daily_steps",
  "step_tokens",
  "ai_usage",
  "trip_ai_settings",
  "trip_budget",
  // friends and their private chats (00110)
  "friend_links",
  "friend_messages",
  "friend_reads",
  "friend_push_settings",
  "friend_push_state",
] as const;

/**
 * Left out of the Drive copy (Hadar 04/12/2026: "sensitive documents stay
 * out"). The weekly backup inside Supabase still has them.
 *  - the documents vault and its key material;
 *  - credentials and live access: push endpoints, kid device secrets, step
 *    tokens, the guest join token - a copy of these on Drive would be
 *    a working key to the app, and none is needed to restore the trip.
 */
export const DRIVE_EXCLUDED: readonly string[] = [
  "documents",
  "document_pin",
  "document_passkeys",
  "push_subscriptions",
  "kid_devices",
  "kid_device_registrations",
  "step_tokens",
  "guest_join_links",
  // the FX cache (23k rows by 12/2026): fetched again from the rate API
  "fx_rates",
];

export const DRIVE_TABLES: readonly string[] = TABLES.filter((t) => !DRIVE_EXCLUDED.includes(t));

/**
 * Page order for tables without an `id` column: their primary key (read from
 * the live schema 04/12/2026). Paging without an order can repeat or skip
 * rows between pages. Every other table is ordered by id.
 */
export const ORDER_KEYS: Record<string, string[]> = {
  ai_usage: ["member_id", "fn", "day"],
  daily_steps: ["member_id", "date"],
  document_pin: ["trip_id"],
  emergency_info: ["trip_id", "country_code"],
  feedback_pushes: ["target_id"],
  feedback_seen: ["member_id", "target_id"],
  friend_push_settings: ["trip_id"],
  friend_push_state: ["link_id", "member_id"],
  friend_reads: ["link_id", "member_id"],
  fx_rates: ["day", "currency"],
  guest_email_optins: ["member_id"],
  guest_join_links: ["trip_id"],
  guest_update_pushes: ["target_id"],
  guests_allowlist: ["trip_id", "email"],
  message_reads: ["message_id", "member_id"],
  post_photos: ["post_id", "photo_id"],
  trip_ai_settings: ["trip_id"],
  trip_budget: ["trip_id"],
};

export const orderKeysFor = (table: string): string[] => ORDER_KEYS[table] ?? ["id"];
