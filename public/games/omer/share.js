/* ---------- shared progress (the same file in masa-omer and masa-hakefel) ----------
   the progress (S) is kept on the server too (OurTrip 00121), so the game goes on from the
   same place on another device, e.g. a parent's phone opened from OurTrip (/learning).
   each device reads the server copy, merges it into its own and writes it back with the
   version it read; if another device wrote meanwhile the write is refused and we merge again.
   merge: stars, counters and other numbers take the larger one, day counters per number,
   objects key by key; everything else (recent-answer lists, settings) takes the copy that
   changed last. two devices used on the same day before they meet: the day's count is the
   larger of the two, not their sum.
   needs from the game: S, save(), home(), CHILD, CLOUD_KEY, getCode() (sync.js) */
const STATE_GET='https://xeqfcrxrpfjlqhkijrwd.supabase.co/rest/v1/rpc/kids_state_get';
const STATE_PUT='https://xeqfcrxrpfjlqhkijrwd.supabase.co/rest/v1/rpc/kids_state_put';
/* the games share OurTrip's address (/games/<kid>/), so every key carries the kid (OurTrip decision 90) */
const shareSentKey=()=>CHILD+':share-sent';
/* the server copy is written with the kid's token, and the game now runs inside OurTrip, next to the
   parents' sign-in: no markup may come in through it. Screens are built with innerHTML, so every
   string and key from the server loses the characters markup needs (the game's own strings never
   use them: dates, fact keys like 3x4, a first name) */
const UNSAFE=/[<>&"'`\\]/,UNSAFE_ALL=/[<>&"'`\\]/g;
function cleanState(x,depth){
 if(depth>8)return null;
 if(typeof x==='string')return x.replace(UNSAFE_ALL,'').slice(0,200);
 if(typeof x==='number')return Number.isFinite(x)?x:0;
 if(typeof x==='boolean'||x===null)return x;
 if(Array.isArray(x))return x.slice(0,2000).map(v=>cleanState(v,depth+1));
 if(isObj(x)){const out={};for(const k of Object.keys(x)){if(UNSAFE.test(k)||k==='__proto__')continue;out[k]=cleanState(x[k],depth+1)}return out}
 return null}
/* arrays of a few counters ([answers, right]): merged number by number */
const COUNTS=new Set(['days','st','stats','sty','sk']);
const isObj=x=>x&&typeof x==='object'&&!Array.isArray(x);
function mergeState(mine,theirs,mineNewer,key){
 if(theirs===undefined||theirs===null)return mine;
 if(mine===undefined||mine===null)return theirs;
 if(isObj(mine)&&isObj(theirs)){
  const out={};
  for(const k of new Set([...Object.keys(mine),...Object.keys(theirs)]))
   out[k]=mergeState(mine[k],theirs[k],mineNewer,COUNTS.has(key)?key:k);
  return out}
 if(typeof mine==='number'&&typeof theirs==='number')return Math.max(mine,theirs);
 if(Array.isArray(mine)&&Array.isArray(theirs)&&COUNTS.has(key)&&mine.every(x=>typeof x==='number')&&theirs.every(x=>typeof x==='number'))
  return Array.from({length:Math.max(mine.length,theirs.length)},(_,i)=>Math.max(mine[i]||0,theirs[i]||0));
 /* a page solved on one device stays solved */
 if(typeof mine==='boolean'&&typeof theirs==='boolean'&&key!=='mute')return mine||theirs;
 /* a date filled in on one device (a finished workbook) */
 if(mine===''&&typeof theirs==='string')return theirs;
 if(theirs===''&&typeof mine==='string')return mine;
 return mineNewer?mine:theirs}
const hashOf=t=>{let h=5381;for(let i=0;i<t.length;i++)h=(h*33+t.charCodeAt(i))|0;return String(h)};
const lsGet=k=>{try{return localStorage.getItem(k)}catch(e){return null}};
const lsSet=(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}};
/* only on the home screen: an open exercise holds parts of S and would keep writing to the old copy */
const atRest=()=>!!document.querySelector('#alb,#nm'); /* the home screen, or the first screen asking the name */
let sharing=false;
async function rpc(url,body){
 const ctl=new AbortController(),stop=setTimeout(()=>ctl.abort(),15000);
 try{const r=await fetch(url,{method:'POST',headers:{apikey:CLOUD_KEY,'Content-Type':'application/json'},body:JSON.stringify(body),signal:ctl.signal});
  if(!r.ok)throw new Error(String(r.status));return await r.json()}
 finally{clearTimeout(stop)}}
async function shareSync(){
 const code=getCode();
 if(!code||sharing||!navigator.onLine)return;
 sharing=true;
 try{
  for(let round=0;round<3;round++){
   const raw=await rpc(STATE_GET,{p_code:code,p_child:CHILD});
   const got=raw&&isObj(raw)?{...raw,state:isObj(raw.state)?cleanState(raw.state,0):null}:raw;
   const mineText=JSON.stringify(S),last=lsGet(shareSentKey());
   /* a device that never synced (a new phone) takes the server's lists and settings */
   const mineNewer=last!==null&&hashOf(mineText)!==last;
   const merged=got&&isObj(got.state)?mergeState(S,got.state,mineNewer,''):S;
   const mergedText=JSON.stringify(merged);
   if(mergedText!==mineText){
    if(!atRest())return; /* later, back on the home screen */
    S=merged;if(typeof fixState==='function')fixState();save();home()}
   if(got&&isObj(got.state)&&JSON.stringify(got.state)===JSON.stringify(S)){lsSet(shareSentKey(),hashOf(JSON.stringify(S)));return}
   const put=await rpc(STATE_PUT,{p_code:code,p_child:CHILD,p_state:S,p_v:got?got.v:0});
   if(put&&put.ok){lsSet(shareSentKey(),hashOf(JSON.stringify(S)));return}
   /* another device wrote meanwhile: read and merge again */
  }
 }catch(e){}
 finally{sharing=false}}
addEventListener('online',shareSync);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')shareSync()});
addEventListener('pagehide',shareSync);
addEventListener('hashchange',()=>setTimeout(shareSync,500));
setTimeout(shareSync,800);
setInterval(shareSync,30000);
