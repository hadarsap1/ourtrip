-- The "תאילנד 2024" Google Maps list Asaf Lotan shared, into the options bank.
-- Data only. No policy change: place_options stays owner-only
-- (place_options_owner_all), so kids and guests see none of it.
--
-- 57 places: Phuket, Khao Lak, Khao Sok, Mae Hong Son, Pai, Chiang Mai.
-- Each row keeps Asaf's own note, the Google rating as the list showed it, and
-- the list link as source_url. The places the list marks as gone or closed for
-- good (Khao Sok Viewpoint, dusitD2 Chiang Mai, Hua Chang Waterfall) go in as
-- 'rejected', so they are on record but out of the way.
--
-- NO COORDINATES ON PURPOSE. The list gave names, not points, and a guessed
-- lat/lng is exactly what 00035 had to clean up. Rows go in unlocated; the
-- bank's "איתור המקומות על המפה" (geocode-places) resolves them by name.
-- maps_url is a Google Maps search for the name, so every row opens on a map.
--
-- ALREADY IN THE BANK. Eight of the places were saved before from other
-- sources. Three under the same title (Grand Canyon Water Park, Om Garden Cafe,
-- Doi Inthanon) and five under another name, found by reading the live bank:
--   Fern Resort -> "fern", Buatong Waterfall -> "Bua Tong Sticky Waterfall" and
--   "מפלי בואה טונג - המפלים הדביקים", Kho Ku So -> "גשר הבמבוק בון קו קו סו",
--   Pai Canyon -> "קניון פאי", Nam Lod Cave -> "מערת טהם לוד".
-- None of these is added again; Asaf's line is appended to the existing row's
-- note instead, so nothing he said is lost and the bank gains no duplicate.
--
-- Idempotent: a title the trip already has in Thailand (compared with
-- label_key, as 00071 does) is not added again, and a note that already has
-- Asaf's line is not appended to twice.

create temporary table asaf_list (title text, area text, category text, note text, status text, maps_url text);
insert into asaf_list values
  ('WOODDY KITCHEN THAI COOKING CLASS', 'פוקט', 'activity', 'מהרשימה "תאילנד 2024" של אסף לוטן. דירוג בגוגל 5.0 (585 ביקורות). אסף: שיעור בישול תאילנדי.', 'option', 'https://www.google.com/maps/search/?api=1&query=WOODDY%20KITCHEN%20THAI%20COOKING%20CLASS%2C%20Phuket%2C%20Thailand'),
  ('Mae Somchit Kata Fresh Market', 'פוקט', 'shop', 'מהרשימה "תאילנד 2024" של אסף לוטן. דירוג בגוגל 4.3 (534 ביקורות). אסף: שוק מקומי קטן ליד המלון. התחלנו שם את השיעור בישול.', 'option', 'https://www.google.com/maps/search/?api=1&query=Mae%20Somchit%20Kata%20Fresh%20Market%2C%20Phuket%2C%20Thailand'),
  ('OZO Phuket', 'פוקט', 'hotel', 'מהרשימה "תאילנד 2024" של אסף לוטן. דירוג בגוגל 4.6 (1,860 ביקורות). אסף: מלון בפוקט.', 'option', 'https://www.google.com/maps/search/?api=1&query=OZO%20Phuket%2C%20Phuket%2C%20Thailand'),
  ('Khlong Sang-Ne', 'קאו לאק', 'activity', 'מהרשימה "תאילנד 2024" של אסף לוטן. דירוג בגוגל 4.6 (316 ביקורות). אסף: שייט בקיאק.', 'option', 'https://www.google.com/maps/search/?api=1&query=Khlong%20Sang-Ne%2C%20Khao%20Lak%2C%20Thailand'),
  ('Takua Pa', 'טקואה פה', 'shop', 'מהרשימה "תאילנד 2024" של אסף לוטן. אסף: שוק מקומי קטן.', 'option', 'https://www.google.com/maps/search/?api=1&query=Takua%20Pa%2C%20Takua%20Pa%2C%20Thailand'),
  ('Takola Village', 'קאו לאק', 'shop', 'מהרשימה "תאילנד 2024" של אסף לוטן. דירוג בגוגל 4.1 (10 ביקורות). אסף: איסוף למלון.', 'option', 'https://www.google.com/maps/search/?api=1&query=Takola%20Village%2C%20Khao%20Lak%2C%20Thailand'),
  ('Sook Siam Khaolak', 'קאו לאק', 'restaurant', 'מהרשימה "תאילנד 2024" של אסף לוטן. דירוג בגוגל 4.8 (217 ביקורות). אסף: המלצה על מסעדה בקאו לאק. סגורה זמנית לפי הרשימה, לבדוק לפני שהולכים.', 'option', 'https://www.google.com/maps/search/?api=1&query=Sook%20Siam%20Khaolak%2C%20Khao%20Lak%2C%20Thailand'),
  ('Kalima Resort and Villa Khao Lak', 'קאו לאק', 'hotel', 'מהרשימה "תאילנד 2024" של אסף לוטן. דירוג בגוגל 4.5 (1,544 ביקורות). אסף: המלון שלנו בקאו לאק.', 'option', 'https://www.google.com/maps/search/?api=1&query=Kalima%20Resort%20and%20Villa%20Khao%20Lak%2C%20Khao%20Lak%2C%20Thailand'),
  ('Khao Sok Viewpoint', 'קאו סוק', 'attraction', 'מהרשימה "תאילנד 2024" של אסף לוטן. אסף: נקודת תצפית על השמורה. לפי הרשימה המקום כבר לא קיים.', 'rejected', 'https://www.google.com/maps/search/?api=1&query=Khao%20Sok%20Viewpoint%2C%20Khao%20Sok%2C%20Thailand'),
  ('Rock & Treehouse Resort Khao Sok', 'קאו סוק', 'hotel', 'מהרשימה "תאילנד 2024" של אסף לוטן. דירוג בגוגל 4.5 (670 ביקורות). אסף: המלון שלנו בקאו סאק.', 'option', 'https://www.google.com/maps/search/?api=1&query=Rock%20%26%20Treehouse%20Resort%20Khao%20Sok%2C%20Khao%20Sok%2C%20Thailand'),
  ('Salween Home Restaurant', 'מאי הונג סון', 'restaurant', 'מהרשימה "תאילנד 2024" של אסף לוטן. דירוג בגוגל 4.7 (954 ביקורות). אסף: מסעדה בורמזית שאכלנו בה צהרים. מומלצת.', 'option', 'https://www.google.com/maps/search/?api=1&query=Salween%20Home%20Restaurant%2C%20Mae%20Hong%20Son%2C%20Thailand'),
  ('Wat Phra That Doi Kong Mu', 'מאי הונג סון', 'attraction', 'מהרשימה "תאילנד 2024" של אסף לוטן. דירוג בגוגל 4.6 (4,133 ביקורות). אסף: מקדש מעל העיר.', 'option', 'https://www.google.com/maps/search/?api=1&query=Wat%20Phra%20That%20Doi%20Kong%20Mu%2C%20Mae%20Hong%20Son%2C%20Thailand'),
  ('Su Tong Pae Bridge', 'מאי הונג סון', 'attraction', 'מהרשימה "תאילנד 2024" של אסף לוטן. דירוג בגוגל 4.6 (1,573 ביקורות). אסף: מקדש וגשר במבוק.', 'option', 'https://www.google.com/maps/search/?api=1&query=Su%20Tong%20Pae%20Bridge%2C%20Mae%20Hong%20Son%2C%20Thailand'),
  ('Morpaeng Waterfall', 'פאי', 'nature', 'מהרשימה "תאילנד 2024" של אסף לוטן. דירוג בגוגל 4.1 (2,093 ביקורות).', 'option', 'https://www.google.com/maps/search/?api=1&query=Morpaeng%20Waterfall%2C%20Pai%2C%20Thailand'),
  ('Yun Lai Viewpoint', 'פאי', 'attraction', 'מהרשימה "תאילנד 2024" של אסף לוטן. דירוג בגוגל 4.4 (5,196 ביקורות). אסף: תצפית מעל הכפר הסיני.', 'option', 'https://www.google.com/maps/search/?api=1&query=Yun%20Lai%20Viewpoint%2C%20Pai%2C%20Thailand'),
  ('OK Mart', 'פאי', 'shop', 'מהרשימה "תאילנד 2024" של אסף לוטן. דירוג בגוגל 3.6 (728 ביקורות). אסף: עצירה בדרך לפאי.', 'option', 'https://www.google.com/maps/search/?api=1&query=OK%20Mart%2C%20Pai%2C%20Thailand'),
  ('Thai Silk Village Co.,LTD.', 'צ''אנג מאי', 'shop', 'מהרשימה "תאילנד 2024" של אסף לוטן. דירוג בגוגל 4.2 (1,060 ביקורות).', 'option', 'https://www.google.com/maps/search/?api=1&query=Thai%20Silk%20Village%20Co.%2CLTD.%2C%20Chiang%20Mai%2C%20Thailand'),
  ('Low Tide Nangthong Surf Club, Khaolak', 'קאו לאק', 'activity', 'מהרשימה "תאילנד 2024" של אסף לוטן. דירוג בגוגל 4.9 (34 ביקורות).', 'option', 'https://www.google.com/maps/search/?api=1&query=Low%20Tide%20Nangthong%20Surf%20Club%2C%20Khaolak%2C%20Khao%20Lak%2C%20Thailand'),
  ('Bang Niang Market', 'קאו לאק', 'shop', 'מהרשימה "תאילנד 2024" של אסף לוטן. דירוג בגוגל 4.2 (9,532 ביקורות).', 'option', 'https://www.google.com/maps/search/?api=1&query=Bang%20Niang%20Market%2C%20Khao%20Lak%2C%20Thailand'),
  ('Maan kayaking', 'קאו לאק', 'activity', 'מהרשימה "תאילנד 2024" של אסף לוטן. דירוג בגוגל 4.8 (108 ביקורות).', 'option', 'https://www.google.com/maps/search/?api=1&query=Maan%20kayaking%2C%20Khao%20Lak%2C%20Thailand'),
  ('Orchid Farm', 'צ''אנג מאי', 'nature', 'מהרשימה "תאילנד 2024" של אסף לוטן. דירוג בגוגל 4.2 (4,218 ביקורות).', 'option', 'https://www.google.com/maps/search/?api=1&query=Orchid%20Farm%2C%20Chiang%20Mai%2C%20Thailand'),
  ('dusitD2 Chiang Mai', 'צ''אנג מאי', 'hotel', 'מהרשימה "תאילנד 2024" של אסף לוטן. דירוג בגוגל 4.5 (1,565 ביקורות). סגור לצמיתות לפי הרשימה.', 'rejected', 'https://www.google.com/maps/search/?api=1&query=dusitD2%20Chiang%20Mai%2C%20Chiang%20Mai%2C%20Thailand'),
  ('Fern Resort', 'מאי הונג סון', 'hotel', 'מהרשימה "תאילנד 2024" של אסף לוטן. דירוג בגוגל 4.5 (960 ביקורות).', 'option', 'https://www.google.com/maps/search/?api=1&query=Fern%20Resort%2C%20Mae%20Hong%20Son%2C%20Thailand'),
  ('Buri Gallery House Resort', 'צ''אנג מאי', 'hotel', 'מהרשימה "תאילנד 2024" של אסף לוטן. דירוג בגוגל 4.6 (743 ביקורות).', 'option', 'https://www.google.com/maps/search/?api=1&query=Buri%20Gallery%20House%20Resort%2C%20Chiang%20Mai%2C%20Thailand'),
  ('Montha Than Waterfall Trailhead', 'צ''אנג מאי', 'nature', 'מהרשימה "תאילנד 2024" של אסף לוטן. דירוג בגוגל 4.5 (357 ביקורות).', 'option', 'https://www.google.com/maps/search/?api=1&query=Montha%20Than%20Waterfall%20Trailhead%2C%20Chiang%20Mai%2C%20Thailand'),
  ('Dantewada', 'צ''אנג מאי', 'attraction', 'מהרשימה "תאילנד 2024" של אסף לוטן. דירוג בגוגל 4.5 (6,114 ביקורות).', 'option', 'https://www.google.com/maps/search/?api=1&query=Dantewada%2C%20Chiang%20Mai%2C%20Thailand'),
  ('Buatong Waterfall-Chet Si Fountain National Park', 'צ''אנג מאי', 'nature', 'מהרשימה "תאילנד 2024" של אסף לוטן. דירוג בגוגל 4.7 (7,962 ביקורות).', 'option', 'https://www.google.com/maps/search/?api=1&query=Buatong%20Waterfall-Chet%20Si%20Fountain%20National%20Park%2C%20Chiang%20Mai%2C%20Thailand'),
  ('Mok Fa Waterfall', 'צ''אנג מאי', 'nature', 'מהרשימה "תאילנד 2024" של אסף לוטן. דירוג בגוגל 4.5 (1,363 ביקורות).', 'option', 'https://www.google.com/maps/search/?api=1&query=Mok%20Fa%20Waterfall%2C%20Chiang%20Mai%2C%20Thailand'),
  ('Kiew Lom Viewpoint', 'צ''אנג מאי', 'attraction', 'מהרשימה "תאילנד 2024" של אסף לוטן. דירוג בגוגל 4.5 (3,820 ביקורות).', 'option', 'https://www.google.com/maps/search/?api=1&query=Kiew%20Lom%20Viewpoint%2C%20Chiang%20Mai%2C%20Thailand'),
  ('Two Huts Pai', 'פאי', 'restaurant', 'מהרשימה "תאילנד 2024" של אסף לוטן. דירוג בגוגל 4.7 (1,577 ביקורות).', 'option', 'https://www.google.com/maps/search/?api=1&query=Two%20Huts%20Pai%2C%20Pai%2C%20Thailand'),
  ('Wat Den Sali Sri Muang Kaen', 'צ''אנג מאי', 'attraction', 'מהרשימה "תאילנד 2024" של אסף לוטן. דירוג בגוגל 4.7 (7,968 ביקורות).', 'option', 'https://www.google.com/maps/search/?api=1&query=Wat%20Den%20Sali%20Sri%20Muang%20Kaen%2C%20Chiang%20Mai%2C%20Thailand'),
  ('Wua Lai Walking Street Saturday Market', 'צ''אנג מאי', 'shop', 'מהרשימה "תאילנד 2024" של אסף לוטן. דירוג בגוגל 4.5 (8,386 ביקורות).', 'option', 'https://www.google.com/maps/search/?api=1&query=Wua%20Lai%20Walking%20Street%20Saturday%20Market%2C%20Chiang%20Mai%2C%20Thailand'),
  ('Chiang Mai Night Bazaar', 'צ''אנג מאי', 'shop', 'מהרשימה "תאילנד 2024" של אסף לוטן. דירוג בגוגל 4.3 (28,122 ביקורות).', 'option', 'https://www.google.com/maps/search/?api=1&query=Chiang%20Mai%20Night%20Bazaar%2C%20Chiang%20Mai%2C%20Thailand'),
  ('Doi Inthanon', 'דוי אינתנון', 'nature', 'מהרשימה "תאילנד 2024" של אסף לוטן. דירוג בגוגל 4.6 (3,824 ביקורות).', 'option', 'https://www.google.com/maps/search/?api=1&query=Doi%20Inthanon%2C%20Doi%20Inthanon%2C%20Thailand'),
  ('Lanna Folklife Centre', 'צ''אנג מאי', 'attraction', 'מהרשימה "תאילנד 2024" של אסף לוטן. דירוג בגוגל 4.3 (1,332 ביקורות).', 'option', 'https://www.google.com/maps/search/?api=1&query=Lanna%20Folklife%20Centre%2C%20Chiang%20Mai%2C%20Thailand'),
  ('Wat Pha Lad', 'צ''אנג מאי', 'attraction', 'מהרשימה "תאילנד 2024" של אסף לוטן. דירוג בגוגל 4.8 (8,962 ביקורות).', 'option', 'https://www.google.com/maps/search/?api=1&query=Wat%20Pha%20Lad%2C%20Chiang%20Mai%2C%20Thailand'),
  ('Wat Phra That Mae Yen', 'פאי', 'attraction', 'מהרשימה "תאילנד 2024" של אסף לוטן. דירוג בגוגל 4.4 (1,737 ביקורות).', 'option', 'https://www.google.com/maps/search/?api=1&query=Wat%20Phra%20That%20Mae%20Yen%2C%20Pai%2C%20Thailand'),
  ('Doi Suthep', 'צ''אנג מאי', 'nature', 'מהרשימה "תאילנד 2024" של אסף לוטן. דירוג בגוגל 4.6 (2,517 ביקורות).', 'option', 'https://www.google.com/maps/search/?api=1&query=Doi%20Suthep%2C%20Chiang%20Mai%2C%20Thailand'),
  ('Na''s Kitchen', 'צ''אנג מאי', 'restaurant', 'מהרשימה "תאילנד 2024" של אסף לוטן. דירוג בגוגל 4.6 (1,116 ביקורות). אסף: הדג הכי טוב שבייט אכל בחיים שלו.', 'option', 'https://www.google.com/maps/search/?api=1&query=Na%27s%20Kitchen%2C%20Chiang%20Mai%2C%20Thailand'),
  ('Chiang Mai Night Market', 'צ''אנג מאי', 'shop', 'מהרשימה "תאילנד 2024" של אסף לוטן. דירוג בגוגל 4.5 (2,710 ביקורות). אסף: שוק לילה, המלצה של יואב.', 'option', 'https://www.google.com/maps/search/?api=1&query=Chiang%20Mai%20Night%20Market%2C%20Chiang%20Mai%2C%20Thailand'),
  ('Grand Canyon Water Park', 'צ''אנג מאי', 'activity', 'מהרשימה "תאילנד 2024" של אסף לוטן. דירוג בגוגל 4.4 (5,266 ביקורות).', 'option', 'https://www.google.com/maps/search/?api=1&query=Grand%20Canyon%20Water%20Park%2C%20Chiang%20Mai%2C%20Thailand'),
  ('BLOCK & PLAY Cafe Chiang Mai', 'צ''אנג מאי', 'restaurant', 'מהרשימה "תאילנד 2024" של אסף לוטן. דירוג בגוגל 4.2 (79 ביקורות).', 'option', 'https://www.google.com/maps/search/?api=1&query=BLOCK%20%26%20PLAY%20Cafe%20Chiang%20Mai%2C%20Chiang%20Mai%2C%20Thailand'),
  ('Wat Phra Singh Woramahawihan', 'צ''אנג מאי', 'attraction', 'מהרשימה "תאילנד 2024" של אסף לוטן. דירוג בגוגל 4.7 (17,901 ביקורות).', 'option', 'https://www.google.com/maps/search/?api=1&query=Wat%20Phra%20Singh%20Woramahawihan%2C%20Chiang%20Mai%2C%20Thailand'),
  ('Maya Burger Queen', 'פאי', 'restaurant', 'מהרשימה "תאילנד 2024" של אסף לוטן. דירוג בגוגל 4.3 (1,089 ביקורות).', 'option', 'https://www.google.com/maps/search/?api=1&query=Maya%20Burger%20Queen%2C%20Pai%2C%20Thailand'),
  ('Paiviman Resort', 'פאי', 'hotel', 'מהרשימה "תאילנד 2024" של אסף לוטן. דירוג בגוגל 4.3 (150 ביקורות).', 'option', 'https://www.google.com/maps/search/?api=1&query=Paiviman%20Resort%2C%20Pai%2C%20Thailand'),
  ('Pai Cherkaew Boutique', 'פאי', 'hotel', 'מהרשימה "תאילנד 2024" של אסף לוטן. דירוג בגוגל 4.5 (170 ביקורות).', 'option', 'https://www.google.com/maps/search/?api=1&query=Pai%20Cherkaew%20Boutique%2C%20Pai%2C%20Thailand'),
  ('Pong Dueat Geyser', 'פאי', 'nature', 'מהרשימה "תאילנד 2024" של אסף לוטן. דירוג בגוגל 4.4 (769 ביקורות). אסף: נקודת עצירה בדרך לפיי / מיואב.', 'option', 'https://www.google.com/maps/search/?api=1&query=Pong%20Dueat%20Geyser%2C%20Pai%2C%20Thailand'),
  ('Om Garden Cafe', 'פאי', 'restaurant', 'מהרשימה "תאילנד 2024" של אסף לוטן. דירוג בגוגל 4.6 (1,801 ביקורות). אסף: המלצה של יואב למסעדה.', 'option', 'https://www.google.com/maps/search/?api=1&query=Om%20Garden%20Cafe%2C%20Pai%2C%20Thailand'),
  ('Dacha Tree Cafe, Gallery & Deli', 'פאי', 'restaurant', 'מהרשימה "תאילנד 2024" של אסף לוטן. דירוג בגוגל 4.4 (85 ביקורות). אסף: המלצה של יואב למסעדה.', 'option', 'https://www.google.com/maps/search/?api=1&query=Dacha%20Tree%20Cafe%2C%20Gallery%20%26%20Deli%2C%20Pai%2C%20Thailand'),
  ('Nam Lod Cave', 'פאי', 'nature', 'מהרשימה "תאילנד 2024" של אסף לוטן. דירוג בגוגל 4.5 (2,583 ביקורות).', 'option', 'https://www.google.com/maps/search/?api=1&query=Nam%20Lod%20Cave%2C%20Pai%2C%20Thailand'),
  ('Pai Walking Street', 'פאי', 'shop', 'מהרשימה "תאילנד 2024" של אסף לוטן. דירוג בגוגל 4.5 (2,665 ביקורות).', 'option', 'https://www.google.com/maps/search/?api=1&query=Pai%20Walking%20Street%2C%20Pai%2C%20Thailand'),
  ('Hua Chang Waterfall', 'פאי', 'nature', 'מהרשימה "תאילנד 2024" של אסף לוטן. לפי הרשימה המקום כבר לא קיים.', 'rejected', 'https://www.google.com/maps/search/?api=1&query=Hua%20Chang%20Waterfall%2C%20Pai%2C%20Thailand'),
  ('Startpoint Mae Yen Waterfall', 'פאי', 'nature', 'מהרשימה "תאילנד 2024" של אסף לוטן. דירוג בגוגל 4.4 (125 ביקורות).', 'option', 'https://www.google.com/maps/search/?api=1&query=Startpoint%20Mae%20Yen%20Waterfall%2C%20Pai%2C%20Thailand'),
  ('Mae Yen Waterfall', 'פאי', 'nature', 'מהרשימה "תאילנד 2024" של אסף לוטן. דירוג בגוגל 4.5 (221 ביקורות).', 'option', 'https://www.google.com/maps/search/?api=1&query=Mae%20Yen%20Waterfall%2C%20Pai%2C%20Thailand'),
  ('Pai Canyon', 'פאי', 'nature', 'מהרשימה "תאילנד 2024" של אסף לוטן. דירוג בגוגל 4.5 (8,628 ביקורות).', 'option', 'https://www.google.com/maps/search/?api=1&query=Pai%20Canyon%2C%20Pai%2C%20Thailand'),
  ('Pam Bok Waterfall', 'פאי', 'nature', 'מהרשימה "תאילנד 2024" של אסף לוטן. דירוג בגוגל 3.2 (1,046 ביקורות).', 'option', 'https://www.google.com/maps/search/?api=1&query=Pam%20Bok%20Waterfall%2C%20Pai%2C%20Thailand'),
  ('Kho Ku So Bamboo Bridge', 'פאי', 'attraction', 'מהרשימה "תאילנד 2024" של אסף לוטן. דירוג בגוגל 4.6 (4,270 ביקורות).', 'option', 'https://www.google.com/maps/search/?api=1&query=Kho%20Ku%20So%20Bamboo%20Bridge%2C%20Pai%2C%20Thailand');

-- The same places under other names, read from the live bank on 11/12/2026.
create temporary table asaf_alias (listed text, existing text);
insert into asaf_alias values
  ('Fern Resort', 'fern'),
  ('Buatong Waterfall-Chet Si Fountain National Park', 'Bua Tong Sticky Waterfall'),
  ('Buatong Waterfall-Chet Si Fountain National Park', 'מפלי בואה טונג - המפלים הדביקים'),
  ('Kho Ku So Bamboo Bridge', 'גשר הבמבוק בון קו קו סו'),
  ('Pai Canyon', 'קניון פאי'),
  ('Nam Lod Cave', 'מערת טהם לוד');

-- 1. Fold Asaf's line into the rows that already exist (same title or alias).
update public.place_options o
   set note = concat_ws(E'\n', nullif(o.note, ''), a.note)
  from asaf_list a
 where o.country_code = 'TH'
   and (public.label_key(o.title) = public.label_key(a.title)
        or exists (select 1 from asaf_alias x
                    where x.listed = a.title
                      and public.label_key(x.existing) = public.label_key(o.title)))
   and position('אסף לוטן' in coalesce(o.note, '')) = 0;

-- 2. Add the rest.
insert into public.place_options
  (trip_id, country, country_code, area, title, category, note, status,
   source, source_url, maps_url)
select t.id, 'תאילנד', 'TH', a.area, a.title, a.category, a.note, a.status,
       'link', 'https://maps.app.goo.gl/UERYes9afMjVzVGy9', a.maps_url
from public.trips t
cross join asaf_list a
where not exists (
  select 1 from public.place_options o
   where o.trip_id = t.id
     and o.country_code = 'TH'
     and (public.label_key(o.title) = public.label_key(a.title)
          or exists (select 1 from asaf_alias x
                      where x.listed = a.title
                        and public.label_key(x.existing) = public.label_key(o.title)))
);

drop table asaf_list, asaf_alias;
