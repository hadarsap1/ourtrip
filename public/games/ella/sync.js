const CHILD='ella';
function snapshot(){
 const mulWeak=Object.entries(S.facts).filter(([,f])=>f.bad&&f.box<3).sort((x,y)=>x[1].box-y[1].box||y[1].bad-x[1].bad).slice(0,6).map(([k,f])=>({t:k.replace('x',' × '),n:'טעויות: '+f.bad}));
 const names=ERR_NAMES,rd=rdSnap(),tk=tkSnap(),sp=spSnap(),en=enSnap(),sc=scSnap();
 const errs=k=>Object.entries(S.j[k].err).sort((a,b)=>b[1]-a[1]).slice(0,3).map(([e,n])=>({t:J[k].title+': '+names[e],n:'פעמים: '+n}));
 return{note:'לוח הכפל בזיכרון: '+Math.round(mastery()*100)+'%',
  groups:[{g:'לוח הכפל',st:ST.map((s,i)=>({l:s.t==='mix'?'ערבוב':s.t==='big'?'מספרים גדולים':'כפולות '+s.t,s:S.passed[i]||0}))},
   ...Object.entries(J).map(([k,j])=>({g:j.title,st:j.st.map((s,i)=>{const r=S.j[k].stats[i];return{l:s.judge?'בלשים':s.d,s:S.j[k].passed[i]||0,p:r&&r[0]?Math.round(r[1]/r[0]*100):null}})})),rd.group,tk.group,sp.group,en.group,sc.group],
  weak:[...mulWeak,...styleWeak(),...Object.keys(J).flatMap(errs),...rd.weak,...tk.weak,...sp.weak,...en.weak,...sc.weak]}}
/* exercise styles that need work show up in the parents' list (5 tries at least, under 75% right) */
const styleWeak=()=>Object.entries(S.sty||{}).filter(([,v])=>v[0]>=5&&v[1]/v[0]<.75).map(([k,v])=>({t:'לוח הכפל: '+(STYLE_NAME[k]||k),n:Math.round(v[1]/v[0]*100)+'% נכון'}))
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
/* reading a text takes minutes without a tap, so the reading screens (.rdg) allow 3 */
setInterval(()=>{const rd=document.querySelector('.rdg');if(document.visibilityState==='visible'&&(rd||document.querySelector('.pad'))&&Date.now()-lastInput<(rd?180000:60000)){S.time=S.time||{};S.time[today()]=(S.time[today()]||0)+5;save()}},5000);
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
 sync(true)}
addEventListener('hashchange',takeToken);
takeToken();
addEventListener('online',()=>sync());
addEventListener('pagehide',syncLeaving);
document.addEventListener('visibilitychange',()=>document.visibilityState==='hidden'?syncLeaving():sync());
setInterval(()=>sync(),30000);
setTimeout(()=>sync(),1500);
