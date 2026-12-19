"""Builds the "מדע בדרך" files from new_episodes.py (decision 110):
  mada-baderech-all-chapters.txt  the single NotebookLM source (episodes 1-14 as before,
                                  with the grade and "last episode" lines fixed, then 15-31)
  mada-baderech-prompts.md        the series guidelines, the Gemini prompt and one Audio
                                  Overview prompt per episode (500 characters at most)
  ../../public/games/ella/science.js  episodes 15-31 and their quizzes, between the markers
Run: python3 docs/podcast/build.py  (needs the original 1-14 file in docs/podcast/source-1-14.txt)"""
import json, pathlib, re, sys
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from new_episodes import EPISODES, APP_UNITS_NEW

HERE = pathlib.Path(__file__).parent
TOTAL = 14 + len(EPISODES)
ORD = ['ראשונה', 'שנייה', 'שלישית', 'רביעית']

# ---------- the NotebookLM source ----------
src = (HERE / 'source-1-14.txt').read_text(encoding='utf-8')
FIXES = [
 ('מדע בדרך - סדרת פודקאסט בעברית, 14 פרקים, כיתה ג', f'מדע בדרך - סדרת פודקאסט בעברית, {TOTAL} פרקים'),
 ("ואחריהן 14 פרקים. כל פרק מתחיל בכותרת '=== פרק N ===' ומכיל מטרות, מושגים, ותסריט לדוגמה של כ-8 עד 10 דקות.",
  f"ואחריהן {TOTAL} פרקים. כל פרק מתחיל בכותרת '=== פרק N ==='. בפרקים 1 עד 14 יש מטרות, מושגים ותסריט לדוגמה של כ-8 עד 10 דקות. בפרקים 15 עד {TOTAL} יש דף תוכן: מטרות, מושגים, דוגמאות, ההסבר המדעי, ניסוי, סיכום וחידון, ומהם בונים את הדיאלוג."),
 (f'סדרת פודקאסט בעברית של 14 פרקים, שמלמדת את תוכנית הלימודים של משרד החינוך במדע וטכנולוגיה לכיתה ג.',
  f'סדרת פודקאסט בעברית של {TOTAL} פרקים, שמלמדת את תוכנית הלימודים של משרד החינוך במדע וטכנולוגיה לבית הספר היסודי.'),
 ('מיה היא ילדה בכיתה ג שמטיילת באסיה.', 'מיה היא ילדה סקרנית שמטיילת באסיה.'),
 ('הסדרה נועדה לילדה בת 8 בכיתה ג שמטיילת', 'הסדרה נועדה לילדה בת 8 שמטיילת'),
 ('נשארים בתוכן של מסמך המקור ושל תוכנית הלימודים לכיתה ג.', 'נשארים בתוכן של מסמך המקור ושל תוכנית הלימודים.'),
 ('מה לא עושים: לא מזכירים שמות של ילדים אמיתיים,',
  'מה לא עושים: לא מזכירים כיתות, שכבות גיל או שחומר מסוים מתקדם או קשה: כל הסדרה היא מסע אחד. לא מזכירים שמות של ילדים אמיתיים,'),
 ('מיה: ואני מיה! אני בכיתה ג, ואני מטיילת עם המשפחה שלי באסיה. בגלל הטיול אני לא בכיתה כרגע, אז יואב ואני נלמד יחד את כל המדעים של כיתה ג, פשוט תוך כדי טיול.',
  'מיה: ואני מיה! אני מטיילת עם המשפחה שלי באסיה. בגלל הטיול אני לא בכיתה כרגע, אז יואב ואני נלמד יחד מדע, פשוט תוך כדי טיול.'),
 ('ומתחילים את היחידה האחרונה: כדור הארץ בחלל.', 'ומתחילים יחידה חדשה: כדור הארץ בחלל.'),
 ('ועכשיו עוברים לחלל, ליחידה האחרונה של הסדרה.', 'ועכשיו עוברים לחלל.'),
 ('בפרק הבא, הפרק האחרון בסדרה, נדבר על הירח', 'בפרק הבא נדבר על הירח'),
 ('שלום וברוכים הבאים לפרק האחרון בסדרה "מדע בדרך"! אני יואב.', 'שלום וברוכים הבאים ל"מדע בדרך"! אני יואב.'),
 ('וקצת עצוב לי שזה הפרק האחרון. אבל יש לי שאלה טובה לסיום:', 'ויש לי שאלה טובה:'),
 ('מיה: אני מסכמת את הפרק האחרון?', 'מיה: אני מסכמת?'),
 ('יואב: מושלם. חידון אחרון!', 'יואב: מושלם. חידון!'),
 ("""מיה: יש! סיימתי את כל הסדרה!
יואב: את אלופה. עברנו יחד על חומרים ותכונות, על בעירה ודלקים, על מעגלים חשמליים ובטיחות, על צמחים מהשורש ועד הזרע, ועל כדור הארץ בחלל. וכל זה תוך כדי טיול.
מיה: תודה, יואב. היה כיף ללמוד בדרך.
יואב: תודה לך, מיה. ולכל מי שהקשיב: תמשיכו לשאול שאלות ולהסתכל סביב. מדע נמצא בכל מקום, גם בשוק, גם בג'ונגל וגם בכוס תה. להתראות!""",
  f"""מיה: יש!
יואב: את אלופה. ניסוי קטן לערב: תסתכלי על הירח ותציירי אותו ביומן הירח.
מיה: ובפרק הבא?
יואב: בפרק הבא נחזור לכדור הארץ, ונראה איך בני אדם משפיעים על הטבע, ואיך כל אחד יכול לשמור עליו. להתראות!"""),
]
for old, new in FIXES:
    if src.count(old) != 1:
        sys.exit(f'source fix not found once: {old[:60]}')
    src = src.replace(old, new)
if re.search(r'כיתה [גד]\b|האחרון בסדרה', src):
    sys.exit('a grade or "last episode" mention is left in 1-14')

def chapter(e):
    lines = [f"=== פרק {e['n']} ===", '', f"מדע בדרך - פרק {e['n']}: {e['title']}", '',
             f"מטרות: {e['goals']}", f"מושגים מרכזיים: {e['concepts']}",
             f"דוגמאות מהטיול: {e['trip']}", f"דוגמאות מהבית בישראל: {e['home']}", '',
             'דף תוכן (מזה בונים את הדיאלוג בין מיה ליואב):', '', 'ההסבר המדעי:']
    lines += [f'{i}. {p}' for i, p in enumerate(e['body'], 1)]
    lines += ['', f"ניסוי קטן לדרך: {e['experiment']}", '', f"סיכום (מיה מסכמת): {e['summary']}", '',
              'חידון בסוף הפרק (יואב שואל, אומר "קחו רגע לחשוב", עוצר, ורק אחר כך עונה):']
    for i, q in enumerate(e['quiz'][:4]):
        lines.append(f"שאלה {ORD[i]}: {q[0]} תשובה: {q[1]}. {q[-1]}")
    lines += ['', 'מושגים לחזרה בפתיחה: חזרה קצרה על מושג אחד מהפרק הקודם.']
    if e['next']:
        lines.append(f"סגירה: {e['next']}")
    else:
        lines.append(f"סגירה: מיה ויואב מסכמים בשמחה את כל המסע: חומרים, אנרגיה, צמחים, כדור הארץ והחלל, בעלי חיים, הגוף שלנו, מים ואוויר, וממציאים. יואב: תמשיכו לשאול שאלות ולהסתכל סביב. מדע נמצא בכל מקום, גם בשוק, גם בג'ונגל וגם בכוס תה.")
    return '\n'.join(lines)

src = src.rstrip('\n') + '\n\n\n\n' + '\n\n\n\n'.join(chapter(e) for e in EPISODES) + '\n'
for bad in ['—', '–']:
    if bad in src:
        sys.exit('long dash in the source')
(HERE / 'mada-baderech-all-chapters.txt').write_text(src, encoding='utf-8')

# ---------- the prompts ----------
old = (HERE / 'prompts-1-14.md').read_text(encoding='utf-8')
guide = re.search(r'## הנחיות הסדרה \(פרומפט ראשי\)\n\n```\n(.*?)```', old, re.S).group(1)
for o, n in FIXES[2:7]:
    guide = guide.replace(o, n)
first14 = re.findall(r'### (פרק (\d+): .*?) \(\d+ תווים\)\n\n```\n(.*?)\n```', old, re.S)
prompts = []
for head, n, body in first14:
    body = body.replace('מתוך 14', f'מתוך {TOTAL}')
    prompts.append((head, body))

def short(e):
    p = (f"פרק {e['n']} מתוך {TOTAL}: {e['title']}. פעלו לפי מקור 'הנחיות הסדרה' והתמקדו רק במקור של פרק {e['n']}. "
         f"מטרות: {e.get('pgoal', e['goals'])} מושגים שחייבים להופיע: {e.get('pconcepts', e['concepts'])} "
         f"דוגמה מהטיול: {e.get('ptrip', e['trip'])} עברית פשוטה לגיל 8, מיה ויואב, חידון בסוף.")
    return p
for e in EPISODES:
    prompts.append((f"פרק {e['n']}: {e['title']}", short(e)))
too_long = [(h, len(p)) for h, p in prompts if len(p) > 500]

md = ['# מדע בדרך - פרומפטים ל-NotebookLM ול-Gemini', '',
      f'סדרה אחת רציפה של {TOTAL} פרקים. אף פרק לא מזכיר כיתה.', '',
      '## איך עובדים ב-NotebookLM', '',
      '1. ב-notebook של "מדע בדרך", מוחקים את המקור הישן ומעלים את `mada-baderech-all-chapters.txt` החדש (מקור אחד, כל הפרקים). אם רוצים, מוסיפים כמקור שני את "הנחיות הסדרה" שלמטה כקובץ טקסט.',
      '2. ב-Studio לוחצים על העיפרון של Audio Overview (התאמה אישית), בוחרים שפה עברית, ומדביקים בתיבה את הפרומפט של הפרק.',
      '3. מייצרים, מחכים שיסתיים, ומורידים (⋮ ואז הורדה). את הקובץ שומרים בשם `epNN` לפי מספר הפרק, למשל `ep02.m4a`.',
      '4. חוזרים על שלבים 2 ו-3 לכל פרק. ב-NotebookLM אפשר לייצר כמה Audio Overviews באותו notebook.',
      '5. כדאי להאזין לכמה דקות מכל פרק לפני שמעלים אותו: לבדוק שהמושגים של הפרק נאמרו, ושלא הוזכרה כיתה.',
      '6. את הקבצים מעלים לשיחה עם Claude, והוא מכניס אותם למשחק של אלה.', '',
      '## הנחיות הסדרה (פרומפט ראשי)', '', '```', guide.rstrip('\n'), '```', '',
      '## פרומפט ל-Gemini', '', '```',
      'אתה כותב תסריטים לפודקאסט ילדים בעברית. פעל לפי ההנחיות שבמסמך "00 הנחיות הסדרה" שצירפתי. כתוב את פרק [מספר] על סמך מסמך המקור של הפרק שצירפתי, כדיאלוג בין מיה ליואב, באורך 1,000 עד 1,300 מילים (8 עד 10 דקות הקראה). כתוב כל שורה בפורמט "מיה: ..." או "יואב: ...", ובמקום עצירה לחשיבה בחידון כתוב [שקט 4]. אל תזכיר כיתה או שכבת גיל. בסוף, בדוק שכל עובדה בתסריט מופיעה במקור, וציין כל מקום שבו לא היית בטוח.',
      '```', '', '## פרומפט לכל פרק (לתיבת ההתאמה של Audio Overview)', '']
for h, p in prompts:
    md += [f'### {h} ({len(p)} תווים)', '', '```', p, '```', '']
(HERE / 'mada-baderech-prompts.md').write_text('\n'.join(md), encoding='utf-8')

# ---------- the game ----------
js_path = HERE.parent.parent / 'public/games/ella/science.js'
js = js_path.read_text(encoding='utf-8')
q = lambda s: json.dumps(s, ensure_ascii=False)
def entry(e):
    qs = ',\n'.join('  [' + ','.join(q(x) for x in item) + ']' for item in e['quiz'])
    return (f" {{u:{e['unit']},ic:{q(e['ic'])},a:{q(e['a'])},n:{q(e['an'])},t:{q(e['title'])},d:{q(e['sub'])},f:'',q:[\n{qs}]}}")
block = '/* >>> episodes 15-31: built by docs/podcast/build.py, edit new_episodes.py there */\n' + \
        ',\n'.join(entry(e) for e in EPISODES) + '\n /* <<< */'
start, end = js.find('/* >>> episodes'), js.find('/* <<< */')
if start >= 0:
    js = js[:start] + block.lstrip() + js[end + len('/* <<< */'):]
else:
    anchor = "  ['מה הסדר של מופעי הירח?'"
    i = js.index(anchor)
    close = js.index(']]}', i) + 3
    js = js[:close] + ',\n ' + block + js[close:]
units = "const SC_UNITS=['🧪 חומרים','⚡ אנרגיה בפעולה','🌱 מפגשים עם צמחים','🌍 כדור הארץ והחלל'"
i = js.index(units)
j = js.index('];', i)
js = js[:i] + units + ''.join(',' + q(u).replace('"', "'") for u in APP_UNITS_NEW) + js[j:]
js_path.write_text(js, encoding='utf-8')

print('total', TOTAL, 'source chars', len(src))
print('prompts over 500:', too_long or 'none')
