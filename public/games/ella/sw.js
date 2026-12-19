const C='kefel-24',F=['index.html','share.js','reading.js','thinking.js','spelling.js','chat.js','english.js','science.js','sync.js','icon-192.png','icon-512.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(F)));self.skipWaiting()});
self.addEventListener('activate',e=>e.waitUntil(/* OurTrip and the other kid's game live at the same address: drop only this game's old copies */
caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('kefel-')&&x!==C&&x!==PEND).map(x=>caches.delete(x)))).then(()=>clients.claim()).then(()=>flush().catch(later))));
self.addEventListener('fetch',e=>{if(e.request.method!=='GET')return;
/* the podcast's episodes (science.js): the browser asks for parts of the file, which a cache cannot keep.
   The game keeps a whole copy in its own cache and plays from it, so here they go straight to the network */
if(new URL(e.request.url).pathname.includes('/science/'))return;
/* only this game's own cache: the site keeps other caches at the same address (OurTrip decision 104) */
e.respondWith(caches.open(C).then(c=>c.match(e.request,{ignoreSearch:true})).then(hit=>{
const net=fetch(e.request).then(r=>{if(r.ok){const copy=r.clone();caches.open(C).then(c=>c.put(e.request,copy))}return r});
if(hit){e.waitUntil(net.catch(()=>{}));return hit}return net}))});
/* practice stats that did not reach the dashboard (sync.js hands them over): kept here
   and sent when the connection is back, also when the game is closed */
const PUSH='https://xeqfcrxrpfjlqhkijrwd.supabase.co/rest/v1/rpc/kids_push',PUSH_KEY='sb_publishable_fDAeTlwSdykmelbDpZg3rQ_dE43-Vr5',PEND='kefel-push-pending',PK='./__kids_push_pending';
async function flush(){
 const c=await caches.open(PEND),hit=await c.match(PK);if(!hit)return;
 const b=await hit.text();
 const r=await fetch(PUSH,{method:'POST',headers:{apikey:PUSH_KEY,'Content-Type':'application/json'},body:b});
 if(!r.ok&&r.status>=500)throw new Error('retry');
 /* sent, or refused for good (bad token or payload): drop it unless a newer copy came in meanwhile */
 const now=await c.match(PK);if(now&&await now.text()===b)await c.delete(PK)}
const later=()=>self.registration.sync?self.registration.sync.register('kids-push').catch(()=>{}):Promise.resolve();
self.addEventListener('message',e=>{const b=e.data&&e.data.kidsPush;if(typeof b!=='string'||b.length>70000)return;
 e.waitUntil(caches.open(PEND).then(c=>c.put(PK,new Response(b))).then(flush).catch(later))});
self.addEventListener('sync',e=>{if(e.tag==='kids-push')e.waitUntil(flush())});
