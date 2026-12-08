'use strict';
/* ---------- the spelling chat (OurTrip decision 96) ----------
   Ella picks a character and chats freely. After each message the words she misspelled are
   marked in red; tapping one shows the right spelling and the rule, then she writes it from
   memory. The next message waits until every marked word is written right; the character's
   answer does not wait. The answer and the marks come from OurTrip's kid-chat function, with
   the kid's game token (sync.js getCode); it needs the network, so offline the screen says so.
   The words she missed go to S.sp.bad, and come back first in the spelling stations.
   The conversation itself stays on the device (the last 40 turns per character); the
   parents read the transcripts in /learning.
   this file only declares: it runs after the main script has set up S, view, on, esc etc. */
const CHAT_URL='https://xeqfcrxrpfjlqhkijrwd.supabase.co/functions/v1/kid-chat';
const CHAT_P=[
 {k:'camel',a:'🐫',n:'גמל המסע',d:'מדבר על הטיול, מקומות וחיות',hi:'שלום אלה! אני גמל המסע. איפה היית היום, ומה ראית שם?'},
 {k:'owl',a:'🦉',n:'ינשוף חכם',d:'חידות ועובדות מפתיעות',hi:'הוּ הוּ, שלום אלה! אני הינשוף. רוצה לשמוע חידה, או שיש לך שאלה בשבילי?'},
 {k:'dolphin',a:'🐬',n:'דולפין שובב',d:'בדיחות ומשחקי מילים',hi:'שלום אלה! אני הדולפין השובב. רוצה לשמוע בדיחה? או שאת מספרת לי אחת?'},
 {k:'unicorn',a:'🦄',n:'חד קרן מספר סיפורים',d:'בונים סיפור ביחד',hi:'שלום אלה! אני חד הקרן. בואי נמציא סיפור ביחד. על מי הסיפור שלנו?'}];
const CHAT_KEEP=40,CHAT_MAX=400;
const chatKey=p=>CHILD+':chat:'+p;
function chatLoad(p){try{const h=JSON.parse(localStorage.getItem(chatKey(p))||'[]');return Array.isArray(h)?h.filter(t=>t&&(t.who==='kid'||t.who==='bot')&&typeof t.text==='string'):[]}catch(e){return[]}}
function chatStore(p,h){try{localStorage.setItem(chatKey(p),JSON.stringify(h.slice(-CHAT_KEEP)))}catch(e){}}
const CHAT_ERR={
 ai_daily_limit:'להיום סיימנו לדבר. נדבר שוב מחר! 🌙',
 ai_budget:'הצ׳אט נח עכשיו. אפשר לבקש מאמא או מאבא לבדוק',
 forbidden:'כדי לדבר צריך לפתוח את המשחק מ-OurTrip',
 offline:'אין אינטרנט כרגע. הצ׳אט יחזור כשיהיה חיבור 📶'};

function cHome(){
 document.onkeydown=null;
 view(`<div class="top"><button id="back">⬅ לכתיב</button><h1>💬 צ׳אט</h1><span></span></div>
 <div class="card rule">עם מי מדברים היום?<br><small>מילים שלא כתובות נכון יסומנו באדום, ואז תתקני אותן</small></div>
 <div class="map">${CHAT_P.map((c,i)=>`<button class="st" data-i="${i}"><span class="ic">${c.a}</span><b>${c.n}</b><small>${c.d}</small></button>`).join('')}</div>`);
 on('#back',sHome);on('.st',e=>cChat(CHAT_P[+e.dataset.i]))}

/* her message with the misspelled words marked; f: [{wrong,right,why,done}] */
function chatKid(text,f){
 return esc(text).split(/(\s+)/).map(part=>{
  const bare=part.replace(/[֑-ׇ]/g,'').replace(/[^א-ת]/g,'');
  const i=f?f.findIndex(x=>x.wrong===bare):-1;
  return i<0?part:`<span class="cw ${f[i].done?'ok':'err'}" data-f="${i}">${part}</span>`}).join('')}

function cChat(c){
 const hist=chatLoad(c.k);
 let pend=null,busy=false;      /* pend: the fixes of her last message, until all are written right */
 view(`<div class="top"><button id="back">⬅ דמויות</button><h2>${c.a} ${c.n}</h2><button id="clr" aria-label="שיחה חדשה">🧹</button></div>
 <div class="chat" id="log"></div><div class="msg" id="msg"></div>
 <div class="cin"><textarea id="ans" rows="2" dir="rtl" maxlength="${CHAT_MAX}" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" placeholder="כתבי כאן..."></textarea><button class="main" id="send">שליחה</button></div>`);
 const log=$('#log'),box=$('#ans'),say=m=>$('#msg').textContent=m;
 const bubble=(who,html)=>{const d=document.createElement('div');d.className='bb '+who;d.innerHTML=html;log.appendChild(d);d.scrollIntoView({block:'end'});return d};
 bubble('bot',esc(c.hi));
 hist.forEach(t=>bubble(t.who,esc(t.text)));
 const state=()=>{
  const off=!navigator.onLine,left=pend?pend.filter(x=>!x.done).length:0;
  $('#send').disabled=off||busy||left>0;
  say(off?CHAT_ERR.offline:left?`✏️ תקני קודם ${left===1?'את המילה המסומנת':`את ${left} המילים המסומנות`}`:'')};
 const net=()=>{if(!log.isConnected){removeEventListener('online',net);removeEventListener('offline',net);return}state()};
 addEventListener('online',net);addEventListener('offline',net);
 on('#back',()=>{removeEventListener('online',net);removeEventListener('offline',net);cHome()});
 on('#clr',()=>{if(confirm('להתחיל שיחה חדשה?')){chatStore(c.k,[]);cChat(c)}});

 /* the fix cards under her message: tap a word, see it, write it from memory */
 function fixes(kidEl,text){
  const area=document.createElement('div');area.className='fx';kidEl.after(area);
  const paint=()=>{kidEl.innerHTML=chatKid(text,pend);
   kidEl.querySelectorAll('.cw.err').forEach(s=>s.onclick=()=>open(+s.dataset.f));
   area.innerHTML=pend.map((x,i)=>x.done?`<p class="fxok">✅ ${esc(x.right)}</p>`:`<button class="fxw" data-i="${i}">✏️ <s>${esc(x.wrong)}</s> - איך כותבים?</button>`).join('');
   area.querySelectorAll('.fxw').forEach(b=>b.onclick=()=>open(+b.dataset.i));state()};
  function open(i){
   const x=pend[i];
   area.innerHTML=`<div class="card fxc"><p class="spw">${esc(x.right)}</p>${x.why?`<p class="tip">💡 ${esc(x.why)}</p>`:''}<div class="row"><button class="main" id="mem">זכרתי, לכתוב</button></div></div>`;
   on('#mem',()=>{
    area.innerHTML=`<div class="card fxc"><p class="qq">כתבי את המילה:</p><input id="fxi" dir="rtl" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false"><div class="row"><button id="peek">להציץ</button><button class="main" id="ok">בדיקה</button></div></div>`;
    const inp=$('#fxi');inp.focus();
    const check=()=>{
     if(inp.value.trim().replace(/[֑-ׇ]/g,'')===x.right){x.done=true;beep(true);paint()}
     else{beep(false);inp.classList.add('no');setTimeout(()=>inp.classList.remove('no'),400)}};
    on('#ok',check);inp.onkeydown=e=>{if(e.key==='Enter')check()};on('#peek',()=>open(i))})}
  paint()}

 async function send(){
  const text=box.value.trim().slice(0,CHAT_MAX);
  if(!text||busy||(pend&&pend.some(x=>!x.done)))return;
  if(!navigator.onLine)return state();
  const token=typeof getCode==='function'?getCode():'';
  if(!token){say(CHAT_ERR.forbidden);return}
  busy=true;state();
  const kidEl=bubble('kid',esc(text)),wait=bubble('bot','<span class="dots">...</span>');
  box.value='';
  let r=null,err='';
  try{
   const res=await fetch(CHAT_URL,{method:'POST',headers:{apikey:CLOUD_KEY,'Content-Type':'application/json'},
    body:JSON.stringify({token,child:CHILD,persona:c.k,history:hist.slice(-12),text})});
   r=await res.json().catch(()=>null);
   if(!res.ok||!r||!r.ok)err=(r&&r.error)||'failed'}
  catch(e){err=navigator.onLine?'failed':'offline'}
  busy=false;
  if(!log.isConnected)return;
  if(err){kidEl.remove();wait.remove();box.value=text;say(CHAT_ERR[err]||'משהו השתבש. נסי לשלוח שוב');$('#send').disabled=!navigator.onLine;return}
  wait.innerHTML=esc(r.reply);
  hist.push({who:'kid',text},{who:'bot',text:r.reply});chatStore(c.k,hist);
  /* the day and skill counts, like an answer in the stations: right when nothing was marked */
  const f=Array.isArray(r.fixes)?r.fixes.filter(x=>x&&typeof x.wrong==='string'&&typeof x.right==='string'):[];
  const d=new Date().toLocaleDateString('sv'),day=S.days[d]=S.days[d]||[0,0],sk=S.sp.sk.chat=S.sp.sk.chat||[0,0];
  day[0]++;sk[0]++;
  if(!f.length){day[1]++;sk[1]++;reward()}
  f.forEach(x=>{S.sp.bad[x.right]=(S.sp.bad[x.right]||0)+1});
  save();
  if(f.length){pend=f.map(x=>({wrong:x.wrong,right:x.right,why:typeof x.why==='string'?x.why:'',done:false}));fixes(kidEl,text)}
  else{pend=null;beep(true)}
  state();wait.scrollIntoView({block:'end'})}
 on('#send',send);
 box.onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey){e.preventDefault();send()}};
 state()}
