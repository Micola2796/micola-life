/* MICOLA LIFE — shared private document, no tokens in snapshots. */
(function(){
'use strict';
const SYNC_URL='https://micola-life-sync.vercel.app/api/sync';
const CK='micola.life.cloud.config.v1',BK='micola.life.cloud.base.v1';
let conf={url:'',secret:'',health:false},base=null, busy=false,timer,epoch=0,pending=false,controller=null,failures=0,mode='idle';
try{conf={...conf,...JSON.parse(localStorage.getItem(CK)||'{}')};base=JSON.parse(localStorage.getItem(BK)||'null')}catch{}
if(conf.url!==SYNC_URL)conf={url:'',secret:'',health:false};
const el=id=>document.getElementById(id),copy=x=>JSON.parse(JSON.stringify(x)),isObj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x),norm=x=>Array.isArray(x)?x.map(norm):isObj(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,norm(x[k])])):x,eq=(a,b)=>JSON.stringify(norm(a))===JSON.stringify(norm(b));
function merge(b,l,r,path=''){
 if(eq(l,r))return l;if(eq(l,b))return r;if(eq(r,b))return l;
 if(Array.isArray(l)&&Array.isArray(r)&&Array.isArray(b)&&[...l,...r,...b].every(x=>isObj(x)&&typeof x.id==='string')){const asMap=x=>Object.fromEntries(x.map(v=>[v.id,v]));return Object.values(merge(asMap(b),asMap(l),asMap(r),path));}
 if(isObj(l)&&isObj(r)&&(isObj(b)||b===undefined)){const old=b||{},out=Object.create(null);for(const k of new Set([...Object.keys(old),...Object.keys(l),...Object.keys(r)])){if(['__proto__','constructor','prototype'].includes(k))throw Error('Недопустимый ключ');const v=merge(old[k],l[k],r[k],path+'/'+k);if(v!==undefined)out[k]=v;}return out;}
 throw Error('Одновременное изменение: '+path+'. Обе версии сохранены, проверь записи.');
}
function snapshot(){return copy({version:5,habits:validate(db),organizer, ...(conf.health?{health:{metrics:sync.metrics||{},source:sync.source||null,last:sync.last||null}}:{})});}
function canonical(s){if(!s||s.version!==5||!s.organizer||!['tasks','projects','notes','money'].every(k=>Array.isArray(s.organizer[k])&&s.organizer[k].every(v=>v&&typeof v.id==='string')))throw Error('Некорректный архив облака');return {...s,habits:validate(s.habits)};}
function apply(s){s=canonical(s);db=s.habits;organizer=s.organizer;if(conf.health&&s.health){sync.metrics=s.health.metrics||{};sync.source=s.health.source||null;sync.last=s.health.last||null;prevHealth()}localStorage.setItem(KEY,JSON.stringify(db));localStorage.setItem(LIFE,JSON.stringify(organizer));settingsFields();render();}
function badge(){el('connectionBadge').textContent=!navigator.onLine?'Офлайн':mode==='ok'?'Синхронизировано':mode==='working'?'Обновляется':mode==='wait'?'Ждёт обмена':'На устройстве';}
function status(t,m='idle'){el('cloudStatus').textContent=t;mode=m;badge();}
function schedule(delay=800){if(!conf.url||!navigator.onLine)return;clearTimeout(timer);timer=setTimeout(run,delay);}
function changed(){if(!conf.url)return;if(busy)pending=true;if(mode!=='working')status('Локальные записи сохранены. Ждут обмена.','wait');schedule();}
function resetLoop(){pending=false;failures=0;clearTimeout(timer);controller?.abort();}

async function req(method,body,current){const r=await fetch(conf.url,{method,redirect:'error',headers:{Authorization:'Bearer '+conf.secret,...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{}),cache:'no-store',signal:AbortSignal.any([current.signal,AbortSignal.timeout(15000)])});if(r.status===409)throw Object.assign(Error('Облако изменилось. Повторим автоматически.'),{retry:true});if(r.status===503)throw Error('Облако пока не настроено.');if([429,500,502,504].includes(r.status))throw Object.assign(Error('Временная ошибка сервера.'),{retry:true});if(r.status===401)throw Error('Ключ не принят. Проверь подключение.');if(!r.ok)throw Error('Сервер: '+r.status);return r.json();}
async function run(){if(!conf.url||!navigator.onLine)return;if(busy){pending=true;return;}busy=true;pending=false;clearTimeout(timer);const e=epoch,current=new AbortController();controller=current;let retry=0;try{status('Синхронизация…','working');const remote=await req('GET',undefined,current);if(e!==epoch)return;let r=remote.state===null?null:canonical(remote.state);let l=snapshot(),m;if(!conf.health&&r?.health)l.health=r.health; if(r===null)m=l;else if(!base){const empty={version:5,habits:blank(),organizer:{tasks:[],projects:[],notes:[],money:[],dark:false}};m=merge(empty,l,r);}else m=merge(base,l,r);if(e!==epoch)return;if(!eq(m,r)){await req('PUT',{rev:remote.rev,state:m},current);if(e!==epoch)return;}
// Preserve edits made during the network request by merging from the sent snapshot.
let latest=snapshot();if(!conf.health&&m.health)latest.health=m.health;let combined=merge(l,latest,m);if(!eq(combined,latest))apply(combined);base=copy(m);localStorage.setItem(BK,JSON.stringify(base));failures=0;status('Синхронизировано · '+new Date().toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'}),'ok');if(!eq(combined,m))pending=true;
}catch(err){if(e===epoch){
 if(!navigator.onLine)status('Офлайн. Записи сохранены на устройстве.','wait');
 else{const transient=err.retry||err.name==='TypeError'||err.name==='TimeoutError';status('Локальные записи сохранены. '+(transient?'Связь с облаком прервалась. Повторим автоматически.':err.message),'wait');if(transient&&failures<5)retry=Math.min(30000,2000*2**failures++);}
 }}finally{busy=false;controller=null;if(retry)schedule(retry);else if(pending)schedule();}}

const prevSave=save;save=function(){prevSave();if(available)changed()};const prevOrg=storeOrg;storeOrg=function(){const ok=prevOrg();if(ok)changed();return ok};const prevHealth=saveSync;saveSync=function(){prevHealth();if(conf.health)changed()};
el('cloudUrl').value=conf.url;el('cloudSecret').value=conf.secret;el('cloudHealth').checked=conf.health;
el('cloudConnect').onclick=()=>{try{const u=new URL(el('cloudUrl').value.trim());if(u.href!==SYNC_URL)throw Error('Используй только официальный адрес MICOLA LIFE Sync.');if(!/^[a-f0-9]{64}$/.test(el('cloudSecret').value.trim()))throw Error('Нужен ключ MICOLA LIFE из 64 символов.');if(!confirm('Сохранять задачи, привычки, финансы и заметки в указанной приватной базе Google Drive?'))return;epoch++;resetLoop();base=null;localStorage.removeItem(BK);conf={url:u.href,secret:el('cloudSecret').value.trim(),health:el('cloudHealth').checked};localStorage.setItem(CK,JSON.stringify(conf));schedule();}catch(e){status(e.message)}};
el('cloudDisconnect').onclick=()=>{epoch++;resetLoop();conf={url:'',secret:'',health:false};base=null;localStorage.removeItem(CK);localStorage.removeItem(BK);el('cloudUrl').value='';el('cloudSecret').value='';el('cloudHealth').checked=false;status('Отключено. Локальные и облачные записи не удалены.')};
window.addEventListener('online',()=>{failures=0;badge();schedule()});
window.addEventListener('offline',()=>{clearTimeout(timer);controller?.abort();badge();if(conf.url)status('Офлайн. Записи сохранены на устройстве.','wait')});
window.addEventListener('pageshow',()=>schedule());
document.addEventListener('visibilitychange',()=>{if(!document.hidden)schedule()});
setInterval(()=>{if(!document.hidden&&!busy&&navigator.onLine&&conf.url&&(mode==='ok'||mode==='wait'))schedule()},60000);
status(conf.url?'Ожидание синхронизации…':'Не подключено. Настрой один раз.',conf.url?'wait':'idle');schedule();

})();
