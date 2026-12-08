'use strict';
/* ---------- English (OurTrip decision 99) ----------
   Ella reads simple words; the journey is mostly about speaking. Every station is open.
   - words (8 trip topics): a board to tap and hear, then 10 questions: listen and repeat,
     say it from memory, listen and pick the picture, read and pick, picture and pick the word
   - reading aloud: short texts sentence by sentence; the words the tablet did not understand
     are marked, a tap on any word says it
   - signs and menus: read the sign aloud, then pick what it means
   - situations from the trip: someone talks (and is heard), she answers out loud
   - the English chat (a parrot and a panda): she talks or writes, the character answers in
     simple English with a Hebrew translation on a tap, and a gentle "you can also say" when
     something could be said better (OurTrip's kid-chat function, English mode)
   Speaking uses the browser's speech recognition (en-US); on Android it needs the network.
   Without it (or offline) she says it aloud and taps "אמרתי", and word questions that need
   the microphone turn into listening and reading questions. The English voice is the
   tablet's own (speechSynthesis), which works offline.
   progress: S.en {passed, stats, sk, last, bad: English word -> misses not yet made up for}.
   this file only declares: it runs after the main script has set up S, view, on, esc etc. */
const EJ={title:'אנגלית',icon:'🗣️',st:[
 {p:'סינגפור',a:'🐔',n:'תרנגולת',d:'אוכל ושתייה',k:'v',v:0},
 {p:'הוואי',a:'🦪',n:'צדפה',d:'במלון',k:'v',v:1},
 {p:'טורונטו, קנדה',a:'🦮',n:'כלב נחייה',d:'תחבורה ונסיעות',k:'v',v:2},
 {p:'ניו זילנד',a:'🐮',n:'עגל',d:'חיות',k:'v',v:3},
 {p:'סן פרנסיסקו',a:'🐈‍⬛',n:'חתול שחור',d:'מקומות בעיר',k:'v',v:4},
 {p:'דבלין, אירלנד',a:'🐰',n:'ארנבון',d:'רגשות',k:'v',v:5},
 {p:'אדינבורו, סקוטלנד',a:'🐷',n:'חזיר',d:'מזג אוויר ובגדים',k:'v',v:6},
 {p:'מלטה',a:'🐴',n:'סייח',d:'קניות ומספרים',k:'v',v:7},
 {p:'ספריית הכפר',a:'🐣',n:'אפרוח בוקע',d:'משפטים קצרים',k:'r',r:0},
 {p:'ספריית העיר',a:'🐱',n:'חתלתול',d:'סיפורים מהמסע',k:'r',r:1},
 {p:'רחוב השלטים',a:'🪲',n:'חיפושית',d:'שלטים ותפריטים',k:'g'},
 {p:'במסעדה',a:'🐶',n:'גור כלבים',d:'מזמינים אוכל',k:'s',s:0},
 {p:'קבלה במלון',a:'🐵',n:'קוף קטן',d:'מגיעים למלון',k:'s',s:1},
 {p:'ברחוב',a:'🐭',n:'עכברון',d:'שואלים איך מגיעים',k:'s',s:2},
 {p:'בבריכה',a:'🪸',n:'אלמוג',d:'חברה חדשה',k:'s',s:3},
 {p:'בשוק',a:'🦟',n:'יתוש',d:'קונים מזכרת',k:'s',s:4},
 {p:'בשדה התעופה',a:'🐲',n:'דרקון קטן',d:'צ׳ק-אין לטיסה',k:'s',s:5}]};
const E_SKILL={rep:'לשמוע ולחזור',say:'להגיד מהזיכרון',hear:'לשמוע ולבחור',read:'לקרוא ולבחור',pic:'תמונה ובוחרים מילה',aloud:'קריאה בקול',sign:'שלטים: מה זה אומר',role:'שיחות במצבים',talk:'צ׳אט באנגלית'};
/* [English, Hebrew, picture]. Feelings are in the feminine: she says them about herself */
const EV=[
 [['rice','אורז','🍚'],['noodles','אטריות','🍜'],['chicken','עוף','🍗'],['fish','דג','🐟'],['egg','ביצה','🥚'],['bread','לחם','🍞'],['water','מים','💧'],['juice','מיץ','🧃'],['milk','חלב','🥛'],['ice cream','גלידה','🍦'],['apple','תפוח','🍎'],['banana','בננה','🍌'],['soup','מרק','🥣'],['pizza','פיצה','🍕'],['cake','עוגה','🍰'],['salad','סלט','🥗']],
 [['hotel','מלון','🏨'],['bed','מיטה','🛏️'],['key','מפתח','🔑'],['pool','בריכה','🏊'],['shower','מקלחת','🚿'],['toilet','שירותים','🚽'],['elevator','מעלית','🛗'],['door','דלת','🚪'],['window','חלון','🪟'],['sofa','ספה','🛋️'],['breakfast','ארוחת בוקר','🍳'],['light','אור','💡'],['soap','סבון','🧼'],['toothbrush','מברשת שיניים','🪥']],
 [['car','מכונית','🚗'],['bus','אוטובוס','🚌'],['train','רכבת','🚆'],['plane','מטוס','✈️'],['boat','סירה','⛵'],['bike','אופניים','🚲'],['taxi','מונית','🚕'],['ship','אונייה','🚢'],['helicopter','מסוק','🚁'],['ticket','כרטיס','🎫'],['suitcase','מזוודה','🧳'],['map','מפה','🗺️'],['passport','דרכון','🛂'],['motorbike','אופנוע','🏍️']],
 [['dog','כלב','🐕'],['cat','חתול','🐈'],['monkey','קוף','🐒'],['elephant','פיל','🐘'],['bird','ציפור','🐦'],['turtle','צב','🐢'],['horse','סוס','🐎'],['cow','פרה','🐄'],['lion','אריה','🦁'],['snake','נחש','🐍'],['frog','צפרדע','🐸'],['rabbit','ארנב','🐇'],['bear','דוב','🐻'],['shark','כריש','🦈'],['duck','ברווז','🦆']],
 [['shop','חנות','🏪'],['supermarket','סופרמרקט','🛒'],['park','פארק','🏞️'],['museum','מוזיאון','🏛️'],['beach','חוף','🏖️'],['hospital','בית חולים','🏥'],['restaurant','מסעדה','🍽️'],['bank','בנק','🏦'],['school','בית ספר','🏫'],['house','בית','🏠'],['bridge','גשר','🌉'],['playground','גן שעשועים','🛝'],['temple','מקדש','🛕'],['road','כביש','🛣️']],
 [['happy','שמחה','😀'],['sad','עצובה','😢'],['angry','כועסת','😠'],['scared','מפחדת','😨'],['tired','עייפה','😴'],['sick','חולה','🤒'],['hot','חם לי','🥵'],['cold','קר לי','🥶'],['excited','נרגשת','🤩'],['bored','משועממת','🥱'],['surprised','מופתעת','😲'],['hungry','רעבה','🤤'],['silly','מצחיקה','🤪'],['calm','רגועה','😌']],
 [['sun','שמש','☀️'],['rain','גשם','🌧️'],['cloud','ענן','☁️'],['wind','רוח','💨'],['snow','שלג','❄️'],['rainbow','קשת בענן','🌈'],['umbrella','מטרייה','☂️'],['hat','כובע','👒'],['shirt','חולצה','👕'],['dress','שמלה','👗'],['shoes','נעליים','👟'],['jacket','מעיל','🧥'],['socks','גרביים','🧦'],['sunglasses','משקפי שמש','🕶️'],['pants','מכנסיים','👖']],
 [['money','כסף','💵'],['coin','מטבע','🪙'],['bag','שקית','🛍️'],['gift','מתנה','🎁'],['toy','צעצוע','🧸'],['ball','כדור','⚽'],['book','ספר','📚'],['phone','טלפון','📱'],['price','מחיר','🏷️'],['card','כרטיס אשראי','💳'],['ten','עשר','🔟'],['twenty','עשרים','20'],['fifty','חמישים','50'],['hundred','מאה','💯']]];
/* reading aloud: texts of short sentences [English, Hebrew] */
const ER=[
 [{t:'My Family',s:[['I have a mom and a dad.','יש לי אמא ואבא.'],['I have a little brother.','יש לי אח קטן.'],['We like to travel.','אנחנו אוהבים לטייל.'],['Today we are in a new country.','היום אנחנו בארץ חדשה.']]},
  {t:'At the Beach',s:[['The sun is hot.','השמש חמה.'],['The sea is blue.','הים כחול.'],['I swim with my brother.','אני שוחה עם אח שלי.'],['Dad makes a big sand castle.','אבא בונה ארמון חול גדול.']]},
  {t:'Breakfast',s:[['I am hungry.','אני רעבה.'],['I eat eggs and bread.','אני אוכלת ביצים ולחם.'],['Mom drinks coffee.','אמא שותה קפה.'],['I drink orange juice.','אני שותה מיץ תפוזים.']]},
  {t:'My Bag',s:[['This is my bag.','זה התיק שלי.'],['It is red and big.','הוא אדום וגדול.'],['I have a book in my bag.','יש לי ספר בתיק.'],['I have a hat and a ball too.','יש לי גם כובע וכדור.']]},
  {t:'My Room',s:[['Our hotel room is small.','החדר שלנו במלון קטן.'],['I sleep in a big bed.','אני ישנה במיטה גדולה.'],['I can see the sea from the window.','אני רואה את הים מהחלון.'],['I like this room.','אני אוהבת את החדר הזה.']]}],
 [{t:'The Monkey',s:[['We go to the park.','אנחנו הולכים לפארק.'],['A small monkey sits on a tree.','קוף קטן יושב על עץ.'],['The monkey looks at my banana.','הקוף מסתכל על הבננה שלי.'],['It jumps down and takes it!','הוא קופץ למטה ולוקח אותה!'],['We all laugh.','כולנו צוחקים.']]},
  {t:'On the Train',s:[['We sit on a fast train.','אנחנו יושבים ברכבת מהירה.'],['I look out of the window.','אני מסתכלת מהחלון.'],['I see green fields and cows.','אני רואה שדות ירוקים ופרות.'],['My brother is sleeping.','אח שלי ישן.'],['The trip is long, but it is fun.','הנסיעה ארוכה, אבל כיף.']]},
  {t:'The Night Market',s:[['At night we go to the market.','בלילה אנחנו הולכים לשוק.'],['There are lights everywhere.','יש אורות בכל מקום.'],['We eat noodles and ice cream.','אנחנו אוכלים אטריות וגלידה.'],['Dad buys a funny hat.','אבא קונה כובע מצחיק.'],['It is a great night.','זה לילה נהדר.']]},
  {t:'Rain!',s:[['In the morning it is sunny.','בבוקר יש שמש.'],['Then big clouds come.','ואז מגיעים עננים גדולים.'],['It rains and rains.','יורד גשם ועוד גשם.'],['We run to a small cafe.','אנחנו רצים לבית קפה קטן.'],['We drink hot chocolate and wait.','אנחנו שותים שוקו חם ומחכים.']]},
  {t:'The Big Fish',s:[['We take a boat to an island.','אנחנו שטים בסירה לאי.'],['The water is very clear.','המים צלולים מאוד.'],['I put on my mask and look down.','אני שמה מסכה ומסתכלת למטה.'],['I see a big yellow fish!','אני רואה דג צהוב גדול!'],['It swims under me and goes away.','הוא שוחה מתחתיי והולך.']]}]];
/* signs: the sign, then what it means (the first is right) */
const EG=[['EXIT','יציאה','כניסה','שירותים'],['NO SWIMMING','אסור לשחות','מותר לשחות','בריכה לילדים'],['OPEN','פתוח','סגור','למכירה'],['CLOSED','סגור','פתוח','חדש'],
 ['TOILETS','שירותים','מטבח','חנות'],['PUSH','לדחוף','למשוך','לעצור'],['PULL','למשוך','לדחוף','לחכות'],['STOP','עצור','סע','פנה שמאלה'],['DANGER','סכנה','שקט','ברוכים הבאים'],
 ['WELCOME','ברוכים הבאים','להתראות','תודה'],['NO DOGS','אסור להכניס כלבים','כלבים בחינם','חנות לכלבים'],['TICKETS','כרטיסים','מפות','מזוודות'],['WET FLOOR','רצפה רטובה','רצפה חדשה','קומה שנייה'],
 ['ICE CREAM 2 DOLLARS','גלידה ב-2 דולר','2 גלידות בחינם','הגלידה נגמרה'],['KIDS MENU','תפריט לילדים','משחקים לילדים','הכניסה לילדים אסורה'],['GATE 5','שער 5','רציף 5','חדר 5'],
 ['DO NOT TOUCH','לא לגעת','לגעת בזהירות','מותר לצלם'],['BEACH THIS WAY','לחוף בכיוון הזה','החוף סגור','חוף פרטי']];
/* situations: who talks to her, the scene, then turns: what they say (and its Hebrew), and answers she
   can say (any one of them, or close to it); end: the last line */
const ED=[
 {who:'🧑‍🍳',name:'המלצר',intro:'את במסעדה עם המשפחה. המלצר מגיע לשולחן',turns:[
  ['Hello! A table for how many?','שלום! שולחן לכמה אנשים?',['Four, please.','A table for four, please.']],
  ['Here is the menu. What would you like to drink?','הנה התפריט. מה תרצי לשתות?',['Water, please.','Orange juice, please.','Can I have apple juice, please?']],
  ['And what would you like to eat?','ומה תרצי לאכול?',['I would like rice with chicken.','Can I have noodles, please?','Pizza, please.']],
  ['Do you want it spicy?','את רוצה את זה חריף?',['No, not spicy, please.','Yes, a little.']],
  ['Was everything good?','הכל היה טעים?',['Yes, it was very good!','It was yummy, thank you!']]],
  end:['Thank you! Have a nice day!','תודה! שיהיה לכם יום נעים!']},
 {who:'🧑‍💼',name:'הפקידה במלון',intro:'הגעתם למלון חדש. את עומדת ליד הדלפק בכניסה',turns:[
  ['Welcome! Do you have a booking?','ברוכים הבאים! יש לכם הזמנה?',['Yes, we have a booking.','Yes, we do.']],
  ['Can I see your passports, please?','אפשר לראות את הדרכונים שלכם?',['Yes, here you are.','Here they are.']],
  ['Your room is on the fifth floor.','החדר שלכם בקומה החמישית.',['Where is the elevator?','Thank you! Where is the elevator?']],
  ['The elevator is over there. Do you need anything else?','המעלית שם. אתם צריכים עוד משהו?',['Where is the pool?','What time is breakfast?','No, thank you.']],
  ['It is open from seven to ten.','זה פתוח משבע עד עשר.',['Great, thank you!','Thank you very much!']]],
  end:['Enjoy your stay!','תיהנו אצלנו!']},
 {who:'👵',name:'אישה ברחוב',intro:'אתם מחפשים את החוף. את ניגשת לשאול אישה ברחוב',turns:[
  ['Hi! Can I help you?','היי! אפשר לעזור לך?',['Yes, please. Where is the beach?','Excuse me, where is the beach?']],
  ['Go straight and turn left.','לכי ישר ופני שמאלה.',['Is it far?','Is it far from here?']],
  ['No, it is very close. Five minutes.','לא, זה ממש קרוב. חמש דקות.',['Thank you very much!','Thank you so much!']],
  ['You are welcome! Do you like our city?','בבקשה! את אוהבת את העיר שלנו?',['Yes, I love it!','Yes, it is very beautiful.']]],
  end:['Have a nice day at the beach!','שיהיה לך יום כיף בחוף!']},
 {who:'👧',name:'מיה',intro:'בבריכה של המלון יש ילדה בגילך. היא באה לדבר איתך',turns:[
  ['Hi! What is your name?','היי! איך קוראים לך?',['My name is Ella.','I am Ella. What is your name?']],
  ['I am Mia. How old are you?','אני מיה. בת כמה את?',['I am nine years old.','I am nine.']],
  ['Where are you from?','מאיפה את?',['I am from Israel.','I come from Israel.']],
  ['Cool! Do you want to play with me?','מגניב! רוצה לשחק איתי?',['Yes! Let us play ball.','Yes, let us swim!']],
  ['You are fun! See you tomorrow?','כיף איתך! נתראה מחר?',['Yes! See you tomorrow!','Yes, bye bye!']]],
  end:['Bye, Ella!','ביי, אלה!']},
 {who:'🧔',name:'המוכר בשוק',intro:'בשוק יש דוכן עם כובעים יפים. את רוצה לקנות אחד',turns:[
  ['Hello! Do you want to buy something?','שלום! רוצה לקנות משהו?',['How much is this hat?','How much is it?']],
  ['It is ten dollars.','זה עשרה דולר.',['That is too much.','Can I have it for eight dollars?']],
  ['OK, OK. Eight dollars.','טוב, טוב. שמונה דולר.',['Great! I will take it.','OK, here you are.']],
  ['Do you want a bag?','רוצה שקית?',['No, thank you.','Yes, please.']]],
  end:['Thank you! Enjoy your new hat!','תודה! תיהני מהכובע החדש!']},
 {who:'👩‍✈️',name:'הפקידה בשדה התעופה',intro:'אתם בשדה התעופה לפני טיסה. את מדברת עם הפקידה בדלפק',turns:[
  ['Good morning! Where are you flying today?','בוקר טוב! לאן אתם טסים היום?',['We are flying to Japan.','To Japan.']],
  ['Can I see your passport, please?','אפשר לראות את הדרכון שלך?',['Here you are.','Yes, here it is.']],
  ['Do you have a suitcase?','יש לכם מזוודה?',['Yes, we have two suitcases.','Yes, one big suitcase.']],
  ['Would you like a window seat?','תרצי מקום ליד החלון?',['Yes, please! I love the window.','Yes, please.']],
  ['Here is your ticket. Your gate is number twelve.','הנה הכרטיס שלך. השער שלך מספר שתים עשרה.',['Thank you! Where is gate twelve?','Thank you very much!']]],
  end:['Have a good flight!','טיסה נעימה!']}];
const E_ROUND=10,E_TEXTS=2,E_SIGNS=8,E_PASS=.7;
const eFresh=()=>({passed:{},stats:{},sk:{},last:{},bad:{}});
const eWord=x=>({e:x[0],h:x[1],i:x[2]});
function eRec(si,skill,ok,won,word){
 const d=new Date().toLocaleDateString('sv'),day=S.days[d]=S.days[d]||[0,0];
 const sk=S.en.sk[skill]=S.en.sk[skill]||[0,0],st=si===null?null:S.en.stats[si]=S.en.stats[si]||[0,0];
 day[0]++;sk[0]++;if(st)st[0]++;
 if(word){if(ok){if(S.en.bad[word]>0)S.en.bad[word]--}else S.en.bad[word]=(S.en.bad[word]||0)+1}
 if(ok){day[1]++;sk[1]++;if(st)st[1]++;const x=reward();if(x&&won)won.push(x)}
 save()}

/* ---------- the voice and the microphone ---------- */
const E_SR=window.SpeechRecognition||window.webkitSpeechRecognition||null;
const eCanHear=()=>!!E_SR&&navigator.onLine;
let eVoice=null,eRecog=null;
function ePickVoice(){
 try{const v=speechSynthesis.getVoices().filter(x=>/^en([-_]|$)/i.test(x.lang));
  eVoice=v.find(x=>/en[-_]US/i.test(x.lang)&&x.localService)||v.find(x=>/en[-_]US/i.test(x.lang))||v.find(x=>/en[-_]GB/i.test(x.lang))||v[0]||null}catch(e){}}
if('speechSynthesis' in window){ePickVoice();try{speechSynthesis.onvoiceschanged=ePickVoice}catch(e){}}
function eSpeak(t,slow){
 try{if(!('speechSynthesis' in window)||!t||eRecog)return;
  speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(t);u.lang='en-US';
  if(!eVoice)ePickVoice();if(eVoice)u.voice=eVoice;u.rate=slow?.6:.85;speechSynthesis.speak(u)}catch(e){}}
/* said by itself when a question opens: not when the sound is off */
const eAuto=t=>{if(!S.mute)setTimeout(()=>eSpeak(t),250)};
function eStop(){try{speechSynthesis.cancel()}catch(e){}if(eRecog){try{eRecog.abort()}catch(e){}eRecog=null}}
/* one utterance: {alts: what the recogniser thinks she said, best first} or {err} */
function eListen(){
 return new Promise(res=>{
  let r=null,done=false;
  const end=x=>{if(done)return;done=true;eRecog=null;res(x)};
  try{
   r=new E_SR();r.lang='en-US';r.interimResults=false;r.maxAlternatives=5;r.continuous=false;
   r.onresult=e=>{const x=e.results&&e.results[0],a=[];if(x)for(let i=0;i<x.length;i++)if(x[i].transcript)a.push(x[i].transcript);end(a.length?{alts:a}:{err:'no-speech'})};
   r.onerror=e=>end({err:e.error||'error'});
   r.onend=()=>end({err:'no-speech'});
   try{speechSynthesis.cancel()}catch(e){}
   eRecog=r;r.start();
   /* a recogniser that never ends (no answer from the speech service) must not leave the button stuck */
   setTimeout(()=>{if(!done)try{r.stop()}catch(e){}},12000);
   setTimeout(()=>{if(!done){try{r.abort()}catch(e){}end({err:'no-speech'})}},15000)
  }catch(e){end({err:'busy'})}})}
const E_ERR={'not-allowed':'צריך לאשר למשחק להשתמש במיקרופון 🎤','service-not-allowed':'צריך לאשר למשחק להשתמש במיקרופון 🎤',
 network:'הדיבור צריך אינטרנט 📶','no-speech':'לא שמעתי. נסי שוב, קרוב יותר למיקרופון 🎤','audio-capture':'המיקרופון לא זמין עכשיו',aborted:'',busy:''};
/* the microphone button, or "I said it" when there is no recogniser (or no network) */
const eMicHtml=()=>eCanHear()?'<button class="main mic" id="mic">🎤 לדבר</button>':'<button class="main mic" id="self">✓ אמרתי בקול</button>';
/* wires #mic / #self: onAlts(alts) with what she said, onSelf() when she taps "I said it" */
function eMicWire(say,onAlts,onSelf){
 on('#self',()=>onSelf());
 on('#mic',async btn=>{
  if(eRecog){try{eRecog.stop()}catch(e){}return}
  if(!navigator.onLine){say(E_ERR.network);return}
  const label=btn.innerHTML;btn.classList.add('on');btn.innerHTML='👂 מקשיבה... (לחיצה לסיום)';say('');
  const r=await eListen();
  if(!btn.isConnected)return;
  btn.classList.remove('on');btn.innerHTML=label;
  if(r.err){const m=E_ERR[r.err];say(m===undefined?'משהו השתבש. נסי שוב':m);return}
  onAlts(r.alts)})}

/* ---------- checking what she said ----------
   both sides go through eNorm: lower case, contractions opened (I'm = I am), digits as words
   (the recogniser writes 4 for four), and a few words that sound the same */
const E_NUM=['zero','one','two','three','four','five','six','seven','eight','nine','ten','eleven','twelve','thirteen','fourteen','fifteen','sixteen','seventeen','eighteen','nineteen','twenty'];
const E_TENS={30:'thirty',40:'forty',50:'fifty',60:'sixty',70:'seventy',80:'eighty',90:'ninety',100:'hundred'};
const E_SAME={to:'two',too:'two',for:'four',ate:'eight',son:'sun',see:'sea',won:'one',write:'right',their:'there',hi:'hello',hey:'hello',okay:'ok',
 mum:'mom',mommy:'mom',mummy:'mom',daddy:'dad',yeah:'yes',yep:'yes',bathroom:'toilet',restroom:'toilet',toilets:'toilet',lift:'elevator',
 bicycle:'bike',aeroplane:'plane',airplane:'plane',trousers:'pants',bye:'goodbye'};
function eNum(n){if(n<=20)return E_NUM[n];if(E_TENS[n])return E_TENS[n];if(n<100)return E_TENS[n-n%10]+' '+E_NUM[n%10];return String(n)}
function eNorm(t){
 let s=String(t).toLowerCase().replace(/[’‘`´]/g,"'");
 s=s.replace(/\bcan't\b/g,'can not').replace(/\bcannot\b/g,'can not').replace(/\bwon't\b/g,'will not').replace(/n't\b/g,' not')
  .replace(/'re\b/g,' are').replace(/'m\b/g,' am').replace(/'ll\b/g,' will').replace(/'ve\b/g,' have').replace(/'d\b/g,' would').replace(/'s\b/g,' is');
 s=s.replace(/\$\s*(\d+)/g,'$1 dollars').replace(/(\d+)\s*\$/g,'$1 dollars').replace(/\bgood ?bye\b/g,'goodbye');
 return s.replace(/[^a-z0-9 ]+/g,' ').split(/\s+/).filter(Boolean)
  .flatMap(w=>(/^\d+$/.test(w)?eNum(+w):E_SAME[w]||w).split(' '))}
function eLev(a,b){
 const m=a.length,n=b.length,d=[...Array(n+1).keys()];
 for(let i=1;i<=m;i++){let p=d[0];d[0]=i;for(let j=1;j<=n;j++){const t=d[j];d[j]=Math.min(d[j]+1,d[j-1]+1,p+(a[i-1]===b[j-1]?0:1));p=t}}
 return d[n]}
/* a word heard close enough: the same, or one letter off in a longer word */
const eLike=(a,b)=>a===b||(a.length>=5&&b.length>=5&&eLev(a,b)<=1);
/* which target words were heard, in order (the longest common run, with eLike) */
function eMatch(want,got){
 const m=want.length,k=got.length,L=[...Array(m+1)].map(()=>Array(k+1).fill(0));
 for(let i=m-1;i>=0;i--)for(let j=k-1;j>=0;j--)L[i][j]=eLike(want[i],got[j])?L[i+1][j+1]+1:Math.max(L[i+1][j],L[i][j+1]);
 const ok=new Set();let i=0,j=0;
 while(i<m&&j<k){if(eLike(want[i],got[j])){ok.add(i);i++;j++}else if(L[i+1][j]>=L[i][j+1])i++;else j++}
 return ok}
/* the best of the recogniser's guesses: {r: share of target words heard, ok: their indexes, heard} */
function eBest(target,alts){
 const want=eNorm(target);let best={r:0,ok:new Set(),heard:alts[0]||''};
 for(const a of alts){
  const got=eNorm(a);
  if(got.join('')===want.join(''))return{r:1,ok:new Set(want.map((w,i)=>i)),heard:a};
  const ok=eMatch(want,got),r=want.length?ok.size/want.length:0;
  if(r>best.r)best={r,ok,heard:a}}
 return best}
/* she said one of several answers: the closest one */
function eBestOf(targets,alts){let b={r:0,heard:alts[0]||'',t:targets[0]};for(const t of targets){const x=eBest(t,alts);if(x.r>b.r)b={...x,t}}return b}

/* ---------- the journey's map ---------- */
function eHome(){
 document.onkeydown=null;eStop();
 const nextI=EJ.st.findIndex((s,i)=>!S.en.passed[i]);
 const card=(s,i)=>`<button class="st ${i===nextI?'next':''}" data-i="${i}"><span class="ic">${s.a}</span><b>${s.p}</b><small>${s.d}</small><small>${'⭐'.repeat(S.en.passed[i]||0)}</small></button>`;
 const sec=(ks,t)=>`<h2>${t}</h2><div class="map">${EJ.st.map((s,i)=>ks.includes(s.k)?card(s,i):'').join('')}</div>`;
 view(`<div class="top"><button id="map">⬅ למסעות</button><h1>${EJ.icon} ${EJ.title}</h1><span></span></div>
 <div class="card rule">מדברים אנגלית! 🎤<br><small>${E_SR?'לוחצים על המיקרופון ואומרים באנגלית. 🔊 משמיע איך אומרים':'בטאבלט הזה אין זיהוי דיבור: אומרים בקול ולוחצים "אמרתי"'}</small></div>
 <div class="row"><button class="main chatgo" id="chat">💬 לדבר באנגלית עם חבר</button></div>
 ${sec(['v'],'📚 מילים לטיול')}${sec(['r','g'],'📖 קריאה בקול')}${sec(['s'],'🎭 מצבים מהטיול')}`);
 on('#map',home);on('#chat',eChatHome);
 on('.st',e=>{const i=+e.dataset.i,k=EJ.st[i].k;k==='v'?eBoard(i):k==='r'?eRead(i):k==='g'?eSigns(i):eRole(i)})}
const eTop=(s,back)=>`<div class="top"><button id="back">⬅ ${back||'חזרה'}</button><h2>${s.a} ${s.p}</h2><div id="info"></div></div>`;
const eSnd=(t,cls)=>`<button class="snd ${cls||''}" data-t="${esc(t)}" aria-label="להשמיע">🔊</button>`;
const eWireSnd=(root)=>(root||document).querySelectorAll('.snd').forEach(b=>b.onclick=()=>eSpeak(b.dataset.t,b.classList.contains('slow')));

/* ---------- words ---------- */
function eBoard(si){
 const s=EJ.st[si],list=EV[s.v].map(eWord);
 view(`${eTop(s)}
 <div class="card rule">${s.d}: לוחצים על מילה כדי לשמוע אותה 🔊<br><small>כשמוכנות, מתחילים לתרגל</small></div>
 <div class="ewg">${list.map(w=>`<button class="ew" data-t="${esc(w.e)}"><span>${w.i}</span><b class="en">${esc(w.e)}</b><small>${esc(w.h)}</small></button>`).join('')}</div>
 <div class="row"><button class="main" id="go">מתחילים לתרגל ▶</button></div>`);
 on('#back',eHome);on('.ew',e=>eSpeak(e.dataset.t));on('#go',()=>eVocab(si))}

/* the round's words: missed ones first, then the ones not seen last round */
function eVocab(si){
 const s=EJ.st[si],all=EV[s.v].map(eWord),won=[],last=new Set(S.en.last[si]||[]),bad=w=>S.en.bad[w.e]||0;
 const qs=shuffle(all.slice()).sort((a,b)=>(bad(b)>0)-(bad(a)>0)||last.has(a.e)-last.has(b.e)).slice(0,E_ROUND);
 S.en.last[si]=qs.map(w=>w.e);save();shuffle(qs);
 const kinds=shuffle(['rep','rep','rep','say','say','say','hear','hear','read','pic']);
 const total=qs.length;let n=-1,firstOk=0;
 view(`${eTop(s)}<div class="card rdg" id="qa"><div class="msg" id="msg"></div><div id="body"></div></div>`);
 on('#back',eHome);
 const root=$('#body'),say=m=>$('#msg').textContent=m;
 function next(){
  if(!root.isConnected)return;
  n++;say('');eStop();
  if(n>=total)return eFinish(si,firstOk,total,won);
  $('#info').textContent=`${n+1}/${total}`;
  const w=qs[n];let kind=kinds[n];
  if((kind==='rep'||kind==='say')&&!eCanHear())kind=['hear','read','pic'][rnd(3)];
  let clean=true,locked=false,tries=0;
  const miss=()=>{if(clean){clean=false;eRec(si,kind,false,won,w.e)}};
  const done=(btn)=>{
   if(locked)return;locked=true;if(btn)btn.classList.add('yes');beep(true);
   root.querySelectorAll('#mic,#self,#hint').forEach(x=>x.remove());
   if(clean){eRec(si,kind,true,won,w.e);firstOk++}
   say(clean?['🎉 מעולה!','⭐ יפה מאוד!','🙌 כל הכבוד!','💫 אלופה!'][rnd(4)]:'✅ נכון, בפעם הזאת');
   $('#why').innerHTML=`<p class="eword en">${w.i} ${esc(w.e)}</p><p>${esc(w.h)}</p><div class="row">${eSnd(w.e)}<button class="main" id="nx">הלאה ⬅</button></div>`;
   eWireSnd($('#why'));on('#nx',next);if(kind!=='rep'&&kind!=='say')eAuto(w.e)};
  if(kind==='rep'||kind==='say'){
   const rep=kind==='rep';
   root.innerHTML=`<p class="qq">${rep?'תקשיבי ותגידי בקול':'איך אומרים את זה באנגלית?'}</p><p class="big">${w.i}</p>
    ${rep?`<p class="eword en">${esc(w.e)}</p>`:`<p class="qq">${esc(w.h)}</p><p class="eword en" id="hw"></p>`}
    <div class="row">${rep?eSnd(w.e)+eSnd(w.e,'slow').replace('🔊','🐢'):'<button id="hint">💡 רמז</button>'}</div>
    <div class="row">${eMicHtml()}</div><p class="heard" id="heard"></p><div id="why"></div>`;
   eWireSnd(root);if(rep)eAuto(w.e);
   on('#hint',b=>{clean&&miss();$('#hw').textContent=w.e;eSpeak(w.e);b.remove()});
   eMicWire(say,alts=>{
    if(locked)return;
    const b=eBest(w.e,alts);
    if(b.r>=1)return done();
    tries++;miss();beep(false);
    $('#heard').innerHTML=`שמעתי: <span class="en">${esc(b.heard)}</span>`;
    say(tries>=2?'🤔 כמעט! תקשיבי שוב ונסי':'🤔 נסי שוב');
    if(tries>=2){if(!rep&&!$('#hw').textContent){$('#hw').textContent=w.e}eSpeak(w.e);
     if(!$('#skip'))$('#why').innerHTML='<div class="row"><button id="skip">לדלג</button></div>';on('#skip',()=>{locked=true;next()})}},
   ()=>done())}
  else{
   const others=shuffle(all.filter(x=>x.e!==w.e)).slice(0,3),opts=shuffle([w,...others]);
   const face=kind==='pic'?o=>`<span class="en">${esc(o.e)}</span>`:kind==='hear'?o=>`<span class="eic">${o.i}</span>`:o=>`<span class="eic">${o.i}</span><small>${esc(o.h)}</small>`;
   const ask=kind==='hear'?`<p class="qq">מה שמעת?</p><div class="row">${eSnd(w.e)}${eSnd(w.e,'slow').replace('🔊','🐢')}</div>`
    :kind==='read'?`<p class="qq">מה כתוב כאן?</p><p class="eword en">${esc(w.e)}</p>`
    :`<p class="qq">איך אומרים את זה באנגלית?</p><p class="big">${w.i}</p><p>${esc(w.h)}</p>`;
   root.innerHTML=`${ask}<div class="eopts">${opts.map(o=>`<button data-e="${esc(o.e)}">${face(o)}</button>`).join('')}</div><div id="why"></div>`;
   eWireSnd(root);if(kind==='hear')eAuto(w.e);
   on('.eopts button',e=>{if(locked||e.classList.contains('no'))return;if(e.dataset.e===w.e)return done(e);miss();e.classList.add('no');beep(false);say('🤔 נסי שוב')})}}
 next()}

/* ---------- reading aloud ----------
   a text sentence by sentence. Each written word is a span; its normalised words (I'm = I am)
   all have to be heard for it to turn green */
function eSpans(text){
 const toks=text.split(/\s+/).filter(Boolean),owner=[],flat=[];
 toks.forEach((t,i)=>eNorm(t).forEach(w=>{flat.push(w);owner.push(i)}));
 return{toks,flat,owner}}
function eRead(si){
 const s=EJ.st[si],pool=ER[s.r],last=new Set(S.en.last[si]||[]),won=[];
 const ids=shuffle(pool.map((t,i)=>i)).sort((a,b)=>last.has(a)-last.has(b)).slice(0,E_TEXTS);
 S.en.last[si]=ids;save();
 const list=ids.flatMap(i=>pool[i].s.map((x,j)=>({en:x[0],he:x[1],tx:i,j})));
 const total=list.length;let n=-1,firstOk=0;
 view(`${eTop(s)}<div class="card rule">קוראים בקול משפט אחרי משפט 📖<br><small>לחיצה על מילה משמיעה אותה. ❓ מראה מה המשפט אומר</small></div>
 <div class="card rdg" id="qa"><div class="msg" id="msg"></div><div id="body"></div></div>`);
 on('#back',eHome);
 const root=$('#body'),say=m=>$('#msg').textContent=m;
 function next(){
  if(!root.isConnected)return;
  n++;say('');eStop();
  if(n>=total)return eFinish(si,firstOk,total,won);
  $('#info').textContent=`${n+1}/${total}`;
  const x=list[n],text=pool[x.tx],sp=eSpans(x.en);
  let clean=true,locked=false,tries=0;
  const words=cls=>sp.toks.map((t,i)=>`<span class="rw ${cls?cls(i):''}" data-i="${i}">${esc(t)}</span>`).join(' ');
  root.innerHTML=`<h2 class="en">${esc(text.t)}</h2><div class="etxt">${text.s.map((y,j)=>j<x.j?`<p class="done">${esc(y[0])}</p>`:j===x.j?`<p class="cur" id="cur">${words()}</p>`:'').join('')}</div>
   <p class="he" id="he" hidden>${esc(x.he)}</p>
   <div class="row">${eSnd(x.en)}${eSnd(x.en,'slow').replace('🔊','🐢')}<button id="tr">❓ מה זה אומר</button></div>
   <div class="row">${eMicHtml()}</div><p class="heard" id="heard"></p><div id="why"></div>`;
  eWireSnd(root);
  const wireWords=()=>root.querySelectorAll('.rw').forEach(e=>e.onclick=()=>eSpeak(sp.toks[+e.dataset.i].replace(/[^A-Za-z0-9'’ -]/g,'')));
  wireWords();
  on('#tr',()=>{$('#he').hidden=!$('#he').hidden});
  const good=()=>{
   locked=true;beep(true);root.querySelectorAll('#mic,#self').forEach(x=>x.remove());
   if(clean){firstOk++;eRec(si,'aloud',true,won,null)}
   say(clean?['🎉 קריאה מעולה!','⭐ יפה מאוד!','📖 כל הכבוד!'][rnd(3)]:'✅ יפה, בפעם הזאת');
   $('#why').innerHTML='<div class="row"><button class="main" id="nx">הלאה ⬅</button></div>';on('#nx',next)};
  eMicWire(say,alts=>{
   if(locked)return;
   const b=eBest(x.en,alts),okTok=new Set();
   /* a written word is green when all its normalised words were heard */
   sp.toks.forEach((t,i)=>{const mine=sp.owner.map((o,k)=>o===i?k:-1).filter(k=>k>=0);if(mine.length&&mine.every(k=>b.ok.has(k)))okTok.add(i)});
   $('#cur').innerHTML=words(i=>okTok.has(i)?'ok':'bad');wireWords();
   $('#heard').innerHTML=`שמעתי: <span class="en">${esc(b.heard)}</span>`;
   if(b.r>=.75)return good();
   tries++;if(clean){clean=false;eRec(si,'aloud',false,won,null)}beep(false);
   say('🤔 כמעט! לחיצה על מילה אדומה משמיעה אותה. נסי שוב');
   if(tries>=3&&!$('#skip')){$('#why').innerHTML='<div class="row"><button id="skip">הלאה</button></div>';on('#skip',()=>{locked=true;next()})}},
  ()=>{if(!locked)good()})}
 next()}

/* ---------- signs and menus: read it aloud, then say what it means ---------- */
function eSigns(si){
 const s=EJ.st[si],last=new Set(S.en.last[si]||[]),won=[];
 const ids=shuffle(EG.map((g,i)=>i)).sort((a,b)=>last.has(a)-last.has(b)).slice(0,E_SIGNS);
 S.en.last[si]=ids;save();
 const total=ids.length;let n=-1,firstOk=0;
 view(`${eTop(s)}<div class="card rule">שלטים בדרך 🪧<br><small>קוראים את השלט בקול, ואז בוחרים מה הוא אומר</small></div>
 <div class="card rdg" id="qa"><div class="msg" id="msg"></div><div id="body"></div></div>`);
 on('#back',eHome);
 const root=$('#body'),say=m=>$('#msg').textContent=m;
 function next(){
  if(!root.isConnected)return;
  n++;say('');eStop();
  if(n>=total)return eFinish(si,firstOk,total,won);
  $('#info').textContent=`${n+1}/${total}`;
  const g=EG[ids[n]],text=g[0],spoken=text.toLowerCase();
  let tries=0,readClean=true,stepped=false;
  root.innerHTML=`<div class="sign en">${esc(text)}</div><p class="qq">קראי את השלט בקול</p>
   <div class="row">${eSnd(spoken)}</div><div class="row" id="mr">${eMicHtml()}</div><p class="heard" id="heard"></p><div id="step"></div>`;
  eWireSnd(root);
  function meaning(){
   if(stepped)return;stepped=true;$('#mr').remove();
   const opts=shuffle(g.slice(1).map((h,i)=>({h,ok:i===0})));
   let clean=true,locked=false;
   $('#step').innerHTML=`<p class="qq">מה השלט אומר?</p><div class="opts3 eg">${opts.map((o,i)=>`<button data-i="${i}">${esc(o.h)}</button>`).join('')}</div><div id="why"></div>`;
   on('.eg button',e=>{
    if(locked||e.classList.contains('no'))return;
    if(opts[+e.dataset.i].ok){
     locked=true;e.classList.add('yes');beep(true);
     if(clean){firstOk++;eRec(si,'sign',true,won,null)}
     say(clean?'🎉 נכון!':'✅ נכון, בפעם הזאת');
     $('#why').innerHTML='<div class="row"><button class="main" id="nx">הלאה ⬅</button></div>';on('#nx',next)}
    else{if(clean){clean=false;eRec(si,'sign',false,won,null)}e.classList.add('no');beep(false);say('🤔 נסי שוב')}})}
  eMicWire(say,alts=>{
   if(stepped)return;
   const b=eBest(spoken,alts);
   $('#heard').innerHTML=`שמעתי: <span class="en">${esc(b.heard)}</span>`;
   if(b.r>=.75){beep(true);eRec(null,'aloud',readClean,null,null);say('👏 קראת יפה!');return meaning()}
   tries++;if(readClean){readClean=false}beep(false);say('🤔 נסי שוב. 🔊 משמיע איך קוראים');
   if(tries>=2&&!$('#skip')){$('#mr').insertAdjacentHTML('beforeend','<button id="skip">הלאה</button>');on('#skip',()=>{eRec(null,'aloud',false,null,null);meaning()})}},
  ()=>meaning())}
 next()}

/* ---------- situations: someone talks to her, she answers out loud ---------- */
function eRole(si){
 const s=EJ.st[si],d=ED[s.s],won=[],total=d.turns.length;
 let n=-1,firstOk=0;
 view(`${eTop(s)}<div class="card rule">${esc(d.intro)}<br><small>מקשיבים, ועונים בקול באנגלית. אפשר לבחור אחת מהתשובות או להגיד משהו דומה</small></div>
 <div class="chat rdg" id="log"></div><div class="msg" id="msg"></div><div class="card" id="area"></div>`);
 on('#back',eHome);
 const log=$('#log'),area=$('#area'),say=m=>$('#msg').textContent=m;
 const bubble=(who,html)=>{const el=document.createElement('div');el.className='bb '+who;el.innerHTML=html;log.appendChild(el);el.scrollIntoView({block:'end'});return el};
 const botLine=(en,he)=>{const el=bubble('bot',`<b>${d.who} ${esc(d.name)}</b><br><span class="en">${esc(en)}</span><div class="er">${eSnd(en)}<button class="trb">עברית</button></div><p class="he" hidden>${esc(he)}</p>`);
  eWireSnd(el);el.querySelector('.trb').onclick=()=>{const p=el.querySelector('.he');p.hidden=!p.hidden};eAuto(en)};
 function next(){
  if(!log.isConnected)return;
  n++;say('');
  if(n>=total){
   botLine(d.end[0],d.end[1]);$('#info').textContent='';
   area.innerHTML='<div class="row"><button class="main" id="fin">סיום ⬅</button></div>';
   on('#fin',()=>{eStop();eFinish(si,firstOk,total,won)});return}
  $('#info').textContent=`${n+1}/${total}`;
  const [en,he,ans]=d.turns[n];
  botLine(en,he);
  let clean=true,locked=false,tries=0;
  area.innerHTML=`<p class="qq">אפשר לענות כך:</p>${ans.map(a=>`<div class="eans"><span class="en">${esc(a)}</span>${eSnd(a)}</div>`).join('')}
   <div class="row">${eMicHtml()}</div><p class="heard" id="heard"></p><div id="why"></div>`;
  eWireSnd(area);
  const good=text=>{
   locked=true;beep(true);
   if(clean){firstOk++;eRec(si,'role',true,won,null)}
   bubble('kid',`<span class="en">${esc(text)}</span> ✅`);
   say(clean?['🎉 מעולה!','⭐ אמרת יפה!','🙌 כל הכבוד!'][rnd(3)]:'✅ יפה, בפעם הזאת');
   area.innerHTML='';setTimeout(next,900)};
  eMicWire(say,alts=>{
   if(locked)return;
   const b=eBestOf(ans,alts);
   if(b.r>=.6)return good(b.heard);
   tries++;if(clean){clean=false;eRec(si,'role',false,won,null)}beep(false);
   $('#heard').innerHTML=`שמעתי: <span class="en">${esc(b.heard)}</span>`;
   say('🤔 נסי שוב. 🔊 משמיע את התשובה');
   if(tries>=2&&!$('#skip')){$('#why').innerHTML='<div class="row"><button id="skip">לדלג</button></div>';on('#skip',()=>{locked=true;area.innerHTML='';next()})}},
  ()=>{if(!locked)good(ans[0])})}
 next()}

function eFinish(si,firstOk,total,won){
 eStop();
 const s=EJ.st[si],need=Math.ceil(total*E_PASS),stars=firstOk<need?0:firstOk===total?3:firstOk>=total-1?2:1;
 if(stars){S.en.passed[si]=Math.max(stars,S.en.passed[si]||0);save()}
 view(`<div class="card">${stars?`<div class="big">${s.a}</div><h1>${s.n} הצטרף לאוסף!</h1><h2>${'⭐'.repeat(stars)}</h2><p>${firstOk} מתוך ${total} בניסיון ראשון</p>`:`<div class="big">🧭</div><h1>התקדמת יפה!</h1><p>${firstOk} מתוך ${total} בניסיון ראשון. צריך ${need} כדי לקבל את ה${s.n}</p>`}
 ${won.length?`<h2>חדשים באוסף: ${won.map(x=>x[0]).join(' ')}</h2>`:''}<div class="row"><button id="again">עוד סיבוב</button><button class="main" id="map">למפה</button></div></div>`);
 const k=s.k;
 on('#again',()=>k==='v'?eVocab(si):k==='r'?eRead(si):k==='g'?eSigns(si):eRole(si));on('#map',eHome)}

/* ---------- the English chat ----------
   kid-chat with an English character: the answer in simple English (heard by itself), its
   Hebrew on a tap, and "better": how to say her last message right, when it needed it. The
   conversation stays on the device (chat.js keeps 40 turns per character); the parents read
   the transcripts in /learning. Needs the network */
const EN_P=[
 {k:'parrot',a:'🦜',n:'התוכי פולי',d:'מדברים על הטיול',hi:"Hi Ella! I am Polly the parrot. Where are you today?",he:'היי אלה! אני התוכי פולי. איפה את היום?'},
 {k:'panda',a:'🐼',n:'הפנדה פיפ',d:'משחקים ושאלות קלות',hi:"Hello Ella! I am Pip the panda. What is your favorite animal?",he:'שלום אלה! אני הפנדה פיפ. מה החיה הכי אהובה עלייך?'}];
function eChatHome(){
 eStop();document.onkeydown=null;
 view(`<div class="top"><button id="back">⬅ לאנגלית</button><h1>💬 Let's talk!</h1><span></span></div>
 <div class="card rule">עם מי מדברים באנגלית?<br><small>לוחצים על 🎤 ומדברים, או כותבים. ליד כל תשובה יש 🔊 לשמוע ו"עברית" לתרגום</small></div>
 <div class="map">${EN_P.map((c,i)=>`<button class="st" data-i="${i}"><span class="ic">${c.a}</span><b>${c.n}</b><small>${c.d}</small></button>`).join('')}</div>`);
 on('#back',eHome);on('.st',e=>eChat(EN_P[+e.dataset.i]))}

function eChat(c){
 const hist=chatLoad(c.k);
 let busy=false;
 view(`<div class="top"><button id="back">⬅ דמויות</button><h2>${c.a} ${c.n}</h2><button id="clr" aria-label="שיחה חדשה">🧹</button></div>
 <div class="chat" id="log"></div><div class="msg" id="msg"></div>
 <div class="cin">${E_SR?'<button class="main mic" id="emic" aria-label="לדבר">🎤</button>':''}<textarea id="ans" rows="2" dir="ltr" maxlength="${CHAT_MAX}" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" placeholder="Say it or write it in English..."></textarea><button class="main" id="send">שליחה</button></div>`);
 const log=$('#log'),box=$('#ans'),say=m=>$('#msg').textContent=m;
 const bubble=(who,html)=>{const d=document.createElement('div');d.className='bb '+who;d.innerHTML=html;log.appendChild(d);d.scrollIntoView({block:'end'});return d};
 const botB=(text,he)=>{
  const el=bubble('bot',`<span class="en">${esc(text)}</span><div class="er">${eSnd(text)}${he?'<button class="trb">עברית</button>':''}</div>${he?`<p class="he" hidden>${esc(he)}</p>`:''}`);
  eWireSnd(el);const t=el.querySelector('.trb');if(t)t.onclick=()=>{const p=el.querySelector('.he');p.hidden=!p.hidden};return el};
 /* "you can also say": hear it, and say it aloud if she likes; never blocks the chat */
 function better(after,b){
  const el=document.createElement('div');el.className='fx';after.after(el);
  el.innerHTML=`<div class="card fxc"><p>💡 אפשר להגיד גם כך:</p><p class="ebt en">${esc(b)}</p><div class="row">${eSnd(b)}${E_SR?'<button class="main sayb">🎤 להגיד בקול</button>':''}</div><p class="heard"></p></div>`;
  eWireSnd(el);
  const sb=el.querySelector('.sayb');
  if(sb)sb.onclick=async()=>{
   if(eRecog){try{eRecog.stop()}catch(e){}return}
   if(!navigator.onLine)return say(E_ERR.network);
   sb.classList.add('on');sb.textContent='👂 מקשיבה...';
   const r=await eListen();if(!el.isConnected)return;
   sb.classList.remove('on');sb.textContent='🎤 להגיד בקול';
   const out=el.querySelector('.heard');
   if(r.err){out.textContent=E_ERR[r.err]||'';return}
   const x=eBest(b,r.alts);
   if(x.r>=.75){beep(true);out.textContent='👏 מצוין! בדיוק ככה';sb.remove();const d=new Date().toLocaleDateString('sv'),day=S.days[d]=S.days[d]||[0,0];day[0]++;day[1]++;save()}
   else{beep(false);out.innerHTML=`שמעתי: <span class="en">${esc(x.heard)}</span>. נסי שוב`}}}
 if(!hist.length||hist[0].who!=='bot')botB(c.hi,c.he);
 hist.forEach(t=>{if(t.who==='bot')botB(t.text,typeof t.he==='string'?t.he:'');else{const k=bubble('kid',`<span class="en">${esc(t.text)}</span>`);if(typeof t.better==='string'&&t.better)better(k,t.better)}});
 if(!hist.length)eAuto(c.hi);
 const state=()=>{const off=!navigator.onLine;$('#send').disabled=off||busy;const m=$('#emic');if(m)m.disabled=off||busy;say(off?CHAT_ERR.offline:'')};
 const net=()=>{if(!log.isConnected){removeEventListener('online',net);removeEventListener('offline',net);return}state()};
 addEventListener('online',net);addEventListener('offline',net);
 on('#back',()=>{removeEventListener('online',net);removeEventListener('offline',net);eChatHome()});
 on('#clr',()=>{if(confirm('להתחיל שיחה חדשה?')){chatStore(c.k,[]);eStop();eChat(c)}});
 on('#emic',async btn=>{
  if(eRecog){try{eRecog.stop()}catch(e){}return}
  if(busy||!navigator.onLine)return state();
  btn.classList.add('on');btn.textContent='👂';say('מקשיבה... אומרים באנגלית');
  const r=await eListen();if(!btn.isConnected)return;
  btn.classList.remove('on');btn.textContent='🎤';say('');
  if(r.err){const m=E_ERR[r.err];say(m===undefined?'משהו השתבש. נסי שוב':m);return}
  box.value=r.alts[0].slice(0,CHAT_MAX);say('אפשר לתקן, ואז ללחוץ על "שליחה"');$('#send').focus()});

 async function send(){
  const text=box.value.trim().slice(0,CHAT_MAX);
  if(!text||busy)return;
  if(!navigator.onLine)return state();
  const token=typeof getCode==='function'?getCode():'';
  if(!token){say(CHAT_ERR.forbidden);return}
  busy=true;state();eStop();
  const kidEl=bubble('kid',`<span class="en">${esc(text)}</span>`),wait=bubble('bot','<span class="dots">...</span>');
  box.value='';
  let r=null,err='';
  try{
   const res=await fetch(CHAT_URL,{method:'POST',headers:{apikey:CLOUD_KEY,'Content-Type':'application/json'},
    body:JSON.stringify({token,child:CHILD,persona:c.k,history:hist.slice(-12).map(t=>({who:t.who,text:t.text})),text})});
   r=await res.json().catch(()=>null);
   if(!res.ok||!r||!r.ok)err=(r&&r.error)||'failed'}
  catch(e){err=navigator.onLine?'failed':'offline'}
  busy=false;
  if(!log.isConnected)return;
  if(err){kidEl.remove();wait.remove();box.value=text;say(CHAT_ERR[err]||'משהו השתבש. נסי לשלוח שוב');state();return}
  const reply=String(r.reply||''),he=typeof r.he==='string'?r.he:'',bt=typeof r.better==='string'?r.better.trim():'';
  wait.remove();botB(reply,he);
  hist.push({who:'kid',text,better:bt},{who:'bot',text:reply,he});chatStore(c.k,hist);
  /* the day and skill counts: right when nothing needed saying better */
  eRec(null,'talk',!bt,null,null);
  if(bt)better(kidEl,bt);else beep(true);
  eAuto(reply);state()}
 on('#send',send);
 box.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();send()}};
 state()}

/* ---------- for the parents ---------- */
const eHard=()=>Object.entries(S.en.bad).filter(([,v])=>v>0).sort((a,b)=>b[1]-a[1]);
function enReport(){
 const d=S.en,hard=eHard().slice(0,12);
 const sk=Object.entries(E_SKILL).filter(([k])=>d.sk[k]&&d.sk[k][0]).map(([k,n])=>`<p>${n}: ${Math.round(d.sk[k][1]/d.sk[k][0]*100)}% ${k==='talk'?'בלי תיקון':'בניסיון ראשון'} (${d.sk[k][0]})</p>`).join('');
 return `<div class="card"><h2>${EJ.title}</h2>${E_SR?'':'<p>⚠️ בדפדפן הזה אין זיהוי דיבור: הדיבור נבדק על ידה ("אמרתי")</p>'}<h2>לפי סוג</h2>${sk||'<p>עוד אין נתונים</p>'}
 ${hard.length?`<h2>מילים לחזק</h2><p class="en">${hard.map(([w,v])=>`${esc(w)} (${v})`).join(' · ')}</p>`:''}</div>`}
/* for the family dashboard (sync.js) */
function enSnap(){
 const d=S.en;
 return{group:{g:EJ.title,st:EJ.st.map((s,i)=>{const r=d.stats[i];return{l:s.p+': '+s.d,s:d.passed[i]||0,p:r&&r[0]?Math.round(r[1]/r[0]*100):null}})},
  weak:[...Object.entries(d.sk).filter(([,v])=>v[0]>=5&&v[1]/v[0]<.7).map(([k,v])=>({t:EJ.title+': '+(E_SKILL[k]||k),n:Math.round(v[1]/v[0]*100)+'% נכון'})),
   ...eHard().slice(0,5).map(([w,v])=>({t:EJ.title+': '+w,n:'טעויות: '+v}))]}}
