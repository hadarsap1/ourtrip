# OurTrip - Product Specification

## 1. Users and permissions

| Role | Who | Sees | Edits |
|---|---|---|---|
| `owner` | Hadar + Sivan, Google OAuth, emails allowlisted in `members` | Everything | Everything |
| `kid` | Kids' tablet, PIN login on an owner-approved device | Today view (itinerary summary + weather), the route ahead (read-only: places, dates, plans), own journal, photos, the wall with friends and family (approved messages), phrasebook, emergency page, published stories, approved podcast episodes, and the comments on stories and episodes (read-only), likes (with names). Never documents, budget or bookings. Pocket money is hidden for now (flag) | Own journal entries, photo uploads (pending approval), wall messages (sent only after a parent approves), own stories (draft → sent for approval), likes. Parents record the podcast (DECISIONS #34) |
| `guest` | Specific invited emails via magic link, optionally grouped by a label (family / a class / friends) | Only content a parent shared: approved+shared photos, "completed" itinerary map, the wall (kids read it too; a kid's message reaches it after a parent approves), stories addressed to guests, approved+shared episodes, likes and comments on those | Messages on the wall, likes, own comments |
| (anyone with a link) | No account | A parent's own story marked public, after its publish time - copied photos only | Nothing |

### Auth flows
- **Owners**: Supabase Auth with Google OAuth. On first login, email must exist in `members` with role `owner`, otherwise sign out with an error page. The two owner emails are seeded in the initial migration (placeholder values - Hadar fills real emails in `.env` seed step).
- **Kids**: A kid session is a device-bound profile, not a full auth user. Owner registers the tablet from their own logged-in session (generates a device token stored in the DB + tablet localStorage). Kid unlocks with a 4-digit PIN (server-side verification, rate-limited via `failed_attempts`/`locked_until`). All kid API access goes through the device token, mapped server-side to a restricted `kid` role. **Design note (decide in Sprint 1, build in Sprint 6):** kid sessions are minted as Supabase-compatible JWTs by an Edge Function (device token + PIN → JWT with a `member_id` claim); the `current_member()` RLS helper must resolve both regular auth users and kid JWTs from day one.
- **Guests**: Owner adds guest email → system sends magic link (Supabase OTP over custom SMTP - see DECISIONS #17). On login, email must match the invited list and not be revoked. Sharing a forwarded link with a different email fails.

## 2. Features

### 2.1 Today view (home screen for owners and kids)
- Date, current location context, today's itinerary items in time order
- Weather for today's location (Open-Meteo), inline per itinerary day
- Relevant bookings for today (e.g. tonight's hotel with check-in code)
- Quick actions: add expense, add itinerary item, open emergency page
- Kid variant: simplified, larger touch targets, shows "where are we today", journal prompt of the day ("מה היה הכי כיף היום?")

### 2.2 Itinerary
- Trip → days → items. Day fields include `country_code` (drives weather, emergency page, phrasebook for that day). Item fields: title, start/end time, location name + lat/lng (Google Places autocomplete), notes, linked booking, status (`planned` / `done` / `cancelled`), `shared_with_guests` flag (applies to done items shown on guest map)
- Timeline view of all days; drag to reorder items within a day; move item to another day in max two taps
- Realtime: changes by one owner appear on the other's device without refresh

### 2.3 Bookings
- Types: `flight`, `hotel`, `train`, `attraction`, `car_rental`, `other`
- Common fields: title, dates, confirmation code, cost + currency, status (`booked` / `paid` / `cancelled`), attached file (PDF/image in Storage), notes, link URL
- Type-specific fields stored in a `details` jsonb column: flight (flight number, terminal), hotel (check-in/out times, address)
- Each booking can link to itinerary days; cost auto-creates a budget expense (editable)

### 2.4 Budget
- Categories: flights, lodging, food, attractions, transport, shopping, misc (Hebrew labels in UI)
- Planned amount per category vs. actual
- Fast expense entry (target: 3 taps): amount → currency → category. Description optional
- Currency: expense stored in original currency + ILS conversion at that day's rate. Base currency ILS. **FX provider: open.er-api.com / exchangerate.host (global coverage - round-the-world trip crosses many non-ECB currencies), Frankfurter fallback, last-known-rate final fallback; rate cached daily in DB**
- Dashboard: total vs. budget, per-category bars, daily burn rate, projected end-of-trip total
- Live rates widget + quick converter

### 2.5 Documents vault (owners only)
- Upload PDF/images to Supabase Storage (private bucket), fields: title, tags (passport/insurance/vaccine/visa/other), notes
- Access via short-lived signed URLs
- "Available offline" toggle per document → file cached in IndexedDB on that device, encrypted at rest is not required (device-level security assumed), but wipe on logout
- Search by title/tag

### 2.6 Maps
- Google Maps embed: pins for all itinerary items, colored per day; saved custom pins; drawable/saved routes (stored in `routes`)
- Offline: static map snapshot image of today's area auto-cached daily; deep link to open location in the Google Maps app
- Guest map: only `done` + shared items

### 2.7 Weather
- Open-Meteo per itinerary day location, cached; shown in today view and timeline
- In-app alert if rain probability > 50% on a day with an outdoor-tagged item

### 2.7a Options bank ("בנק אפשרויות") - owners only
- A per-destination bank of candidate places (`place_options`): hotels, restaurants, attractions, activities, transport, shops. Grouped country → area, filterable by category
- Three ways in, one list out:
  - **manual** - typed in
  - **facebook** - paste the *text* of a post; an Edge Function (`extract-places`) asks Claude for structured candidates and the owner ticks which to keep. Fetching a Facebook post server-side is not possible (login wall) and scraping breaches their terms, so pasting is the supported path. The post URL is kept on each option as `source_url`
  - **ai** - saved from "מה בסביבה" (2.8), which now parks its maybe-list here instead of a separate table
- Each option carries an optional `booking_url` for actually reserving it
- Lifecycle: `option` → `shortlist` → `planned` | `booked` | `rejected`. Two exits, because one was never enough:
  - **`planned`** - from an itinerary day, "הוספה מבנק האפשרויות" lists that day's country ordered by area then distance from the day's own location, and one tap creates an itinerary item and links it (`itinerary_item_id`). This is the exit for attractions, restaurants, viewpoints and walks - everything you do not reserve
  - **`booked`** - promoting an option creates a real booking (2.3) and links the two. The exit for hotels
  - Either way the option stays in the bank as planning history rather than being consumed, and both FKs are `ON DELETE SET NULL`
- Each area header shows days planned there, options collected and how many are already on the itinerary, so a bank of hundreds reads as a set of finite decisions rather than a feed
- Replaces the earlier `saved_links` and `saved_recommendations`, which were two half-versions of this split by how an item was created

### 2.8 Local recommendations
- "מה בסביבה" screen: based on current GPS or selected itinerary day
- Server-side Edge Function calls Anthropic API + Google Places: kid-friendly restaurants, attractions, tips; results in Hebrew
- One-tap save of a recommendation into the itinerary or a "maybe" list

### 2.9 Kids experience
- Journal ("יומן המסע", `/stories`, one feed with the stories since 00078, DECISIONS #45): text + mood emoji + optional title + photos (via `post_photos`, each photo through its own approval), auto-tagged with date + location; one question "מי רואה?" - only us / friends too / open blog; gentle daily prompt notification on the tablet
- Photo pipeline - approval and sharing are separate:
  - Kid uploads always start `pending` (server-enforced trigger) → owner approval queue → `approved` (visible to family) or `rejected` (visible to owners only)
  - Guests see a photo only when `status='approved'` **and** an owner explicitly set `shared_with_guests=true`. Owner uploads may skip approval but still require the explicit share step - nothing is guest-visible by default (DECISIONS #5)
  - Albums by theme (00087, DECISIONS #58): the photos screen has two tabs, "לפי מקום" and "אלבומים". A photo uploaded into an album belongs to it only - not in the place grid, the updates feed or the home (the "vibe" photos must not take the focus from the updates). Parents create, rename, share and delete albums (deleting removes its photos); parents and kids upload into them. A parent's upload into a shared album is shared at once ("העלאה ושיתוף עם אורחים"); a kid's waits in the approval queue, which offers "אישור ושיתוף באלבום". Guests see shared albums only. In-app notification, no push: "N חדשות" on the album card, a line on the guest home ("3 תמונות חדשות באלבום אווירה", opens the album) and a count on the photos door (guests and kids), since the member last opened that album. Online only
- Messages: two walls - family (owners + kids) and guests (owners + guests) - bridged one message at a time by a parent (DECISIONS #18, #30); unread badges via `message_reads`
- Pocket money: each kid has a trip allowance (set by owner); kid logs purchases, sees remaining balance with a fun progress visual; owner sees it in the budget screen as an info section (not counted in family budget totals)

### 2.10 Guest portal
- Clean read-only web page (no install): approved+shared photos by day, "where we've been" map (a card at the top of the journal), the wall ("הודעות"). Guests read the journal entries a parent published to them (DECISIONS #45)
- Hebrew UI
- Branded "סו-בב עולם!" (DECISIONS #25): stories and the podcast lead the tabs

### 2.10a Sharing - stories, podcast, likes, comments (docs/DESIGN-sharing.md, migrations 00043-00046)
- **Guest list**: invite a whole pasted list (name + email per line) with one label; guests grouped by label; a ready WhatsApp message for collecting emails. Every guest sees the same content (DECISIONS #29)
- **Stories = the journal** (`/stories`, DECISIONS #45): optional title, body, mood, photos, city/country, audience family / guests / public, optional "publish after". Parents publish; a kid's family entry saves at once, a kid's entry for friends is sent for approval. Guests see a story's photos only if each is approved and shared; the publish sheet offers to do that in the same tap (DECISIONS #26)
- **Open blog** (`/s/<slug>`): a parent's own story only, copied photos, noindex, no comments, Open Graph for link previews (DECISIONS #27)
- **Podcast** (`/podcast`): one take with pause/resume, up to 20 minutes, a switch for external mics (on by default: a live clarity chain - rumble cut, less chest boom, more presence, gentle compression, 128 kbps) or the phone's own (noise suppression + auto gain, a lighter chain; DECISIONS #50, #75), a notice when the mic is on Bluetooth, preview before saving, saved on the device and uploaded later when offline. Recording keeps the screen on; if the screen goes off anyway (iPhone), the part so far is kept, the take pauses, and resume continues it as one take (parts joined to WAV). Parents edit an episode: rename, mark a part by dragging on the waveform or by tapping start/end while listening (half-second nudges), keep or cut it, shorten every pause over 0.7 s to 0.5 s in one tap (on the device, no AI), add a new take or join another episode at the end, undo; saved as a new 32 kHz mono WAV file at -16 LUFS (00047, 00080, 00109; DECISIONS #49, #75), approval and sharing unchanged. Kid recordings are pending until a parent approves; sharing with guests is a separate step; never public (DECISIONS #28)
- **Likes and comments**: four like kinds on stories and episodes for owners, kids and guests; comments from guests and parents only. Kids see likes with names and never comments; a parent can show one comment to the kids
- **Who saw it** (parents only, 00085, DECISIONS #57): on an update, a photo and an episode that went out to guests, "N ראו" (eye icon) / "N האזינו" (play icon); a tap lists the guests by name with the last time, and for an episode how far they listened ("האזנה: 12:30 מתוך 18:00 (70%)"). Guests only, each counted once; parents, kids and test guests are not counted. An update counts when its card was at least half on screen for 2 s (the feed has no page to open), a photo when its sheet opens, an episode when play is pressed. Views made offline wait on the device and are sent quietly when the network is back. Guests are not told
- **Guests' activity** (parents only, `/guests/activity`, 00118, DECISIONS #86): who of the guests came in, when and what they did. Three tiles (guests / came in this week / not in for 14 days, a tap filters the list), a list by guest (last seen, visits, views, listens, likes, comments, wall messages; a tap opens that guest's timeline) and a feed of everyone's latest events. A visit = the app opened; opens under 30 minutes apart are one visit. Guests only (a friend's tablet is marked); parents, kids and test guests are not counted. No per-screen tracking, no device stored. The last 90 days; visits older than that are deleted nightly. Online only. Guests are not told
- **The bridge**: a parent copies one message at a time between the family and guests walls (kid → guests, guest → family), attributed, and can take it back (DECISIONS #30)
- **WhatsApp**: after publishing, one prepared line with the link through the phone's share sheet (wa.me fallback)

### 2.11 Checklists
- Packing lists + ad-hoc checklists (e.g. "leaving the hotel"), reusable templates (instances keep `source_template_id`), shared realtime check-off, assignable to a member

### 2.12 Emergency page
- **Per country** (keyed by `country_code`, following the itinerary): local emergency numbers, Israeli embassy contact, insurance policy details + insurer hotline, current hotel name/address/phone, blood-type/allergy notes if owners add them
- The page shown defaults to the current day's country; all countries' pages are cached offline
- Reachable in one tap from any screen (persistent icon), fully offline

### 2.13 Phrasebook
- Useful phrases **per destination language** (multi-country trip: one set per language, tagged `language` + optional `country_code`), grouped (greetings, food, emergency, transport), with "show to a local" full-screen large-text mode; works offline; content generated once per language via Anthropic API and stored

### 2.14 Notifications (Web Push)
- Weather alert (rain on outdoor day), flight check-in reminder (24h before flight booking), new message on the family wall, new photo pending approval (owners)
- Guests (opt-in per device, from the guest home or settings): a new update or podcast episode they may see; never 22:00-07:00 Israel time (sent at 07:00). Nothing else goes to guests by push (DECISIONS #71, 00100)
- Guests (opt-in, from settings or the iPhone card): a daily email at 08:00 Israel time with the updates and episodes shared with them since the last one, only when there is something new; one-press unsubscribe link (DECISIONS #72, 00101)
- Note: on iOS, Web Push requires the PWA installed to home screen (iOS 16.4+) - include install instructions screen

### 2.15 Where's the car
- One tap saves current GPS as "car/hotel" pin with optional photo; one tap navigates back via Google Maps deep link

## 3. Offline strategy
- Service Worker: app shell cached (all static assets), stale-while-revalidate for data
- IndexedDB stores: `documents_offline`, `today_itinerary`, `emergency_pages`, `phrasebook`, `pending_writes`
- Writes made offline enter `pending_writes` queue → replayed on reconnect. Conflict policy: last-write-wins (comparing `updated_at`); if server version changed since read, apply and show a toast "עודכן גם ממכשיר אחר - בדקו את הפריט"
- Clear Hebrew offline banner on non-cached screens

## 4. Out of scope (do not build)
- Memory book PDF export (data model must not block it later)
- Live flight status tracking (booking includes a manual link field instead)
- Email-forwarding booking auto-extraction (backlog, only if time remains after sprint 8)
- Multi-trip UI (schema supports multiple trips; UI assumes one active trip)

## 5. Non-functional
- Lighthouse PWA installable; app usable on 390px viewport; interactions < 100ms perceived (optimistic UI on writes)
- Photo uploads client-side compressed to max 1600px / ~300KB before upload
- Weekly automated DB backup: scheduled Edge Function exports tables to a Storage backup bucket
