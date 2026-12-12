'use strict';
const themeKey='micola.life.appearance.v1', manualKey='micola.life.manualhealth.v1';
const darkMedia=matchMedia('(prefers-color-scheme: dark)');
function applyTheme(){
 let pick='system';
 try{pick=localStorage.getItem(themeKey)||(organizer.dark?'dark':'system')}catch{}
 if(!['system','dark','light'].includes(pick))pick='system';
 const dark=pick==='dark'||pick==='system'&&darkMedia.matches;
 document.body.classList.toggle('dark',dark);document.documentElement.style.colorScheme=dark?'dark':'light';
 document.querySelector('meta[name=theme-color]').content=dark?'#121b1e':'#f3f8f6';
 $('themeChoice').value=pick;
}
darkMedia.addEventListener('change',applyTheme);
$('themeChoice').addEventListener('change',e=>{try{localStorage.setItem(themeKey,e.target.value)}catch{}applyTheme()});
const todayMode=()=>{planAll=false;planDate=localKey();};
const order=(a,b)=>(a.date+(a.time||'24:00')).localeCompare(b.date+(b.time||'24:00'))||(b.priority==='high')-(a.priority==='high');
const focusPlanDate=()=>document.querySelector('#planWeek .selected')?.focus({preventScroll:true});
function showPlan(date){planDate=date;planAll=false;drawOrg();focusPlanDate()}
$('planBack').onclick=()=>showPlan(shift(planDate,-7));
$('planNext').onclick=()=>showPlan(shift(planDate,7));
$('jumpToday').onclick=()=>showPlan(localKey());
$('allTasks').onclick=()=>{planAll=!planAll;drawOrg()};
function drawTimeline(){
 const today=localKey(),start=monday(planDate),dayItems=organizer.tasks.filter(t=>t.date===planDate).sort(order);
 $('planMonth').textContent=fmt(planDate,{month:'long',year:'numeric'}).replace(' г.','');
 $('planWeek').replaceChildren(...Array.from({length:7},(_,i)=>{
   const key=shift(start,i);const b=button('',()=>showPlan(key),key===planDate&&!planAll?'selected':'');const dot=make('i',organizer.tasks.some(t=>t.date===key&&!t.done)?'planned':'','');
   b.append(make('span','',fmt(key,{weekday:'short'})),make('strong','',dateOf(key).getDate()),dot);
   b.setAttribute('aria-label',fmt(key,{weekday:'long',day:'numeric',month:'long'}));b.setAttribute('aria-pressed',String(key===planDate&&!planAll));
   if(key===today)b.classList.add('current');return b;
 }));
 $('jumpToday').hidden=planDate===today&&!planAll;
 $('allTasks').textContent=planAll?'Один день':'Все задачи';
 $('timelineTitle').textContent=planAll?'Все задачи':'Лента дня';
 const rest=dayItems.filter(t=>!t.done);
 const left=rest.find(t=>t.time&&t.time>=new Date().toTimeString().slice(0,5))||rest[0];
 $('nextFocus').textContent=left?(left.time?left.time+' · ':'')+left.name:(dayItems.length?'Все задачи выполнены':'В расписании свободно');
 $('pendingCount').textContent=(dayItems.length-rest.length)+' из '+dayItems.length+' выполнено';
 const list=$('taskList');list.replaceChildren();
 const visible=planAll?organizer.tasks.slice().sort(order):dayItems;
 if(!visible.length){
   const b=button('＋ Добавить задачу',()=>quickForm('tasks'),'text-btn');
   const empty=make('div','empty-plan');empty.append(make('strong','','День без записей'),make('p','','Добавь дело с временем или оставь его без привязки к часу.'),b);list.append(empty);return;
 }
 let lastDate=null,without=false;
 for(const t of visible){
   if(planAll&&t.date!==lastDate){lastDate=t.date;without=false;list.append(make('h3','time-divider',fmt(t.date,{weekday:'short',day:'numeric',month:'long'})))}
   if(!t.time&&!without){list.append(make('h3','time-divider','Без времени'));without=true}
   const project=organizer.projects.find(p=>p.id===t.project);
   const item=make('div','time-entry'+(t.priority==='high'?' important':'')+(t.done?' completed':''));const clock=make('span','time-mark',t.time||'');const axis=make('span','time-axis');
   const card=make('div','time-card'),g=make('div','grow');g.append(make('strong',t.done?'doneText':'',t.name));
   const subtitle=[project?.name,t.priority==='high'?'Важная':null].filter(Boolean).join(' · ');
   if(subtitle)g.append(make('small','',subtitle));
   const done=button(t.done?'✓':'',()=>{t.done=!t.done;storeOrg();drawOrg();Array.from(list.querySelectorAll('button[data-record]')).find(x=>x.dataset.record===t.id)?.focus()},'circle'+(t.done?' done':''));
   done.dataset.record=t.id;done.setAttribute('aria-label',(t.done?'Снять отметку: ':'Выполнить: ')+t.name);
   const editButton=button('⋯',()=>taskEdit(t),'card-edit');editButton.setAttribute('aria-label','Редактировать: '+t.name);
   card.append(done,g,editButton);item.append(clock,axis,card);list.append(item);
 }
}
const goBase=go;
go=function(page){
 if(page==='health'){selected=localKey();render();}
 goBase(page);
};
const drawBase=drawOrg;
drawOrg=function(){drawBase();applyTheme();if(activePage==='health')refreshHealth()};
let editTaskId=null;
const taskForm=$('taskForm');
const cancelTask=button('Отмена',()=>{taskForm.hidden=true;editTaskId=null;taskForm.reset();saveTask.textContent='Сохранить задачу';deleteTask.hidden=tomorrowTask.hidden=true},'text-btn');
const deleteTask=button('Удалить задачу',()=>{
 if(!editTaskId||!confirm('Удалить эту задачу?'))return;
 organizer.tasks=organizer.tasks.filter(t=>t.id!==editTaskId);storeOrg();cancelTask.click();drawOrg();
},'text-btn danger');
const tomorrowTask=button('Перенести на завтра',()=>moveTomorrow(),'text-btn');
let lastMove=null;
function moveTomorrow(){
 const match=organizer.tasks.find(x=>x.id===editTaskId);
 const date=shift(localKey(),1);
 if(!match||match.done||match.date>=date)return;
 lastMove={id:match.id,from:match.date,to:date};match.date=date;storeOrg();
 $('moveStatus').textContent='Задача перенесена на завтра';$('moveToast').hidden=false;
 cancelTask.click();drawOrg();$('undoMove').focus();
}
$('undoMove').onclick=()=>{
 const task=organizer.tasks.find(x=>x.id===lastMove?.id);
 if(task&&task.date===lastMove.to){task.date=lastMove.from;storeOrg();drawOrg()}
 lastMove=null;$('moveToast').hidden=true;$('allTasks').focus();
};
deleteTask.hidden=tomorrowTask.hidden=true;taskForm.append(tomorrowTask,cancelTask,deleteTask);
const saveTask=taskForm.querySelector('button.primary');
function taskEdit(task){
 if(activePage!=='tasks')go('tasks');
 editTaskId=task?.id||null;taskForm.hidden=false;taskForm.reset();
 for(const name of ['name','date','time','priority','project']){
   const defaults={date:planDate,priority:'normal'};
   taskForm.elements.namedItem(name).value=task?.[name]||defaults[name]||'';
 }
 deleteTask.hidden=!task;tomorrowTask.hidden=!task||task.done||task.date>=shift(localKey(),1);saveTask.textContent=task?'Сохранить изменения':'Сохранить задачу';
 taskForm.elements.name.focus();
}
taskForm.onsubmit=e=>{
 e.preventDefault();
 const x=Object.fromEntries(new FormData(taskForm));x.name=x.name.trim();if(!x.name||!x.date)return;
 if(editTaskId){
   const prev=organizer.tasks.find(task=>task.id===editTaskId);
   if(!prev){alert('Запись уже изменилась в другой копии. Открой её заново.');return;}
   Object.assign(prev,x);
 }else organizer.tasks.push({...x,id:newId(),done:false});
 planDate=x.date;storeOrg();cancelTask.click();drawOrg();
};
document.querySelectorAll('[data-go="tasks"]').forEach(b=>b.onclick=()=>{todayMode();go('tasks')});
const sheet=$('addSheet');
$('quickAdd').onclick=()=>sheet.showModal();
$('closeAdd').onclick=()=>sheet.close();
sheet.addEventListener('click',e=>{if(e.target===sheet){let r=sheet.getBoundingClientRect();if(e.clientY<r.top||e.clientY>r.bottom||e.clientX<r.left||e.clientX>r.right)sheet.close()}});
function quickForm(page){
 if(sheet.open)sheet.close();
 if(page==='tasks'){taskEdit();return;}
 go(page);
 if(page==='habits'){
   selected=localKey();render();const f=$('habitQuick');f.hidden=false;f.elements.label.focus();return;
 }
 const f=$(page==='notes'?'noteForm':'moneyForm');
 if(page==='notes'&&f.dataset.edit){delete f.dataset.edit;f.reset()}
 f.hidden=false;f.querySelector('input,textarea')?.focus();
}
document.querySelectorAll('[data-add]').forEach(x=>x.onclick=()=>quickForm(x.dataset.add));
$('habitQuick').onsubmit=e=>{
 e.preventDefault();const f=e.currentTarget,label=f.elements.label.value.trim();
 if(!label)return;const extra=cleanHabits(db.extraHabits);
 if(extra.length>=30){alert('Можно добавить до 30 своих привычек.');return;}
 if(extra.some(h=>h.label.toLowerCase()===label.toLowerCase())){alert('Такая привычка уже есть.');return;}
 db.extraHabits=[...extra,{id:'h_'+newId(),label,start:localKey()}];save();
 f.reset();f.hidden=true;render();
};
function archiveHealth(raw=readHealth()){
 const out=Object.create(null);
 for(const [key,v] of Object.entries(raw)){
   if(!/^\d{4}-\d{2}-\d{2}$/.test(key)||!v||typeof v!=='object')continue;
   const clean={};
   if(Number.isFinite(v.weight)&&v.weight>=20&&v.weight<=450)clean.weight=v.weight;
   if(Number.isInteger(v.pulse)&&v.pulse>=25&&v.pulse<=240)clean.pulse=v.pulse;
   if(Object.keys(clean).length)out[key]=clean;
 }
 return out;
}
function readHealth(){try{return JSON.parse(localStorage.getItem(manualKey)||'{}')||{}}catch{return {}}}
function restoreHealth(data){localStorage.setItem(manualKey,JSON.stringify({...archiveHealth(),...archiveHealth(data)}))}
function healthDuration(h){const m=Math.round(h*60);return Math.floor(m/60)+' ч '+m%60+' мин'}
const healthForm=$('healthManual');
function refreshHealth(){
 const day=get(localKey()), imports=sync.metrics?.[localKey()]||{},manual=readHealth()[localKey()]||{};
 const cells=[
 ['☾','Сон',Number.isFinite(imports.sleepHours)?healthDuration(imports.sleepHours):day.values.sleep!=null?healthDuration(Number(day.values.sleep)):'—'],
 ['↗','Шаги',Number.isFinite(imports.steps)?imports.steps.toLocaleString('ru-RU'):day.values.steps!=null?Number(day.values.steps).toLocaleString('ru-RU'):'—'],
 ['♡','Пульс',manual.pulse!=null?manual.pulse+' уд/мин':Number.isFinite(imports.restingHr)?imports.restingHr+' уд/мин':Number.isFinite(imports.avgHr)?imports.avgHr+' уд/мин (средний)':'—'],
 ['◌','Вес',manual.weight!=null?manual.weight+' кг':'—']
 ];
 $('healthSummary').replaceChildren(...cells.map(([symbol,label,value])=>{let b=make('div','metric');b.append(make('i','',symbol),make('strong','',value),make('small','',label));return b}));
 if(!healthForm.contains(document.activeElement)){healthForm.elements.weight.value=manual.weight??'';healthForm.elements.pulse.value=manual.pulse??'';}
}
healthForm.onsubmit=e=>{
 e.preventDefault();if(!healthForm.reportValidity())return;
 const all=readHealth(), day=localKey(), values={};
 for(const k of ['weight','pulse'])if(healthForm.elements[k].value!=='')values[k]=healthForm.elements[k].valueAsNumber;
 try{localStorage.setItem(manualKey,JSON.stringify({...all,[day]:values}));refreshHealth();$(healthForm.id).closest('details').open=false;}
 catch{alert('Не удалось сохранить замер.');}
};
const priorHealthView=syncView;
syncView=function(){priorHealthView();if(activePage==='health')refreshHealth()};
go('tasks');
