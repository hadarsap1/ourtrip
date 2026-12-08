'use strict';
/* ---------- spelling (Hebrew, grade 3-4) ----------
   the letters that sound alike and get mixed up: א/ע, ט/ת, כ/ח, ק/כ, ס/שׂ, ב/ו, and ה or א at the
   end of a word. every station is open from the start (Hadar 08/12/2026). a word station mixes two
   kinds of questions: pick the right spelling out of 2-3, and fill in the missing letter. a round is
   10 words: the ones she got wrong before first, then the ones she did not see last round. after
   each answer the rule (usually the root) stays on screen until she taps on.
   the mixed station takes words from every word station, the ones she missed first. the last
   station is copying from memory: a sentence shows until she taps "זכרתי", then she types it and
   the game marks the words that are not written right.
   item: w the word, the letter being practised in [brackets]; x the rule; c a sentence for words
   whose wrong spelling is a word too (קרא / קרה), shown above the question.
   progress: S.sp {passed, stats, sk, last, bad: word -> misses not yet made up for}.
   this file only declares: it runs after the main script has set up S, view, on etc. */
const SJ={title:'כתיב',icon:'✏️',st:[
 {p:'מונגוליה',a:'🐫',n:'גמל דבשתי',d:'א או ע',k:'אע'},
 {p:'פולין',a:'🐅',n:'טיגריס',d:'ט או ת',k:'טת'},
 {p:'ספרד',a:'🐄',n:'פרה',d:'כ או ח',k:'כח'},
 {p:'הולנד',a:'🐦',n:'דרור',d:'ק או כ',k:'קכ'},
 {p:'סקוטלנד',a:'🐖',n:'חזרזיר',d:'ס או שׂ',k:'סש'},
 {p:'פינלנד',a:'🐋',n:'לוויתן כחול',d:'ב או ו',k:'בו'},
 {p:'צ׳ילה',a:'🐤',n:'גוזל',d:'ה או א בסוף',k:'הא'},
 {p:'קובה',a:'🪱',n:'תולעת',d:'אתגר מעורב',k:'mix'},
 {p:'בית הדפוס',a:'🐀',n:'חולדה',d:'משפט מהזיכרון',k:'sen'}]};
const SPK={'אע':'א או ע','טת':'ט או ת','כח':'כ או ח','קכ':'ק או כ','סש':'ס או שׂ','בו':'ב או ו','הא':'ה או א בסוף',sen:'משפט מהזיכרון'};
const SRULE={
 'אע':'א ו-ע נשמעות אותו דבר<br><small>מה השורש? מילה מאותה משפחה תגלה איזו אות כותבים</small>',
 'טת':'ט ו-ת נשמעות אותו דבר<br><small>חפשי מילה מאותה משפחה. בתחילת מילה, ת היא הרבה פעמים אות תוספת</small>',
 'כח':'כ (בלי דגש) ו-ח נשמעות אותו דבר<br><small>חשבי על השורש: לכתוב, לשכוח, לשמוח</small>',
 'קכ':'ק ו-כּ נשמעות אותו דבר<br><small>מילה מאותה משפחה עוזרת: קפיצה, כביסה, קנייה</small>',
 'סש':'ס ו-שׂ נשמעות אותו דבר<br><small>השורש יגלה: לספר, לעשות, לשחק</small>',
 'בו':'ב (בלי דגש) ו-ו נשמעות אותו דבר<br><small>חשבי על השורש: כתב, לבש, שבר</small>',
 'הא':'בסוף מילה ה ו-א נשמעות אותו דבר<br><small>רוב המילים נגמרות ב-ה. ב-א נגמרות מילים שהשורש שלהן נגמר ב-א: קרא, מצא, רופא</small>',
 mix:'מילים מכל התחנות<br><small>קודם המילים שהיו קשות לך</small>',
 sen:'קראי את המשפט טוב, ולחצי "זכרתי"<br><small>המשפט ייעלם, ואז כתבי אותו בעצמך</small>'};
const SW=[
/* א or ע */
[{w:'[ע]בודה',x:'מהשורש ע.ב.ד, כמו עובד ועבדנו'},
 {w:'[א]רוחה',x:'מהשורש א.ר.ח, כמו אורח ואירוח'},
 {w:'ש[ע]ון',x:'מהמילה שעה, כמו שעות'},
 {w:'[ע]ננים',x:'ענן, עננה, עננים'},
 {w:'ל[ע]זור',x:'מהשורש ע.ז.ר, כמו עזרה ועוזר'},
 {w:'[א]כלנו',x:'מהשורש א.כ.ל, כמו אוכל ומאכל'},
 {w:'שמ[ע]תי',x:'מהשורש ש.מ.ע, כמו שמיעה ומשמעת'},
 {w:'נס[ע]נו',x:'מהשורש נ.ס.ע, כמו נסיעה ומסע'},
 {w:'ר[א]יתי',x:'מהשורש ר.א.ה, כמו מראה ומראָה'},
 {w:'ש[א]לה',x:'מהשורש ש.א.ל, כמו שואלים ושאלון'},
 {w:'[ע]ולם',c:'מסע מסביב ל___',x:'עולם, עולמות, עולמי'},
 {w:'צב[ע]ים',x:'צבע, צבעוני, צובעים'},
 {w:'מ[א]ה',x:'מאה, מאות, מאתיים'},
 {w:'פ[ע]מים',x:'פעם, פעמים, פעמון'},
 {w:'מ[א]וחר',x:'מהשורש א.ח.ר, כמו אחרי ואיחור'},
 {w:'[ע]כשיו',x:'עכשיו, עכשווי'}],
/* ט or ת */
[{w:'[ת]למיד',x:'בתחילת מילה, ת היא הרבה פעמים אות תוספת: תלמיד מהשורש ל.מ.ד, כמו לומד'},
 {w:'[ט]יול',x:'מהשורש ט.י.ל, כמו מטייל וטיילנו'},
 {w:'ח[ת]ול',x:'חתול, חתולה, חתלתול'},
 {w:'ש[ת]ייה',x:'מהשורש ש.ת.ה, כמו לשתות ושתינו'},
 {w:'[ט]לפון',x:'מילה לועזית, כמו טלוויזיה: כותבים ט'},
 {w:'מ[ט]בח',x:'מהשורש ט.ב.ח, כמו טבח (מי שמבשל)'},
 {w:'[ת]פוח',x:'תפוח, תפוחים, תפוז'},
 {w:'מ[ט]רייה',x:'מהמילה מטר, עוד שם לגשם'},
 {w:'מ[ת]נה',x:'מהשורש נ.ת.ן, כמו לתת ונתנו'},
 {w:'שו[ט]ר',x:'מהשורש ש.ט.ר, כמו משטרה'},
 {w:'כי[ת]ה',x:'כיתה, כיתות'},
 {w:'[ט]בע',x:'טבע, טבעי'},
 {w:'מ[ט]וס',x:'מהשורש ט.ו.ס, כמו לטוס וטייס'},
 {w:'כ[ת]בתי',x:'מהשורש כ.ת.ב, כמו מכתב וכתיבה'},
 {w:'[ט]ובה',x:'מהשורש ט.ו.ב, כמו טוב וטובים'},
 {w:'ח[ט]יף',x:'מהשורש ח.ט.ף, כמו לחטוף'}],
/* כ or ח */
[{w:'מ[ח]שב',x:'מהשורש ח.ש.ב, כמו לחשוב וחשבון'},
 {w:'ש[כ]ן',x:'מהשורש ש.כ.ן, כמו שכונה ושכנים'},
 {w:'ס[כ]ין',x:'סכין, סכינים'},
 {w:'ת[ח]פושת',x:'מהשורש ח.פ.ש, כמו לחפש וחיפוש'},
 {w:'מ[כ]ונית',x:'מכונית, מכונה'},
 {w:'צו[ח]ק',x:'מהשורש צ.ח.ק, כמו צחוק ומצחיק'},
 {w:'שמ[ח]ה',x:'מהשורש ש.מ.ח, כמו שמח ושמחנו'},
 {w:'ל[כ]ת',x:'מהשורש ה.ל.ך, כמו הולך והלכתי'},
 {w:'ש[ח]ייה',x:'מהשורש ש.ח.ה, כמו לשחות ושחיין'},
 {w:'ת[ח]נה',x:'מהשורש ח.נ.ה, כמו חניה ומחנה'},
 {w:'מ[ח]ברת',x:'מהשורש ח.ב.ר, כמו חיבור וחוברת'},
 {w:'בר[כ]ה',x:'מהשורש ב.ר.ך, כמו מברך וברכות'},
 {w:'ש[כ]חתי',x:'מהשורש ש.כ.ח, כמו לשכוח: קודם כ ואחריה ח'},
 {w:'פר[ח]ים',x:'פרח, פרחים, פריחה'},
 {w:'א[ח]ות',x:'אח, אחות, אחים'},
 {w:'מ[כ]תב',x:'מהשורש כ.ת.ב, כמו כתיבה וכותבים'}],
/* ק or כּ */
[{w:'[כ]לב',x:'כלב, כלבה, כלבלב'},
 {w:'[ק]ופסה',x:'קופסה, קופסאות'},
 {w:'[כ]דור',x:'כדור, כדורגל, כדורסל'},
 {w:'[ק]יר',x:'קיר, קירות'},
 {w:'[כ]תום',x:'כתום, כמו הצבע של התפוז'},
 {w:'ש[ק]ית',x:'שקית, שקיות'},
 {w:'[כ]יסא',x:'כיסא, כיסאות'},
 {w:'[ק]פה',x:'קפה, בית קפה'},
 {w:'ש[ק]ט',x:'שקט, שקטה, בשקט'},
 {w:'[כ]ובע',x:'כובע, כובעים'},
 {w:'מ[ק]לחת',x:'מהשורש ק.ל.ח, כמו התקלחתי'},
 {w:'[ק]ניות',x:'מהשורש ק.נ.ה, כמו קנינו וקונים'},
 {w:'[כ]וכב',x:'כוכב, כוכבים'},
 {w:'[ק]ופץ',x:'מהשורש ק.פ.ץ, כמו קפיצה'},
 {w:'[כ]ביסה',x:'מהשורש כ.ב.ס, כמו מכבסה'},
 {w:'ד[ק]ות',x:'דקה, דקות'},
 {w:'ל[ק]חתי',x:'מהשורש ל.ק.ח, כמו לוקחים'}],
/* ס or שׂ */
[{w:'[ש]מלה',x:'שמלה, שמלות'},
 {w:'[ס]פר',x:'ספר, ספרייה, סופר'},
 {w:'ע[ש]ר',x:'עשר, עשרה, עשרים'},
 {w:'מ[ש]חק',x:'מהשורש ש.ח.ק, כמו משחקים ושחקן'},
 {w:'[ס]וס',x:'סוס, סוסה, סייח'},
 {w:'ע[ש]ינו',x:'מהשורש ע.ש.ה, כמו מעשה ועושים'},
 {w:'[ש]דה',x:'שדה, שדות'},
 {w:'[ס]וכרייה',x:'מהמילה סוכר, כמו סוכריות'},
 {w:'[ס]ביבון',x:'מהשורש ס.ב.ב, כמו מסתובב וסביב'},
 {w:'ב[ש]ר',x:'בשר, בשרי'},
 {w:'[ש]מאל',x:'שמאל, שמאלה, שמאלי'},
 {w:'כ[ס]ף',x:'כסף, כספים, כספומט'},
 {w:'[ש]מיכה',x:'שמיכה, שמיכות'},
 {w:'ת[ס]פורת',x:'מהשורש ס.פ.ר, כמו מספריים ומספרה'},
 {w:'מ[ס]עדה',x:'מהשורש ס.ע.ד, כמו לסעוד וסעודה'},
 {w:'ע[ש]ב',x:'עשב, עשבים'}],
/* ב or ו */
[{w:'כת[ב]',x:'מהשורש כ.ת.ב, כמו מכתב וכתיבה'},
 {w:'ל[ב]ן',x:'לבן, לבנה, לבנים'},
 {w:'[ו]ילון',x:'וילון, וילונות'},
 {w:'ז[ב]וב',x:'זבוב, זבובים'},
 {w:'ש[ב]וע',x:'שבוע, שבועות, שבועיים'},
 {w:'[ו]רוד',x:'ורוד, ורודה, ורודים'},
 {w:'ש[ב]יל',x:'שביל, שבילים'},
 {w:'ער[ב]',x:'ערב, ערבים, ארוחת ערב'},
 {w:'ש[ב]ור',x:'מהשורש ש.ב.ר, כמו שבר ונשבר'},
 {w:'א[ב]ן',x:'אבן, אבנים'},
 {w:'ל[ב]שה',x:'מהשורש ל.ב.ש, כמו לבוש ולובשים'},
 {w:'ג[ב]וה',x:'גבוה, גובה, גבוהים'},
 {w:'ד[ב]ורה',x:'דבורה, דבורים, ודבש'},
 {w:'[ו]ניל',x:'וניל, גלידת וניל'},
 {w:'[ו]טרינר',x:'וטרינר, הרופא של החיות'},
 {w:'ט[ב]עת',x:'טבעת, טבעות'}],
/* ה or א at the end */
[{w:'קר[א]',c:'אבא ___ לי סיפור',x:'מהשורש ק.ר.א, כמו קריאה ומקרא'},
 {w:'מצ[א]',c:'הכלב ___ עצם בגינה',x:'מהשורש מ.צ.א, כמו מציאה'},
 {w:'בנ[ה]',x:'מהשורש ב.נ.ה, כמו בניין'},
 {w:'רופ[א]',x:'מהשורש ר.פ.א, כמו רפואה'},
 {w:'קש[ה]',x:'רוב המילים נגמרות ב-ה: קשה, קשים'},
 {w:'נור[א]',c:'היה לי חם ___',x:'נורא, נוראי: מילה שנגמרת ב-א'},
 {w:'הב[א]',c:'נתראה בשבוע ___',x:'מהשורש ב.ו.א, כמו בואו ונבוא'},
 {w:'שת[ה]',x:'מהשורש ש.ת.ה, כמו שתייה'},
 {w:'דש[א]',x:'דשא, דשאים'},
 {w:'צב[א]',x:'צבא, צבאות'},
 {w:'קנ[ה]',x:'מהשורש ק.נ.ה, כמו קנייה'},
 {w:'סב[א]',x:'סבא ואבא נגמרות ב-א'},
 {w:'יפ[ה]',x:'יפה, יופי'},
 {w:'פל[א]',x:'פלא, נפלא'},
 {w:'עש[ה]',x:'מהשורש ע.ש.ה, כמו מעשה'},
 {w:'יצ[א]',x:'מהשורש י.צ.א, כמו יציאה'}]];
/* copying from memory: each sentence has some of the words from the stations */
const SS=['אחרי ארוחת הערב ראינו כוכב נופל.','החתול השחור קפץ על הקיר.','בטיול שתינו מים מהבקבוק.',
 'המורה ביקשה שקט בכיתה.','סבא קנה לי שעון חדש.','שמענו רעש חזק של מטוס.','הכלב שלנו אוהב לשחק בדשא.',
 'לקחתי מעיל כי היה קר.','אחותי לבשה שמלה ורודה.','השוטר עזר לנו למצוא את הדרך.','בשבוע הבא נטוס לארץ חדשה.',
 'כתבתי מכתב לחבר שלי.','הפרחים בגינה צבעוניים ויפים.','אכלנו לחם טעים עם גבינה.','הרופא אמר שאני בריאה.',
 'בערב הלכנו לראות את השקיעה.','אמא שכחה את הסכין במטבח.','קראתי ספר על עולם החיות.'];
const S_ROUND=10,S_SEN=5,SEN=SJ.st.length-1,MIX=SEN-1;
/* wrong spellings that are words too: never offered as the second wrong option */
const S_REAL=new Set(['ארוכה','טחנה','אשר','אשה','כנה','כבר','כפה','שפר']);
const S_FIN={'כ':'ך','מ':'ם','נ':'ן','פ':'ף','צ':'ץ'},S_UNFIN={'ך':'כ','ם':'מ','ן':'נ','ף':'פ','ץ':'צ'};
/* a word item read once: the letters, where the practised one is, the word as written */
function sParse(it){const i=it.w.indexOf('[');const plain=it.w.replace(/[\[\]]/g,'');return{plain,at:i,ch:plain[i],x:it.x}}
/* a letter put at a place in the word, in its final form at the end */
/* a letter at its place: final form at the end */
const sLetter=(ch,at,len)=>at===len-1?(S_FIN[ch]||ch):(S_UNFIN[ch]||ch);
/* ...and as written in a word: ו for a v sound inside a word is doubled, unless a ו is next to it */
function sPut(word,at,ch){
 let c=sLetter(ch,at,word.length);
 if(c==='ו'&&at>0&&at<word.length-1&&word[at-1]!=='ו'&&word[at+1]!=='ו')c='וו';
 return word.slice(0,at)+c+word.slice(at+1)}
/* the other letter of the pair */
const sOther=(pair,ch)=>{const c=S_UNFIN[ch]||ch;return pair[0]===c?pair[1]:pair[0]};
/* a second wrong spelling: a sound-alike letter swapped somewhere else in the word */
function sSecond(word,at){
 for(const i of shuffle([...word].map((c,i)=>i))){
  if(i===at)continue;const c=S_UNFIN[word[i]]||word[i];
  const to={'ע':'א','ט':'ת','ת':'ט','ח':'כ','ק':'כ'}[c]||(c==='כ'?(i===0?'ק':'ח'):null);
  if(to){const w=sPut(word,i,to);if(!S_REAL.has(w))return w}}
 return null}
const sFresh=()=>({passed:{},stats:{},sk:{},last:{},bad:{}});
function sRec(si,skill,ok,won,word){
 const d=new Date().toLocaleDateString('sv'),day=S.days[d]=S.days[d]||[0,0];
 const sk=S.sp.sk[skill]=S.sp.sk[skill]||[0,0],st=S.sp.stats[si]=S.sp.stats[si]||[0,0];
 day[0]++;sk[0]++;st[0]++;
 if(word){if(ok){if(S.sp.bad[word]>0)S.sp.bad[word]--}else S.sp.bad[word]=(S.sp.bad[word]||0)+1}
 if(ok){day[1]++;sk[1]++;st[1]++;const x=reward();if(x)won.push(x)}
 save()}

function sHome(){
 document.onkeydown=null;
 const nextI=SJ.st.findIndex((s,i)=>!S.sp.passed[i]);
 view(`<div class="top"><button id="map">⬅ למסעות</button><h1>${SJ.icon} ${SJ.title}</h1><span></span></div>
 <div class="card rule">אותיות שנשמעות אותו דבר: איך יודעים מה כותבים?<br><small>הסוד הוא השורש: מילה מאותה משפחה מגלה את האות</small></div>
 <div class="map">${SJ.st.map((s,i)=>`<button class="st ${i===nextI?'next':''}" data-i="${i}"><span class="ic">${s.a}</span><b>${s.p}</b><small>${s.d}</small><small>${'⭐'.repeat(S.sp.passed[i]||0)}</small></button>`).join('')}</div>`);
 on('#map',home);on('.st',e=>{const i=+e.dataset.i;i===SEN?sSentences():sLesson(i)})}

/* the round's words: missed ones first, then the ones not seen last round */
function sPick(si){
 const pool=si===MIX?SW.flatMap((l,k)=>l.map((it,i)=>({it,k,id:k+'.'+i}))):SW[si].map((it,i)=>({it,k:si,id:String(i)}));
 const last=new Set(S.sp.last[si]||[]),bad=w=>S.sp.bad[sParse(w.it).plain]||0;
 const ids=shuffle(pool).sort((a,b)=>(bad(b)>0)-(bad(a)>0)||last.has(a.id)-last.has(b.id)).slice(0,S_ROUND);
 S.sp.last[si]=ids.map(x=>x.id);save();
 return shuffle(ids)}

function sLesson(si){
 const s=SJ.st[si],qs=sPick(si),total=qs.length,won=[];
 let n=-1,firstOk=0;
 view(`<div class="top"><button id="back">⬅ חזרה</button><h2>${s.a} ${s.p}</h2><div id="info"></div></div>
 <div class="card rule">${SRULE[s.k]}</div>
 <div class="card" id="qa"><div class="msg" id="msg"></div><div id="body"></div></div>`);
 on('#back',sHome);
 const root=$('#body'),say=m=>$('#msg').textContent=m;
 function next(){
  if(!root.isConnected)return;
  n++;say('');
  if(n>=total)return sFinish(si,firstOk,total,won);
  $('#info').textContent=`${n+1}/${total}`;
  const q=qs[n],w=sParse(q.it),pair=SJ.st[q.k].k,skill=pair;
  const wrong1=sPut(w.plain,w.at,sOther(pair,w.ch)),wrong2=sSecond(w.plain,w.at);
  const pickMode=Math.random()<.5,ctx=q.it.c?`<p class="sen">${q.it.c}</p>`:'';
  let clean=true,locked=false;
  const done=btn=>{
   locked=true;btn.classList.add('yes');beep(true);
   if(clean){sRec(si,skill,true,won,w.plain);firstOk++}
   say(clean?['🎉 נכון!','⭐ יפה מאוד!','✏️ כתיב מצוין!'][rnd(3)]:'✅ נכון, בפעם הזאת');
   $('#why').innerHTML=`<p class="spw">${w.plain}</p><p class="tip">💡 ${w.x}</p><div class="row"><button class="main" id="nx">הלאה ⬅</button></div>`;
   on('#nx',next)};
  const miss=btn=>{if(clean){clean=false;sRec(si,skill,false,won,w.plain)}btn.classList.add('no');beep(false);say('🤔 נסי שוב')};
  if(pickMode){
   const opts=shuffle([w.plain,wrong1,...(wrong2&&wrong2!==wrong1?[wrong2]:[])]);
   root.innerHTML=`${ctx}<p class="qq">איך כותבים נכון?</p><div class="opts3 sp">${opts.map(o=>`<button data-w="${o}">${o}</button>`).join('')}</div><div id="why"></div>`;
   on('.sp button',e=>{if(locked||e.classList.contains('no'))return;e.dataset.w===w.plain?done(e):miss(e)});
  }else{
   const shown=w.plain.slice(0,w.at)+'<span class="gap">?</span>'+w.plain.slice(w.at+1);
   const letters=shuffle([...pair]).map(c=>sLetter(c,w.at,w.plain.length));
   root.innerHTML=`${ctx}<p class="qq">איזו אות חסרה?</p><p class="spw">${shown}</p><div class="opts sp">${letters.map(c=>`<button data-c="${c}">${c}</button>`).join('')}</div><div id="why"></div>`;
   on('.sp button',e=>{if(locked||e.classList.contains('no'))return;e.dataset.c===w.ch?done(e):miss(e)})}}
 next()}

/* the words of a sentence, without niqqud and punctuation */
const sWords=t=>t.replace(/[֑-ׇ]/g,'').replace(/[.,!?;:"״׳'()\-–־]/g,' ').split(/\s+/).filter(Boolean);
/* which words of the right sentence she wrote, in order (longest common run of words) */
function sDiff(want,got){
 const m=want.length,k=got.length,L=[...Array(m+1)].map(()=>Array(k+1).fill(0));
 for(let i=m-1;i>=0;i--)for(let j=k-1;j>=0;j--)L[i][j]=want[i]===got[j]?L[i+1][j+1]+1:Math.max(L[i+1][j],L[i][j+1]);
 const okW=new Set(),okG=new Set();let i=0,j=0;
 while(i<m&&j<k){if(want[i]===got[j]){okW.add(i);okG.add(j);i++;j++}else if(L[i+1][j]>=L[i][j+1])i++;else j++}
 return{okW,okG}}

function sSentences(){
 const si=SEN,s=SJ.st[si],last=new Set(S.sp.last[si]||[]);
 const ids=shuffle(SS.map((t,i)=>i)).sort((a,b)=>last.has(a)-last.has(b)).slice(0,S_SEN);
 S.sp.last[si]=ids;save();
 const total=ids.length,won=[];
 let n=-1,firstOk=0;
 view(`<div class="top"><button id="back">⬅ חזרה</button><h2>${s.a} ${s.p}</h2><div id="info"></div></div>
 <div class="card rule">${SRULE.sen}</div>
 <div class="card" id="qa"><div class="msg" id="msg"></div><div id="body"></div></div>`);
 on('#back',sHome);
 const root=$('#body'),say=m=>$('#msg').textContent=m;
 function next(){
  if(!root.isConnected)return;
  n++;say('');
  if(n>=total)return sFinish(si,firstOk,total,won);
  $('#info').textContent=`${n+1}/${total}`;
  const text=SS[ids[n]],want=sWords(text);
  let tries=0,locked=false,counted=false;
  const count=ok=>{if(!counted){counted=true;sRec(si,'sen',ok,won,null)}};
  function show(){
   say('');
   root.innerHTML=`<p class="sen">${text}</p><div class="row"><button class="main" id="mem">זכרתי ✓</button></div>`;
   on('#mem',write)}
  function write(){
   /* spellcheck and suggestions off, or the keyboard fixes the words for her */
   root.innerHTML=`<p class="qq">כתבי את המשפט:</p><textarea id="ans" rows="3" dir="rtl" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false"></textarea><div class="row"><button id="peek">להציץ שוב</button><button class="main" id="chk">בדיקה</button></div><div id="why"></div>`;
   const box=$('#ans');box.focus();
   on('#peek',()=>{if(!locked){tries++;show()}});
   on('#chk',()=>{
    if(locked)return;
    /* her own typing, shown back with innerHTML: escaped (esc, the main script). Only the right
       sentence's words are kept in S.sp.bad, never what she typed */
    const got=sWords(box.value);if(!got.length)return;
    const {okW,okG}=sDiff(want,got),right=okW.size===want.length&&okG.size===got.length;
    const missed=want.filter((w,i)=>!okW.has(i));
    if(right){
     locked=true;beep(true);
     const clean=tries===0;
     if(clean)firstOk++;
     count(clean);
     want.forEach(w=>{if(S.sp.bad[w]>0)S.sp.bad[w]--});save();
     say(clean?['🎉 בלי אף טעות!','⭐ מושלם!','✏️ כתיבה מצוינת!'][rnd(3)]:'✅ נכון, בפעם הזאת');
     $('#why').innerHTML=`<div class="row"><button class="main" id="nx">הלאה ⬅</button></div>`;on('#nx',next);return}
    count(false);
    tries++;beep(false);
    /* the words she missed count like a missed word in the stations */
    missed.forEach(w=>{S.sp.bad[w]=(S.sp.bad[w]||0)+1});save();
    say('🤔 כמעט! המילים באדום לא כתובות נכון');
    /* the right sentence is on screen now: no typing until it hides again */
    box.disabled=true;$('#chk').remove();$('#peek').remove();
    $('#why').innerHTML=`<p class="sen mine">${got.map((w,j)=>okG.has(j)?esc(w):`<mark>${esc(w)}</mark>`).join(' ')}</p>
     <p class="tip">המשפט הנכון: ${want.map((w,i)=>okW.has(i)?w:`<b class="fix">${w}</b>`).join(' ')}</p>
     <div class="row">${tries>=3?'<button id="skip">לדלג</button>':''}<button class="main" id="again">לנסות שוב</button></div>`;
    on('#again',show);on('#skip',()=>{locked=true;next()})})}
  show()}
 next()}

function sFinish(si,firstOk,total,won){
 const s=SJ.st[si],need=Math.ceil(total*.7),stars=firstOk<need?0:firstOk===total?3:firstOk>=total-1?2:1;
 if(stars){S.sp.passed[si]=Math.max(stars,S.sp.passed[si]||0);save()}
 view(`<div class="card">${stars?`<div class="big">${s.a}</div><h1>${s.n} הצטרף לאוסף!</h1><h2>${'⭐'.repeat(stars)}</h2><p>${firstOk} מתוך ${total} בניסיון ראשון</p>`:`<div class="big">🧭</div><h1>התקדמת יפה!</h1><p>${firstOk} מתוך ${total} בניסיון ראשון. צריך ${need} כדי לקבל את ה${s.n}</p>`}
 ${won.length?`<h2>חדשים באוסף: ${won.map(x=>x[0]).join(' ')}</h2>`:''}<div class="row"><button id="again">עוד סיבוב</button><button class="main" id="map">למפה</button></div></div>`);
 on('#again',()=>si===SEN?sSentences():sLesson(si));on('#map',sHome)}

/* the words that are still hard, most missed first */
const sHard=()=>Object.entries(S.sp.bad).filter(([,v])=>v>0).sort((a,b)=>b[1]-a[1]);
/* the parents' screen in the game */
function spReport(){
 const d=S.sp,hard=sHard().slice(0,12);
 const sk=Object.entries(SPK).filter(([k])=>d.sk[k]&&d.sk[k][0]).map(([k,n])=>`<p>${n}: ${Math.round(d.sk[k][1]/d.sk[k][0]*100)}% בניסיון ראשון (${d.sk[k][0]} שאלות)</p>`).join('');
 return `<div class="card"><h2>${SJ.title}</h2><h2>לפי סוג</h2>${sk||'<p>עוד אין נתונים</p>'}
 ${hard.length?`<h2>מילים לחזק</h2><p>${hard.map(([w,v])=>`${w} (${v})`).join(' · ')}</p>`:''}</div>`}
/* for the family dashboard (sync.js) */
function spSnap(){
 const d=S.sp;
 return{group:{g:SJ.title,st:SJ.st.map((s,i)=>{const r=d.stats[i];return{l:s.p+': '+s.d,s:d.passed[i]||0,p:r&&r[0]?Math.round(r[1]/r[0]*100):null}})},
  weak:[...Object.entries(d.sk).filter(([,v])=>v[0]>=5&&v[1]/v[0]<.7).map(([k,v])=>({t:SJ.title+': '+(SPK[k]||k),n:Math.round(v[1]/v[0]*100)+'% נכון'})),
   ...sHard().slice(0,5).map(([w,v])=>({t:SJ.title+': '+w,n:'טעויות: '+v}))]}}
