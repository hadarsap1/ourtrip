# גיבוי ושחזור - OurTrip

המסמך הזה מסביר מה מגובה, איפה, איך מפעילים את הגיבוי ל-Google Drive פעם אחת, ואיך משחזרים ידנית אם משהו נמחק או נהרס. (DECISIONS #87)

## מה מגובה ואיפה

| מה | איפה | תדירות |
|---|---|---|
| הקוד של האתר | GitHub (`hadarsap1/ourtrip`) | כל שינוי |
| מבנה מסד הנתונים | `supabase/migrations/` ב-GitHub | כל שינוי |
| **טקסטים**: סיפורים, יומן, הודעות, תגובות, לייקים, צ'אטים של החברים, הלו"ז, הזמנות, תקציב, צ'קליסטים, ההתקדמות של הילדים במשחקים ועוד | Google Drive: `OurTrip - גיבוי/טקסטים/texts-YYYY-MM-DD.json` | כל לילה (02:30 UTC) |
| **פודקאסט**: קובץ האודיו של כל פרק | Google Drive: `OurTrip - גיבוי/פודקאסט/` | כל לילה, רק פרקים חדשים או ערוכים |
| כל הטבלאות כולל המסמכים הרגישים | Supabase, דלי `backups` (`backup-*.json`) | פעם בשבוע (ראשון 03:00 UTC) |

**לא מגובה בכוונה:** תמונות וסרטונים (הבחירה שלך), והמסמכים הרגישים מחוץ ל-Supabase (דרכונים, המפתחות של הכספת, קודים של מכשירי הילדים).

**שום דבר לא נמחק מ-Drive.** פרק שנמחק באפליקציה נשאר ב-Drive. פרק שנערך נשמר כקובץ חדש, והגרסה הקודמת נשארת.

**התראות:** אם הגיבוי ל-Drive נכשל, מגיעה התראה מיד. אם לא היה גיבוי מוצלח יומיים, מגיעה התראה כל בוקר עד שזה מסתדר.

---

## הפעלה חד-פעמית (כ-15 דקות)

### 1. Google Cloud - הרשאה ל-Drive
1. יוצרים **פרויקט נפרד** ב-[Google Cloud](https://console.cloud.google.com/projectcreate) בשם `OurTrip Backup`. לא משתמשים בפרויקט של ההתחברות: שם מוגדרת גם הרשאת Gmail, ופרסום שלו ל-In production עלול לדרוש אימות מ-Google ולפגוע בהתחברות.
2. **APIs & Services → Library** → מחפשים **Google Drive API** → **Enable**.
3. **OAuth consent screen** (או **Google Auth Platform → Audience**): מוודאים שהסטטוס הוא **In production**. אם הוא Testing, ההרשאה פגה אחרי 7 ימים והגיבוי ייפסק.
4. **Credentials → Create credentials → OAuth client ID**:
   - סוג: **Web application**, שם: `OurTrip backup`
   - **Authorized redirect URIs**: `https://developers.google.com/oauthplayground`
   - שומרים את ה-**Client ID** וה-**Client secret**.

### 2. קבלת Refresh token
1. נכנסים ל-[OAuth Playground](https://developers.google.com/oauthplayground).
2. גלגל השיניים (למעלה מימין) → מסמנים **Use your own OAuth credentials** → מדביקים את ה-Client ID וה-Secret.
3. בצד שמאל, בתיבה למטה, כותבים: `https://www.googleapis.com/auth/drive.file` → **Authorize APIs**.
4. מתחברים עם חשבון ה-Google שבו רוצים את הגיבוי ומאשרים. אם מופיעה אזהרה ש"האפליקציה לא אומתה", לוחצים Advanced ואז Continue. זו האפליקציה שלך.
5. **Exchange authorization code for tokens** → מעתיקים את ה-**Refresh token**.

ההרשאה `drive.file` מאפשרת לגיבוי לראות רק קבצים שהוא עצמו יצר, ולא שום דבר אחר ב-Drive שלך.

### 3. Supabase - שלושה סודות
הפונקציה, המיגרציה והתזמון כבר פרוסים (04/12/2026). נשאר רק להוסיף את הסודות:

Supabase Dashboard → **Edge Functions → Secrets** → מוסיפים שלושה:
- `GOOGLE_DRIVE_CLIENT_ID`
- `GOOGLE_DRIVE_CLIENT_SECRET`
- `GOOGLE_DRIVE_REFRESH_TOKEN`

עד שהסודות מוגדרים, תגיע כל בוקר התראה "הגיבוי ל-Google Drive לא הצליח". זה בכוונה, כדי שלא יישכח.

### 4. בדיקה
ב-SQL Editor מריצים פעם אחת ידנית:
```sql
select net.http_post(
  url := public.functions_base_url() || '/backup-drive',
  headers := public.cron_secret_header(),
  body := '{}'::jsonb
);
```
אחרי כדקה, ב-Drive תופיע התיקייה `OurTrip - גיבוי` ובתוכה קובץ טקסטים של היום וקבצי הפודקאסט. אם יש הרבה פרקים, הם יועתקו במשך כמה לילות (כל ריצה מעתיקה מה שמספיקה בכדקה).

תוצאת הריצה האחרונה:
```sql
select status_code, content::json from net._http_response order by created desc limit 3;
```

---

## שחזור ידני

כל השחזורים נעשים ב-Supabase Dashboard: **SQL Editor** לטקסטים, ו-**Storage** לקבצים.

### פרק פודקאסט נמחק
1. ב-Drive, בתיקייה `פודקאסט`, מוצאים את הקובץ (השם: תאריך, כותרת ו-8 תווים ראשונים של מזהה הפרק).
2. בקובץ הטקסטים האחרון שבו הפרק עוד קיים (`texts-...json`), מחפשים בתוך `"episodes"` את השורה עם המזהה הזה. השדה `file_path` אומר לאן להעלות את הקובץ.
3. Storage → דלי `audio` → מעלים את הקובץ בדיוק לנתיב של `file_path` (תיקייה = מזהה הטיול, שם הקובץ כמו בנתיב).
4. ב-SQL Editor מחזירים את השורה:
```sql
insert into episodes
select * from json_populate_recordset(null::episodes, '[ ...השורה מהקובץ... ]');
```

### טקסט נמחק (סיפור, הודעה, תגובה)
1. פותחים את קובץ הטקסטים מהיום שלפני המחיקה.
2. מעתיקים את השורה מהטבלה המתאימה (`posts` לסיפורים ויומן, `messages` לקיר, `comments` לתגובות).
3. מחזירים אותה:
```sql
insert into posts
select * from json_populate_recordset(null::posts, '[ ...השורות... ]')
on conflict (id) do nothing;
```
`on conflict do nothing` משאיר כמו שהן שורות שעדיין קיימות.

### הכל אבד (הפרויקט ב-Supabase נמחק)
1. פותחים פרויקט Supabase חדש ומריצים את כל הקבצים ב-`supabase/migrations/` לפי הסדר.
2. מייבאים את הטבלאות מקובץ הטקסטים האחרון **לפי הסדר שמופיע ב-`supabase/functions/_shared/backupTables.ts`** (טבלאות אב קודם: `trips`, `members`, ימים, ואז השאר), עם אותה פקודת `json_populate_recordset` לכל טבלה.
3. מעלים את קבצי הפודקאסט לדלי `audio` לפי ה-`file_path` של כל פרק.
4. מחברים מחדש את Vercel למפתחות של הפרויקט החדש ומפעילים מחדש את הסודות של הפונקציות.
5. **מה שלא יחזור מהגיבוי ב-Drive:** תמונות וסרטונים, המסמכים בכספת, ומכשירי הילדים וההתראות (צריך להתחבר מחדש). חשבונות המשתמשים מתחברים מחדש עם Google, וצריך לחבר אותם לשורות ב-`members`.

זו עבודה של כמה שעות, ועדיף לעשות אותה עם Claude Code: לפתוח סשן, לצרף את קובץ הגיבוי ולבקש "שחזר מהקובץ הזה".
