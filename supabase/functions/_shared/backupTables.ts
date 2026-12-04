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
];

export const DRIVE_TABLES: readonly string[] = TABLES.filter((t) => !DRIVE_EXCLUDED.includes(t));
