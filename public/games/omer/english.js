'use strict';
/* ---------- English: letters and first words (OurTrip decision 97) ----------
   Omer does not read English yet and the game has no sound (Hadar 08/12/2026), so every
   letter and word comes with how it sounds, written in Hebrew with niqqud: A = אַ, apple = אֶפֶּל.
   These show every mark, also ones not ticked in /learning (decision 88 is for the reading game).
   Eight stations, each opens after the one before: three of letters (the letter's sound and a
   word that starts with it), capital and small letters, then four of words with a picture.
   Each station first shows its letters or words on one board, then 10 questions;
   7 right on the first try pass it. Missed letters and words come first next time.
   Progress: S.en = {passed, st: [answers, right] per station, bad: misses per letter / word}.
   this file only declares: it runs before the main script sets up S, view, on, beep etc. */

/* letter | its sound | a word with it | the word's sound | picture | nb = the word does not start with it */
const EN_L=`A|אַ|apple|אֶפֶּל|🍎
B|בְּ|ball|בּוֹל|⚽
C|קְ|cat|קֶט|🐈
D|דְּ|dog|דּוֹג|🐕
E|אֶ|egg|אֶג|🥚
F|פְ|fish|פִישׁ|🐟
G|גְּ|goat|גּוֹט|🐐
H|הְ|hat|הֶט|🎩
I|אִ|insect|אִינְסֶקְט|🐛
J|ג׳|juice|ג׳וּס|🧃
K|קְ|kite|קַייט|🪁
L|לְ|lion|לַיְאוֹן|🦁
M|מְ|moon|מוּן|🌙
N|נְ|nose|נוֹז|👃
O|אוֹ|octopus|אוֹקְטוֹפּוּס|🐙
P|פְּ|pig|פִּיג|🐖
Q|קְו|queen|קְוִין|👸
R|רְ|rabbit|רֶבִּיט|🐇
S|סְ|sun|סַן|☀️
T|טְ|tree|טְרִי|🌳
U|אַ|umbrella|אַמְבְּרֶלָה|☂️
V|וְ|van|וֶן|🚐
W|וו|watermelon|ווֹטֶרְמֶלוֹן|🍉
X|קְס|fox|פוֹקְס|🦊|nb
Y|יְ|yo-yo|יוֹ-יוֹ|🪀
Z|זְ|zebra|זִיבְּרָה|🦓`.split('\n').map(r=>{const [L,s,w,h,p,nb]=r.split('|');return{L,s,w,h,p,nb:!!nb}});
/* letters with the same sound never meet in one question (cat could be C or K) */
const EN_SAME={C:'k',K:'k',A:'a',U:'a',V:'v',W:'v'};
const enSnd=x=>EN_SAME[x.L]||x.L;
/* small letters that look alike come first as wrong options */
const EN_LOOK={b:'dpq',d:'bpq',p:'bdq',q:'bdp',m:'nw',n:'mhu',u:'nv',w:'mv',i:'jl',j:'i',l:'it',h:'n',f:'t',t:'f'};

/* first words: english | its sound | picture */
const enWords=t=>t.split('|').map(x=>x.trim().split(' ')).map(([w,h,p])=>({w,h,p}));
const EN_W={
 animals:enWords(`cat קֶט 🐈|dog דּוֹג 🐕|fish פִישׁ 🐟|bird בֶּרְד 🐦|lion לַיְאוֹן 🦁|cow קָאוּ 🐄|horse הוֹרְס 🐎|duck דַּק 🦆|
  pig פִּיג 🐖|monkey מַנְקִי 🐒|elephant אֶלֶפַנְט 🐘|frog פְרוֹג 🐸|bear בֶּר 🐻|snake סְנֵייק 🐍|mouse מָאוּס 🐭|sheep שִׁיפּ 🐑`),
 colors:enWords(`red רֶד 🔴|blue בְּלוּ 🔵|green גְּרִין 🟢|yellow יֶלוֹ 🟡|orange אוֹרֶנְג׳ 🟠|purple פֶּרְפֶּל 🟣|
  black בְּלֶק ⚫|white וַויְט ⚪|brown בְּרָאוּן 🟤`),
 numbers:enWords(`one וָואן 1️⃣|two טוּ 2️⃣|three ת׳רִי 3️⃣|four פוֹר 4️⃣|five פַייב 5️⃣|six סִיקְס 6️⃣|seven סֶבֶן 7️⃣|
  eight אֵייט 8️⃣|nine נַיין 9️⃣|ten טֶן 🔟`),
 body:enWords(`mom מָאם 👩|dad דֶּד 👨|baby בֵּייבִּי 👶|boy בּוֹי 👦|girl גֶּרְל 👧|grandma גְּרֶנְדְמָה 👵|grandpa גְּרֶנְדְפָּה 👴|
  hand הֶנְד ✋|eye אַיי 👁️|ear אִיר 👂|nose נוֹז 👃|mouth מָאוּת׳ 👄|foot פוּט 🦶|leg לֶג 🦵|tooth טוּת׳ 🦷|hair הֵר 💇`)};

/* new stations go at the end: saved progress is stored by position.
   k: L = letters (from..to), C = capital and small, W = words of one set */
const EN=[
 {p:'לונדון',a:'🦡',h:'אותיות A-I',k:'L',from:0,to:9,e:'A B C'},
 {p:'סקוטלנד',a:'🐂',h:'אותיות J-R',k:'L',from:9,to:18,e:'J K L'},
 {p:'אירלנד',a:'🐏',h:'אותיות S-Z',k:'L',from:18,to:26,e:'S T U'},
 {p:'קנדה',a:'🦫',h:'אות גדולה ואות קטנה',k:'C',e:'A a'},
 {p:'ניו יורק',a:'🦝',h:'מילים: חיות',k:'W',set:'animals',e:'cat'},
 {p:'אוסטרליה',a:'🦘',h:'מילים: צבעים',k:'W',set:'colors',e:'red'},
 {p:'ניו זילנד',a:'🐑',h:'מילים: מספרים 1-10',k:'W',set:'numbers',e:'one'},
 {p:'דרום אפריקה',a:'🦓',h:'מילים: משפחה וגוף',k:'W',set:'body',e:'mom'}];
const EN_N=10,EN_PASS=7;
function enS(){
 if(!S.en||typeof S.en!=='object'||Array.isArray(S.en))S.en={};
 for(const k of ['passed','st','bad'])if(!S.en[k]||typeof S.en[k]!=='object'||Array.isArray(S.en[k]))S.en[k]={};
 return S.en}
const enItems=i=>{const s=EN[i];return s.k==='W'?EN_W[s.set]:s.k==='L'?EN_L.slice(s.from,s.to):EN_L};
const enKey=(s,x)=>s.k==='W'?'W:'+x.w:'L:'+x.L;
const enOpen=i=>ALL_OPEN||i===0||!!enS().passed[i]||!!enS().passed[i-1];

/* how it looks: english left to right, the sound in Hebrew */
const enT=(t,c='')=>`<span class="ltr en ${c}">${esc(t)}</span>`;
const enH=(t,c='')=>`<span class="prn enh ${c}">${t}</span>`;
const enAa=x=>x.L+' '+x.L.toLowerCase();
/* the word with its letter marked: apple, fox */
function enMark(w,L){
 const i=w.indexOf(L.toLowerCase());
 return i<0?enT(w):`<span class="ltr en">${esc(w.slice(0,i))}<u>${esc(w[i])}</u>${esc(w.slice(i+1))}</span>`}
const esc=t=>String(t).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

/* the board before the questions: every letter or word of the station */
function enTile(s,x){
 if(s.k==='W')return `<div><span class="pic">${x.p}</span>${enT(x.w,'b')}${enH(x.h)}</div>`;
 if(s.k==='C')return `<div>${enT(enAa(x),'b')}</div>`;
 return `<div>${enT(enAa(x),'b')}${enH(x.s,'b')}<span class="pic">${x.p}</span>${enMark(x.w,x.L)}${enH(x.h)}</div>`}
function enHome(){
 const E=enS(),nextI=EN.findIndex((s,i)=>!E.passed[i]&&enOpen(i));
 view(`<div class="top enhome"><button class="icon" id="hub" aria-label="הביתה">🏠</button><h1>🇬🇧 ${enT('ABC')}</h1><span></span></div>
 <div class="map">${EN.map((s,i)=>`<button class="st ${i===nextI?'next':''}" data-i="${i}" ${enOpen(i)?'':'disabled'}><span class="ic">${enOpen(i)?s.a:'🔒'}</span><span class="sample">${enT(s.e)}</span><span>${E.passed[i]?'⭐'.repeat(E.passed[i]):'&nbsp;'}</span></button>`).join('')}</div>`);
 on('.st',e=>enLearn(+e.dataset.i));on('#hub',home)}
function enLearn(i){
 if(!enOpen(i))return enHome();
 const s=EN[i];
 view(`<div class="top hdr"><button class="icon" id="back" aria-label="למפה">🗺️</button><span class="ic">${s.a}</span><span></span></div>
 <div class="card"><div class="lrn ${s.k==='C'?'aa':''}">${enItems(i).map(x=>enTile(s,x)).join('')}</div>
 <div class="row"><button class="main icon" id="go" aria-label="להתחיל">▶️</button></div></div>`);
 on('#back',enHome);on('#go',()=>enPlay(i))}

/* n wrong options: other items, none sounding like the right one or like each other */
function enOthers(pool,x,n,same,ok=()=>true,first=[]){
 const seen=new Set([same(x)]),out=[];
 for(const y of [...first,...shuffle(pool.slice()),...shuffle(EN_L.slice())]){
  if(out.length>=n)break;
  if(y===x||!ok(y)||seen.has(same(y)))continue;
  seen.add(same(y));out.push(y)}
 return out}
/* the question kinds:
   lp letter -> picture, pl picture and its sound -> letter, sl sound -> letter,
   ul capital -> small, lu small -> capital, wp word -> picture, pw picture -> word */
function enKinds(s,x){return s.k==='W'?['wp','pw']:s.k==='C'?['ul','lu']:x.nb?['sl']:['lp','pl','sl']}
function enQ(s,x,kind,pool){
 const key=enKey(s,x);
 const after=s.k==='W'?`${x.p} ${enT(x.w,'b')} ${enH(x.h)}`
  :s.k==='C'?enT(enAa(x),'b')
  :`${enT(enAa(x),'b')} ${enH(x.s,'b')} ${x.p} ${enMark(x.w,x.L)} ${enH(x.h)}`;
 const q=(show,opts,good,cls='')=>({key,show,opts:shuffle(opts),good,after,cls});
 if(kind==='lp'){const o=enOthers(pool,x,3,enSnd,y=>!y.nb);return q(`<div class="q">${enT(enAa(x))}</div>`,[x,...o].map(y=>y.p),x.p)}
 if(kind==='pl'){const o=enOthers(pool,x,3,enSnd);return q(`<div class="big">${x.p}</div><div>${enH(x.h,'b')}</div>`,[x,...o].map(enAa),enAa(x),'wd')}
 if(kind==='sl'){const o=enOthers(pool,x,3,enSnd,y=>y.s!==x.s);return q(`<div class="q">${enH(x.s)}</div>`,[x,...o].map(enAa),enAa(x),'wd')}
 if(kind==='ul'||kind==='lu'){
  const lk=x.L.toLowerCase(),look=shuffle(EN_L.filter(y=>(EN_LOOK[lk]||'').includes(y.L.toLowerCase())));
  const o=enOthers(pool,x,3,y=>y.L,undefined,look);
  return kind==='ul'?q(`<div class="q">${enT(x.L)}</div>`,[x,...o].map(y=>y.L.toLowerCase()),lk,'wd')
   :q(`<div class="q">${enT(lk)}</div>`,[x,...o].map(y=>y.L),x.L,'wd')}
 const o=enOthers(pool,x,3,y=>y.w||y.L,y=>!!y.w);
 if(kind==='wp')return q(`<div class="q">${enT(x.w)}</div><div>${enH(x.h,'b')}</div>`,[x,...o].map(y=>y.p),x.p);
 return q(`<div class="big">${x.p}</div>`,[x,...o].map(y=>y.w),x.w,'wd')}
/* one round: the ones he missed most come first, then the rest in a random order */
function enRound(i){
 const s=EN[i],E=enS(),pool=enItems(i),miss=x=>E.bad[enKey(s,x)]||0;
 const order=shuffle(pool.slice()).sort((a,b)=>miss(b)-miss(a)),out=[],used=new Map();
 for(let n=0;n<EN_N;n++){
  const x=order[n%order.length],kinds=enKinds(s,x),before=used.get(x)||[];
  const left=kinds.filter(k=>!before.includes(k)),kind=(left.length?left:kinds)[rnd((left.length?left:kinds).length)];
  used.set(x,[...before,kind]);out.push(enQ(s,x,kind,pool))}
 return shuffle(out)}
function enPlay(i){
 if(!enOpen(i))return enHome();
 const s=EN[i],E=enS(),qs=enRound(i),total=qs.length,stat=E.st[i]=E.st[i]||[0,0];
 let n=0,firstOk=0,tried,locked,won=[];
 view(`<div class="top hdr"><button class="icon" id="back" aria-label="למפה">🗺️</button><span class="ic">${s.a}</span><div id="info" class="steps"></div></div>
 <div class="card rd"><div class="msg" id="msg"></div><div id="body"></div></div>`);
 on('#back',enHome);
 const root=$('#body'),say=m=>$('#msg').textContent=m,info=t=>$('#info').textContent=t;
 function question(){
  if(n>=total)return finish();
  const q=qs[n];
  tried=false;locked=false;info('●'.repeat(n)+'○'.repeat(total-n));say('');
  root.innerHTML=`<div class="enq">${q.show}</div><div class="pics ${q.cls}">${q.opts.map((o,j)=>`<button data-o="${j}">${q.cls?enT(o):o}</button>`).join('')}</div><div class="enaf" id="af"></div>`;
  on('.pics button',e=>{
   if(locked||e.classList.contains('no'))return;
   const d=new Date().toLocaleDateString('sv'),day=S.days[d]=S.days[d]||[0,0];
   if(q.opts[+e.dataset.o]!==q.good){
    if(!tried){tried=true;day[0]++;stat[0]++;E.bad[q.key]=(E.bad[q.key]||0)+1}
    e.classList.add('no');beep(false);say('🤔');save();return}
   locked=true;e.classList.add('yes');beep(true);
   let m=['🎉','⭐','🙌','💫'][rnd(4)];
   if(!tried){day[0]++;day[1]++;stat[0]++;stat[1]++;firstOk++;S.correct++;
    if(S.correct%EVERY===0&&S.correct/EVERY<=BONUS.length){const x=BONUS[S.correct/EVERY-1];won.push(x);m=`🎁 ${x} 🎁`}}
   save();say(m);$('#af').innerHTML=q.after;
   n++;setTimeout(()=>{if(root.isConnected)question()},1800)})}
 function finish(){
  const stars=firstOk>=total-1?3:firstOk>=total-2?2:firstOk>=EN_PASS?1:0;
  if(stars)E.passed[i]=Math.max(stars,E.passed[i]||0);save();
  view(`<div class="card"><div class="big">${stars?s.a:'🧭'}</div><h1>${stars?'⭐'.repeat(stars):'💪 🔁'}</h1><div class="steps">${'✅'.repeat(firstOk)}${'⬜'.repeat(total-firstOk)}</div>
  ${won.length?`<h1>🎁 ${won.join(' ')}</h1>`:''}<div class="row"><button class="icon" id="again" aria-label="עוד סיבוב">🔁</button><button class="main icon" id="map" aria-label="למפה">🗺️</button></div></div>`);
  on('#again',()=>enLearn(i));on('#map',enHome)}
 question()}

/* the letters and words he misses most: for the parents' screen and the snapshot */
function enWeak(n){
 return Object.entries(enS().bad).filter(([,v])=>v>0).sort((a,b)=>b[1]-a[1]).slice(0,n).map(([k,v])=>({t:k.slice(2),n:v}))}
function enGroup(){
 const E=enS();
 return{g:'אנגלית',st:EN.map((s,i)=>{const x=E.st[i]||[0,0];return{l:s.h,s:E.passed[i]||0,p:x[0]?Math.round(x[1]/x[0]*100):null}})}}
function enReport(){
 const E=enS();
 const rows=EN.map((s,i)=>{const x=E.st[i]||[0,0],pc=x[0]?Math.round(x[1]/x[0]*100):null;
  return `<tr class="${pc===null?'c0':pc>=85?'c3':pc>=60?'c2':'c1'}"><td>${E.passed[i]?'⭐'.repeat(E.passed[i]):''}</td><td>${pc===null?'-':pc+'%'}</td><td dir="rtl">${s.h}</td></tr>`}).join('');
 const w=enWeak(10);
 return `<div class="card"><h2>אנגלית</h2><table class="skills">${rows}</table>
 <p>נכון בניסיון ראשון. תחנה עוברת עם ${EN_PASS} מתוך ${EN_N}, ואז נפתחת הבאה. ההגייה כתובה בעברית מנוקדת (בלי קול)</p>
 <p>לחזק: ${w.length?w.map(x=>`${enT(x.t)} (${x.n})`).join(' · '):'אין כרגע'}</p></div>`}
