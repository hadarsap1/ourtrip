const CHILD='omer';
function snapshot(){
 const weak=Object.entries(S.facts).filter(([,f])=>f.bad&&f.box<3).sort((x,y)=>x[1].box-y[1].box||y[1].bad-x[1].bad).slice(0,8).map(([k,f])=>({t:pretty(k).replace('_','?'),n:'טעויות: '+f.bad})).concat(enWeak(4).map(x=>({t:x.t,n:'אנגלית, טעויות: '+x.n})));
 return{note:S.recent.length?'הצלחה בניסיון ראשון ב-'+S.recent.length+' התשובות האחרונות: '+Math.round(recentRate()*100)+'%':'',
  groups:[{g:'חיבור וחיסור',st:ST.map((s,i)=>{const l=S.skill[s.t]||[];return{l:s.h,s:S.passed[i]||0,p:l.length?Math.round(l.reduce((a,b)=>a+b,0)/l.length*100):null}})},
   {g:'קריאה',st:[...byRank(0),...byRank(1)].filter(shown).map(i=>{const x=S.rd.st[i]||[0,0];return{l:RD_NAME(i),s:S.rd.passed[i]||0,p:x[0]?Math.round(x[1]/x[0]*100):null}})},enGroup()],
  weak,books:typeof bookSnapshots==='function'?bookSnapshots():[]}}
/* progress sync to the family dashboard. Works offline: the service worker keeps the
   last copy that did not go out and sends it when the connection is back, also after
   the game was closed (sw.js, background sync) */
const CLOUD='https://xeqfcrxrpfjlqhkijrwd.supabase.co/rest/v1/rpc/kids_push';
const CLOUD_KEY='sb_publishable_fDAeTlwSdykmelbDpZg3rQ_dE43-Vr5';
/* the key carries the kid: both games share OurTrip's address (decision 90) */
const CODE=CHILD+':sync-token';
const today=()=>new Date().toLocaleDateString('sv');
const getCode=()=>{try{return localStorage.getItem(CODE)||''}catch(e){return''}};
let sent='',lastInput=0,syncState='',sending=false;
/* practice time: counts only while an exercise screen is open and was touched in the last minute */
['pointerdown','keydown'].forEach(t=>addEventListener(t,()=>lastInput=Date.now(),true));
setInterval(()=>{if(document.visibilityState==='visible'&&document.querySelector('.pad,.rd')&&Date.now()-lastInput<60000){S.time=S.time||{};S.time[today()]=(S.time[today()]||0)+5;save()}},5000);
function payload(){
 const t=S.time||{},dates=[...new Set([...Object.keys(S.days),...Object.keys(t)])].sort().slice(-400);
 return{days:dates.map(d=>({d,a:(S.days[d]||[0,0])[0],c:(S.days[d]||[0,0])[1],s:t[d]||0})),...snapshot()}}
const syncBody=()=>{const code=getCode();return code?JSON.stringify({p_code:code,p_child:CHILD,p_payload:payload()}):''};
function syncShow(t){syncState=t;const el=document.querySelector('#syncst');if(el)el.textContent=t}
/* the service worker outlives the page: Android freezes a hidden page and its fetch with it */
function syncHandOff(b){try{const w=navigator.serviceWorker&&navigator.serviceWorker.controller;if(w)w.postMessage({kidsPush:b})}catch(e){}}
async function sync(force){
 const b=syncBody();if(!b||sending||(!force&&b===sent))return;
 if(!navigator.onLine){syncHandOff(b);syncShow('⏳ אין חיבור. יישלח לבד כשתחזור הרשת');return}
 sending=true;
 const ctl=new AbortController(),stop=setTimeout(()=>ctl.abort(),15000);
 try{
  const r=await fetch(CLOUD,{method:'POST',headers:{apikey:CLOUD_KEY,'Content-Type':'application/json'},body:b,signal:ctl.signal});
  if(r.ok){sent=b;syncShow('✅ סונכרן ב-'+new Date().toLocaleTimeString('he-IL',{hour:'2-digit',minute:'2-digit'}))}
  else if(r.status===401||r.status===403)syncShow('❌ החיבור לא תקף. לפתוח שוב מהאריח ב-OurTrip');
  else{syncHandOff(b);syncShow('❌ הסנכרון נכשל ('+r.status+'), ננסה שוב')}
 }catch(e){syncHandOff(b);syncShow('⏳ אין חיבור. יישלח לבד כשתחזור הרשת')}
 finally{clearTimeout(stop);sending=false}}
function syncLeaving(){const b=syncBody();if(b&&b!==sent)syncHandOff(b)}
function syncCard(){return `<div class="card"><h2>סנכרון לעמוד ההתקדמות</h2><p id="syncst">${getCode()?syncState||'✅ מחובר':'לא מחובר. פותחים את המשחק פעם אחת מהאריח ב-OurTrip'}</p></div>`}
/* OurTrip's home tile opens the game with #sync=<token>: keep it, clean the address */
function takeToken(){
 const m=location.hash.match(/^#sync=([a-f0-9]{32})$/);if(!m)return;
 try{localStorage.setItem(CODE,m[1])}catch(e){return}
 history.replaceState(null,'',location.pathname+location.search);
 sync(true);pullMarks()}
/* the niqqud marks the parents ticked in OurTrip (/learning). Read with the same token,
   kept on the tablet (index.html, MKEY) so reading works offline with the last marks */
const MARKS_URL='https://xeqfcrxrpfjlqhkijrwd.supabase.co/rest/v1/rpc/kids_marks';
let pulling=false;
async function pullMarks(){
 const code=getCode();if(!code||pulling||!navigator.onLine)return;
 pulling=true;
 const ctl=new AbortController(),stop=setTimeout(()=>ctl.abort(),15000);
 try{
  const r=await fetch(MARKS_URL,{method:'POST',headers:{apikey:CLOUD_KEY,'Content-Type':'application/json'},body:JSON.stringify({p_code:code,p_child:CHILD}),signal:ctl.signal});
  if(!r.ok)return;
  const d=await r.json(),v=JSON.stringify({marks:d&&Array.isArray(d.marks)?d.marks:null,at:d&&d.at||null});
  if(v!==localStorage.getItem(MKEY)){localStorage.setItem(MKEY,v);marksChanged()}
 }catch(e){}
 finally{clearTimeout(stop);pulling=false}}
addEventListener('hashchange',takeToken);
takeToken();
addEventListener('online',()=>{sync();pullMarks()});
addEventListener('pagehide',syncLeaving);
document.addEventListener('visibilitychange',()=>document.visibilityState==='hidden'?syncLeaving():(sync(),pullMarks()));
setInterval(()=>sync(),30000);
setTimeout(()=>sync(),1500);
setTimeout(pullMarks,1000);
setInterval(()=>{if(document.visibilityState==='visible')pullMarks()},120000);
