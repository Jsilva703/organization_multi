import {makeRapunzel,rapEditors} from './rapunzel-controller.mjs';
import {makeWellness,editors} from './wellness-controller.mjs';
import {quick,schedule} from './mobile.mjs';
import * as org from './organize.mjs';
import {makeMeals} from './meal-controller.mjs';
import {makeWorkouts} from './workout-controller.mjs';
import * as ov from './organize-ui.mjs';
import {HAIR,TYPES,REPEATS,keyOf,validDate,validTime,isDue,cycleDue,addDays,moveMonth,weekDates,toMinutes,fromMinutes,scheduleLabel,welcome,normalizeWeekdays,copyPlan,copiesFor,occurs,validCycleEnd} from './domain.mjs';
import {openStore,KEY} from './storage.mjs';
import * as view from './ui.mjs';
import {normalizeLink} from './note-links.mjs';
import * as notebook from './notes.mjs';

const root=document.querySelector('main'),navbar=document.querySelector('nav'),toast=document.querySelector('#toast'),storageAlert=document.querySelector('#storage-alert');
let local;try{local=window.localStorage;}catch{}
const store=openStore(local);
const display=matchMedia('(display-mode: standalone)');
const isInstalled=()=>display.matches||navigator.standalone===true;
const freshId=()=>crypto.randomUUID();
const date=()=>keyOf();
const clone=()=>structuredClone(store.data);
const value=(fd,n)=>String(fd.get(n)??'');
const privatePanels=new Set([...rapEditors,...editors,'quick','work-session','item','when','date-jump','prefs','group-form','cycle-date','cycle-end','cycle-reminder','copy','note','link-picker','note-scope','inbox','plan','move','priorities','overdue','review','models','model-preview','model-edit','ritual','meal-import','meal-review','meal-edit','meal-plan','meal-ingredients','meal-market','work-import','work-review','work-links','work-detail']);
let active='today',panel=null,stack=[],selected=date(),month=selected.slice(0,7),mode='day',period=0;
let quickDate=date();
let cycleStart='';
let item=null,draftWhen=null,groupId=null,pickerMonth=month,showMonth=false,quoteHiddenOn='',highlight='',pendingInstall=null;
let copySource=null,copyDates=new Set(),note=null;
let noteOccurrence='',itemOccurrence='',linkQuery='',linkTarget=null,linkDay='',scopeFromItem=false;
const noteFilters={query:'',tag:'',pinned:false,scope:'all'};
let inboxTab='capture',captureSelected='',planDay=date(),planPick='',moveTarget=null,moveDest='',reviewDay='',model=null,ritual=null;
const stepsFrom=text=>text.split(/\r?\n/).map(s=>s.trim()).filter(Boolean);
let eventTimer,renderedCue,renderedDay,saving=false,gridScroll=null;
function notice(message){clearTimeout(eventTimer);toast.textContent=message;eventTimer=setTimeout(()=>{toast.textContent='';},3400);}
function showStorage(message){storageAlert.textContent=message;storageAlert.hidden=false;}
const error=(form,message)=>{const p=form.querySelector('.form-error');if(p){p.hidden=false;p.textContent=message;}};
async function save(copy,form){
 if(saving)return false;saving=true;
 try{
  const ok=await store.saveLocked(copy);
  if(ok){storageAlert.hidden=true;return true;}
  const message=store.lastError==='cycle'?'Confira a data de fim do ciclo.':store.lastError==='stale'
   ?'Outra aba atualizou o Ritmo. Sua alteração não foi salva. Confira os dados atualizados antes de tentar de novo.'
   :'O Ritmo não conseguiu salvar neste navegador. Não feche a tela se precisar copiar o que digitou.';
  showStorage(message);
  if(form)error(form,message);
  return false;
 }finally{saving=false;}
}
function cue(s,n){
 const d=keyOf(n);
 return JSON.stringify([d,welcome(n).period,cycleDue(s.cycle,n),schedule(s,active==='calendar'?selected:d).filter(x=>isDue(active==='calendar'?selected:d,x.endTime||x.time,n)).map(x=>x.id)]);
}
const rapunzel=makeRapunzel({copy:clone,current:()=>panel,open,replace:next=>{panel=next;render(true);},
 close:next=>{if(next)stack[stack.length-1]=next;close();},render,notice,error,save,today:date,makeId:freshId});
const wellness=makeWellness({copy:clone,open,close,render,save,notice,error,today:date,makeId:freshId,current:()=>panel});
const meals=makeMeals({get:()=>store.data,copy:clone,open,close,render,save,notice,error,today:date,makeId:freshId,current:()=>panel});
const workouts=makeWorkouts({get:()=>store.data,copy:clone,open,close,render,save,notice,error,today:date,makeId:freshId,current:()=>panel});
function layoutTimeline(){
 for(const el of root.querySelectorAll('[data-event]')){
   const {start,end,lane,lanes}=el.dataset;
   const numbers=[start,end,lane,lanes].map(Number);
   if(numbers.some(v=>!Number.isFinite(v))||Number(lanes)<1)continue;
   el.style.setProperty('--top',((Number(start)-480)/60*46)+'px');
   el.style.setProperty('--height',Math.max(25,(Number(end)-Number(start))/60*46)+'px');
   el.style.setProperty('--left',Number(lane)/Number(lanes)*100+'%');
   el.style.setProperty('--width',100/Number(lanes)+'%');
   if(el.dataset.id===highlight)el.classList.add('recent-event');
 }
 const g=root.querySelector('.time-view');
 if(g&&gridScroll!==null){g.scrollTop=gridScroll;gridScroll=null;}
}
function render(focus=false){
 const s=store.data,n=new Date(),d=keyOf(n);
 if(!focus&&gridScroll===null)gridScroll=root.querySelector('.time-view')?.scrollTop??null;
 root.innerHTML=panel==='alerts'?view.alerts(s,d,n):panel==='quick'?quick():rapunzel.view(panel,s,d)??wellness.view(panel,s,d)??workouts.view(panel,s,d)??(meals.view(panel,s,d))??(panel==='inbox'?ov.inboxView(s,inboxTab,captureSelected,d):
  panel==='plan'?ov.planView(s,planDay,d,planPick):
  panel==='move'?ov.moveView(s,moveTarget.item,moveTarget.day,d,moveDest):
  panel==='overdue'?ov.overdueView(s,d):
  panel==='priorities'?ov.prioritiesView(s,d):
  panel==='review'?ov.reviewView(s,reviewDay):
  panel==='models'?ov.modelsView(s):
  panel==='model-preview'?ov.modelPreview(s.models.find(m=>m.id===model.id)??model):
  panel==='model-edit'?ov.modelForm(s,model):
  panel==='ritual'?(s.items.find(x=>x.id===ritual.id)?.steps?.length?ov.ritualView(s,s.items.find(x=>x.id===ritual.id),ritual.day):'<button class="back" data-action="back">Voltar</button><p>Ritual não encontrado.</p>'):
  panel==='item'?view.itemForm(s,item,item.id?notebook.activityNotes(s,item,itemOccurrence):''):
  panel==='copy'?view.copyActivity(s,copySource,copyDates,pickerMonth,d):
  panel==='note'?notebook.noteEditor(note,s):
  panel==='link-picker'?notebook.linkPicker(s,note,linkQuery):
  panel==='note-scope'?notebook.scopePicker(linkTarget,linkDay,note.link?.activityId===linkTarget.id?note.link.scope:''):
  panel==='when'?view.whenPicker(s,draftWhen,n,showMonth,pickerMonth):
  panel==='date-jump'?view.dateJump(s,selected,pickerMonth,d):
  panel==='prefs'?view.preferences(s):
  panel==='group-form'?view.groupForm():
  panel==='hair'?view.hair(s,d):
  panel==='group'?view.group(s,groupId,d):
  panel==='cycle'?view.cycle(s,d):
  panel==='cycle-date'||panel==='cycle-reminder'||panel==='cycle-end'?view.cycleForm(s,d,panel==='cycle-reminder',panel==='cycle-end'?cycleStart:''):
  panel==='install'?view.install(/iP(hone|ad|od)/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)):
  active==='calendar'?view.calendar(s,selected,month,d,n,mode,period):
  active==='notes'?notebook.notesList(s,noteFilters):
  active==='routines'?view.routines(s,d,isInstalled()):view.today(s,d,n,quoteHiddenOn===d,ov.todayFocus(s,d),ov.todayTools(s,d)));
 navbar.hidden=stack.includes('item')||privatePanels.has(panel)&&!['quick','rap-quiz','rap-journal','well-home','meal-market','work-detail','work-session'].includes(panel);
 const routinePanel=panel?.startsWith('rap-')||(panel?.startsWith('well-')&&panel!=='well-home')||panel?.startsWith('work')||panel?.startsWith('meal');
 navbar.innerHTML=view.nav(routinePanel?'routines':active);
 layoutTimeline();
 renderedDay=d;
 renderedCue=cue(s,n);
 if(focus){window.scrollTo(0,0);root.focus({preventScroll:true});}
}
function open(next){stack.push(panel);panel=next;render(true);}
function close(){workouts.leave(panel);meals.leave(panel);panel=stack.pop()??null;render(true);}
function main(next){
 active=next;panel=null;stack=[];gridScroll=null;highlight='';
 if(store.lastError==='stale'&&store.refresh())storageAlert.hidden=true;
 render(true);
}
function setDay(d,focus=true){
 if(!validDate(d))return;
 selected=d;month=d.slice(0,7);
 const index=weekDates(d).indexOf(d);period=index<3?0:Math.min(index,4);
 if(focus)render(true);
}
function shiftPeriod(dir){
 if(mode==='month'){
  const next=moveMonth(month,dir);
  if(validDate(next+'-01'))setDay(next+'-01');
 }else if(mode==='day')setDay(addDays(selected,dir));
 else {
  const days=weekDates(selected),next=period+dir*3;
  if(dir>0&&period===3){period=4;selected=days[6];month=selected.slice(0,7);render(true);}
  else if(dir<0&&period===4){period=3;selected=days[3];month=selected.slice(0,7);render(true);}
  else if(next>=0&&next<=4){selected=days[next];period=next;month=selected.slice(0,7);render(true);}
  else if(dir<0){setDay(addDays(days[0],-1),false);render(true);}
  else{setDay(addDays(days[0],7));}
 }
}
function openItem(next,occurrence){
 itemOccurrence=validDate(occurrence)&&occurs(next,occurrence)?occurrence:null;
 gridScroll=root.querySelector('.time-view')?.scrollTop??null;
 item={...next};open('item');
}
function captureItem(){
 const f=root.querySelector('#item-form'),fd=new FormData(f);
 const g=value(fd,'group');
 item={...item,workout:value(fd,'workout'),title:value(fd,'title'),group:g,type:value(fd,'type'),repeat:value(fd,'repeat'),weekdays:normalizeWeekdays(fd.getAll('weekday').map(Number)),stage:g==='cuidado'?value(fd,'stage'):'',steps:stepsFrom(value(fd,'steps'))};
}
function currentDuration(){
 const start=toMinutes(draftWhen.time),end=toMinutes(draftWhen.endTime);
 return start!==null&&end!==null&&end>start?end-start:0;
}
function applyStart(t){
 const duration=currentDuration(),min=toMinutes(t);
 draftWhen.time=t;
 draftWhen.endTime=(min!==null&&duration)?fromMinutes(min+duration):'';
}
function readWhen(){
 const f=root.querySelector('#when-form');if(!f)return;
 draftWhen.time=f.elements.time.value;
 draftWhen.endTime=f.elements.endTime.value;
}
function pickDay(key){
 if(!validDate(key))return;
 if(panel==='date-jump'){setDay(key,false);close();return;}
 readWhen();draftWhen.date=key;pickerMonth=key.slice(0,7);showMonth=false;render(true);
}
function switchPickerMonth(dir){
 if(panel==='when')readWhen();
 const candidate=moveMonth(pickerMonth,dir);
 if(validDate(candidate+'-01')){pickerMonth=candidate;render();}
}
function updateWhenSummary(){
 const f=root.querySelector('#when-form');
 if(f)f.querySelector('button[type="submit"]').textContent='Confirmar · '+scheduleLabel(draftWhen);
}
function updateNoteDraft(){
 const f=root.querySelector('#note-form'),fd=new FormData(f),done=new Set(fd.getAll('done'));
 Object.assign(note,{title:value(fd,'title'),body:value(fd,'body'),tag:value(fd,'tag'),pinned:fd.has('pinned')});
 note.checks=note.checks.map(c=>({...c,done:done.has(c.id)}));
 return f.elements.check.value.trim();
}
function appendCheck(text){
 if(!text)return true;
 if(note.checks.length>=80||text.length>200){error(root.querySelector('#note-form'),'Use até 80 itens e 200 caracteres por item.');return false;}
 note.checks.push({id:freshId(),text,done:false});return true;
}
function addCheck(){
 const text=updateNoteDraft();
 if(text&&appendCheck(text)){render();root.querySelector('[name="check"]').focus({preventScroll:true});}
}
const blankNote=()=>({title:'',body:'',checks:[],tag:'',pinned:false,link:null});
let pendingCheck='';
function beginScope(activity,day,fromItem){
 linkTarget=activity;scopeFromItem=fromItem;
 linkDay=validDate(day)&&occurs(activity,day)?day:'';
 open('note-scope');
}
function showNoteCheck(){const input=root.querySelector('#note-form [name="check"]');if(input)input.value=pendingCheck;}
function refreshNotes(){const out=root.querySelector('#note-results');if(out)out.innerHTML=notebook.noteResults(store.data,noteFilters);}
function addCopyDate(key){
 if(!validDate(key))return;
 if(copyDates.has(key)){copyDates.delete(key);}
 else{
  if(!copyPlan(copySource,[key],store.data.items).dates.length){notice('Já existe uma atividade igual nesse dia.');return;}
  if(copyDates.size>=31){notice('Selecione até 31 datas por vez.');return;}
  copyDates.add(key);
 }
 pickerMonth=key.slice(0,7);render();
 root.querySelector(`[data-action="copy-day"][aria-pressed][data-date="${key}"]`)?.focus({preventScroll:true});
}
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();pendingInstall=e;});
window.addEventListener('appinstalled',()=>{pendingInstall=null;if(panel==='install')close();else if(!privatePanels.has(panel))render();notice('Ritmo instalado');});
window.addEventListener('storage',e=>{
 if(e.key!==KEY&&e.key!==null)return;
 // Do not dismiss a form or silently rebase a draft the user is editing.
 if(!privatePanels.has(panel)&&!saving&&store.refresh())render();
});
display.addEventListener?.('change',()=>{if(!privatePanels.has(panel))render();});
async function move(id,day,dest,form){
 const copy=clone(),i=copy.items.find(x=>x.id===id);
 const fail=msg=>{if(form)error(form,msg);else notice(msg);return false;};
 if(!i||!Object.hasOwn(org.BUCKETS,dest)&&(!validDate(dest)||dest<date()))return fail('Escolha hoje ou uma data futura.');
 if(!Object.hasOwn(org.BUCKETS,dest)&&org.clash(copy,i,dest)&&!confirm('Já tem outra atividade nesse horário. Mover mesmo assim?'))return false;
 const result=org.moveOccurrence(copy,id,day,dest,freshId);
 if(!result)return fail('Não foi possível mover. Verifique a data, a conclusão e o limite de atividades.');
 if(!await save(copy,form))return false;
 notice(result.bucket?'Guardada em '+org.BUCKETS[result.bucket]:'Atividade reagendada');return true;
}
async function showInstall(){
 if(!pendingInstall){open('install');return;}
 const installer=pendingInstall;pendingInstall=null;
 try{await installer.prompt();if((await installer.userChoice).outcome!=='accepted')open('install');}catch{open('install');}
}
document.addEventListener('click',async ev=>{
 const el=ev.target.closest('button[data-action],button[data-nav]');if(!el||saving)return;
 if((el.dataset.nav||['back','quick'].includes(el.dataset.action))&&!rapunzel.canLeave())return;
 if(el.dataset.nav){main(el.dataset.nav);return;}
 const {action,id,date:key,time,group,stage,dir}=el.dataset;
 if(action.startsWith('rap-')){await rapunzel.action(action,el);return;}
 if(action.startsWith('well-')){await wellness.action(action,el);return;}
 if(action==='quick'){
  if(panel!=='quick'){quickDate=!panel&&active==='calendar'?selected:date();open('quick');}
  return;
 }
 if(action==='quick-calendar'){mode='day';setDay(quickDate,false);main('calendar');return;}
 if(action==='schedule-workout'){
  if(stack.includes('item')){close();return;}
  const w=store.data.workouts.routine.find(x=>x.id===id);
  if(w)openItem({title:w.title.slice(0,100),workout:w.id,date:date(),time:'',endTime:'',type:'task',repeat:'once',group:'pessoal',stage:''});
  return;
 }
 if(action==='show-training'){
  captureItem();
  if(item.workout)await workouts.action('work-open',{dataset:{id:item.workout}});
  return;
 }
 if(action==='workouts'||action.startsWith('work-')){await workouts.action(action,el);return;}
 if(action==='meals'||action.startsWith('meal-')){await meals.action(action,el);return;}
 const s=store.data;
 switch(action){
  case 'back': {const returning=panel==='link-picker'||panel==='note-scope';if(privatePanels.has(panel)&&store.lastError==='stale'&&store.refresh())storageAlert.hidden=true;close();if(returning)showNoteCheck();break;}
  case 'alerts':open('alerts');break;
  case 'preferences':open('prefs');break;
  case 'pick-priorities':open('priorities');break;
  case 'open-overdue':open('overdue');break;
  case 'open-review':reviewDay=date();open('review');break;
  case 'open-plan':planDay=selected;planPick='';open('plan');break;
  case 'plan-day':if(validDate(key)){planDay=key;render();root.querySelector(`[data-action="plan-day"][data-date="${key}"]`)?.focus();}break;
  case 'plan-week':{const d=addDays(planDay,Number(dir)*7);if(validDate(d)){planDay=d;render();}break;}
  case 'plan-select':planPick=org.occurrenceKey(id,key);render();root.querySelector('.org-tray h2')?.scrollIntoView({block:'nearest'});break;
  case 'open-inbox':inboxTab='capture';captureSelected='';open('inbox');break;
  case 'inbox-today':main('today');break;
  case 'inbox-tab':inboxTab=el.dataset.kind;captureSelected='';render(true);break;
  case 'select-capture':captureSelected=id;render();root.querySelector('#capture-actions button')?.focus();break;
  case 'delete-capture':{
   if(!confirm('Excluir esta anotação da Caixa de entrada?'))break;
   const copy=clone();copy.inbox=copy.inbox.filter(x=>x.id!==id);
   if(await save(copy)){captureSelected='';render();notice('Anotação excluída');}break;
  }
  case 'convert-capture':{
   const draft=s.inbox.find(x=>x.id===id),kind=el.dataset.kind;
   if(!draft)break;
   if(kind==='appointment'){openItem({title:draft.text,captureId:id,type:'appointment',group:'pessoal',stage:'',time:'',endTime:'',date:date(),repeat:'once',steps:[]});break;}
   const copy=clone();
   if(!org.convertCapture(copy,id,kind,date(),freshId)){notice('Você chegou ao limite de itens desta lista.');break;}
   if(await save(copy)){captureSelected='';if(kind==='note'){noteFilters.scope='all';noteFilters.tag='';noteFilters.query='';noteFilters.pinned=false;main('notes');notice('Nota criada');}else{inboxTab='soon';render(true);notice('Tarefa guardada em Em breve');}}
   break;
  }
  case 'open-move':{
   const i=s.items.find(x=>x.id===id);if(!i||!(i.bucket||validDate(key)&&occurs(i,key)))break;
   moveTarget={item:i,day:key};moveDest='';open('move');break;
  }
  case 'quick-move':if(await move(id,key,el.dataset.dest)){planPick='';render(true);}break;
  case 'mark-past':{
   const i=s.items.find(x=>x.id===id);if(!i||!validDate(key)||!occurs(i,key))break;
   const copy=clone();copy.completed[id]=[...new Set([...(copy.completed[id]||[]),key])];
   if(await save(copy)){render();notice('Atividade concluída');}break;
  }
  case 'open-models':open('models');break;
  case 'preview-model':case 'edit-model':{
   const m=s.models.find(x=>x.id===id);if(m){model=structuredClone(m);open(action==='preview-model'?'model-preview':'model-edit');}break;
  }
  case 'new-model':model={title:'',group:'pessoal',steps:[]};open('model-edit');break;
  case 'use-model':{
   const m=s.models.find(x=>x.id===id);if(m)openItem({title:m.title,group:m.group,type:'ritual',stage:'',date:date(),time:'',endTime:'',repeat:'once',steps:[...m.steps]});break;
  }
  case 'open-ritual':{
   const i=s.items.find(x=>x.id===id),d=el.dataset.occurrence||key;
   if(i?.steps?.length&&validDate(d)&&occurs(i,d)){ritual={id,day:d};open('ritual');}break;
  }
  case 'finish-ritual':{
   const i=s.items.find(x=>x.id===id);if(!i?.steps?.length||!occurs(i,key))break;
   const remaining=i.steps.length-(s.rituals[org.occurrenceKey(id,key)]?.length??0);
   if(remaining&&!confirm('Marcar os passos restantes como feitos?'))break;
   const copy=clone();org.setStep(copy,id,key,0,true);
   i.steps.forEach((_,index)=>org.setStep(copy,id,key,index,true));
   if(await save(copy)){render();notice('Ritual concluído');}break;
  }
  case 'hide-quote':quoteHiddenOn=date();try{sessionStorage.setItem('ritmo.hide-quote',quoteHiddenOn);}catch{}render();break;
  case 'open-calendar':mode='day';setDay(date(),false);main('calendar');break;
  case 'calendar-mode':mode=el.dataset.mode;gridScroll=null;render(true);break;
  case 'go-today':setDay(date());break;
  case 'day':setDay(key);break;
  case 'open-day':mode='day';setDay(key);break;
  case 'period':shiftPeriod(Number(dir));break;
  case 'jump-date':pickerMonth=month;open('date-jump');break;
  case 'pick-day':pickDay(key);break;
  case 'picker-month':switchPickerMonth(Number(dir));break;
  case 'new':case 'new-slot':{
   const anchor=time||'',endTime=anchor?fromMinutes(toMinutes(anchor)+30):'';
   openItem({title:stage?HAIR.find(x=>x.id===stage).name+' capilar':'',date:key||(panel==='quick'?quickDate:date()),time:anchor,endTime,repeat:'once',group:group||'pessoal',type:el.dataset.kind||'reminder',stage:stage||''});
   break;
  }
  case 'edit':{const i=s.items.find(x=>x.id===id);if(i)openItem(i,el.dataset.occurrence);break;}
  case 'when':captureItem();draftWhen={...item};pickerMonth=item.date.slice(0,7);showMonth=false;open('when');break;
  case 'toggle-month':readWhen();showMonth=!showMonth;render();break;
  case 'quick-time':readWhen();applyStart(time);render();break;
  case 'duration':{
   readWhen();const len=Number(el.dataset.value),start=toMinutes(draftWhen.time);
   if(len>0&&start===null){error(root.querySelector('#when-form'),'Escolha a hora de início primeiro.');break;}
   if(len>0&&start+len>=1440){error(root.querySelector('#when-form'),'Escolha uma duração que termine no mesmo dia.');break;}
   draftWhen.endTime=len?fromMinutes(start+len):'';render();break;
  }
  case 'no-time':draftWhen.time='';draftWhen.endTime='';render();break;
  case 'delete-item':{
   if(!confirm('Excluir esta atividade e todas as repetições?'))break;
   const copy=clone();copy.items=copy.items.filter(i=>i.id!==id);delete copy.completed[id];
   const hasNotes=copy.notes.some(n=>n.link?.activityId===id);
   if(await save(copy)){close();notice(hasNotes?'Atividade excluída. Notas mantidas como avulsas.':'Atividade excluída');}break;
  }
  case 'hair':case 'cycle':case 'cycle-date':case 'cycle-reminder':open(action);break;
  case 'cycle-end':if(store.data.cycle.dates.includes(key)){cycleStart=key;open(action);}break;
  case 'group':groupId=group;open('group');break;
  case 'new-group':open('group-form');break;
  case 'copy-activity':{
   const source=s.items.find(i=>i.id===id);if(!source)break;
   captureItem();copySource=source;copyDates=new Set();pickerMonth=(selected||source.date).slice(0,7);open('copy');break;
  }
  case 'copy-day':addCopyDate(key);break;
  case 'copy-month':switchPickerMonth(Number(dir));break;
  case 'new-note':note=blankNote();noteOccurrence='';pendingCheck='';open('note');break;
  case 'activity-note':{
   captureItem();
   const source=s.items.find(i=>i.id===item.id);if(!source)break;
   note=blankNote();noteOccurrence=itemOccurrence;pendingCheck='';
   if(source.repeat==='once'){note.link=normalizeLink({activityId:source.id},source);open('note');}
   else beginScope(source,itemOccurrence,true);
   break;
  }
  case 'link-picker':pendingCheck=updateNoteDraft();linkQuery='';open('link-picker');root.querySelector('#link-search')?.focus();break;
  case 'choose-link':{
   const source=s.items.find(i=>i.id===id);if(!source)break;
   if(source.repeat==='once'){note.link=normalizeLink({activityId:source.id},source);close();showNoteCheck();}
   else beginScope(source,note.link?.activityId===id&&note.link.date||noteOccurrence,false);
   break;
  }
  case 'unlink':note.link=null;close();showNoteCheck();break;
  case 'open-note':{
   const current=s.notes.find(x=>x.id===id);if(current){if(panel==='item')captureItem();noteOccurrence=panel==='item'?itemOccurrence:'';pendingCheck='';note=structuredClone(current);open('note');}break;
  }
  case 'notes-filter':noteFilters.pinned=el.dataset.filter==='pinned';noteFilters.scope=noteFilters.pinned?'all':el.dataset.filter;render();root.querySelector(`[data-filter="${el.dataset.filter}"]`)?.focus({preventScroll:true});break;
  case 'add-check':addCheck();break;
  case 'remove-check':{
   const pending=updateNoteDraft();note.checks=note.checks.filter(c=>c.id!==id);render();
   root.querySelector('[name="check"]').value=pending;break;
  }
  case 'delete-note':{
   if(!confirm('Excluir esta nota e seu checklist?'))break;
   const copy=clone();copy.notes=copy.notes.filter(n=>n.id!==note.id);
   if(await save(copy)){if(!copy.notes.some(n=>n.tag===noteFilters.tag))noteFilters.tag='';close();notice('Nota excluída');}break;
  }
  case 'clear-reminder':{const copy=clone();copy.cycle.reminder=null;if(await save(copy)){render();notice('Lembrete desativado');}break;}
  case 'delete-cycle':{
   if(!confirm('Apagar este registro do ciclo neste aparelho?'))break;
   const copy=clone();copy.cycle.dates=copy.cycle.dates.filter(d=>d!==key);delete copy.cycle.ends[key];
   if(await save(copy)){render();notice('Registro excluído');}break;
  }
  case 'install':void showInstall();break;
 }
});
root.addEventListener('input',ev=>{
 rapunzel.edit(ev.target);
 const el=ev.target;
 if(el.form?.id==='cycle-date-form'&&el.name==='date')el.form.elements.end.min=el.value||'2000-01-01';
 if(el.id==='link-search'){linkQuery=el.value;root.querySelector('#link-results').innerHTML=notebook.activityChoices(store.data,linkQuery,note.link?.activityId);}
 if(el.id==='notes-search'){noteFilters.query=el.value;refreshNotes();}
 if(panel==='prefs'&&el.name==='name'){
  for(const n of root.querySelectorAll('[data-greeting-hour]'))n.textContent=welcome(new Date(2026,5,16,Number(n.dataset.greetingHour)),el.value.trim()).greeting;
 }
});
// Some mobile date pickers allow typing outside the native min/max range.
function checkPeriod(form,changed){
 const end=form.elements.end,start=form.elements.date?.value||cycleStart,today=date();
 end.max=today;
 end.min=start||'2000-01-01';
 if(form.elements.date)form.elements.date.max=today;
 if(end.value&&!validCycleEnd(start,end.value,today)){
  error(form,'O fim deve estar entre a data de início e hoje.');
  // Reject the selection immediately. Never silently clear an existing end.
  if(changed)end.value=end.dataset.lastValid??end.defaultValue;
  return false;
 }
 end.dataset.lastValid=end.value;
 form.querySelector('.form-error').hidden=true;
 return true;
}
root.addEventListener('change',async ev=>{
 if(ev.target.form?.id==='rap-start'){rapunzel.configure(ev.target.form);return;}
 const el=ev.target;
 if(['cycle-date-form','cycle-end-form'].includes(el.form?.id))checkPeriod(el.form,true);
 if(el.name==='scope'&&panel==='note-scope'){
  const field=root.querySelector('#note-scope-day'),day=field.querySelector('input');
  field.hidden=el.value!=='day';day.disabled=field.hidden;
 }
 if(el.id==='notes-tag'){noteFilters.tag=el.value;refreshNotes();}
 if(panel==='note'&&el.name==='done'){
  const list=root.querySelectorAll('[name="done"]');
  root.querySelector('#note-check-progress').textContent=[...list].filter(i=>i.checked).length+' de '+list.length+' marcados';
 }
 if(panel==='move'&&el.name==='dest'){const ctrl=root.querySelector('#move-custom'),day=ctrl.querySelector('input');ctrl.hidden=el.value!=='custom';day.disabled=ctrl.hidden;day.required=!ctrl.hidden;}
 if(panel==='item'&&el.name==='type')root.querySelector('#ritual-fields').hidden=el.value!=='ritual';
 if(el.dataset.action==='ritual-step'&&!saving){
  const {id,date:key,step}=el.dataset,copy=clone();
  if(org.setStep(copy,id,key,Number(step),el.checked)&&await save(copy)){
   render();root.querySelector(`[data-action="ritual-step"][data-step="${step}"]`)?.focus({preventScroll:true});
  }else el.checked=!el.checked;
  return;
 }
 if(panel==='item'&&el.name==='repeat')root.querySelector('#repeat-days').hidden=el.value!=='weekdays';
 if(panel==='item'&&el.name==='group')document.querySelector('#hair-field').hidden=el.value!=='cuidado';
 if(panel==='when'&&el.name==='time'){
  applyStart(el.value);root.querySelector('#when-form').elements.endTime.value=draftWhen.endTime;updateWhenSummary();
 }else if(panel==='when'&&el.name==='endTime'){draftWhen.endTime=el.value;updateWhenSummary();}
 if(saving&&el.matches('[data-meal-done],[data-set-index],[data-meal-check],[data-work-check],[data-action="toggle"],[data-action="ritual-step"]')){
  el.checked=!el.checked;return;
 }
 if(el.dataset.mealDone!==undefined){if(!saving)await meals.complete(el);return;}
 if(el.dataset.setIndex!==undefined){if(!saving)await workouts.markSet(el);return;}
 if(el.dataset.workCheck!==undefined){if(!saving)await workouts.toggle(el);return;}
 if(el.dataset.mealCheck!==undefined){if(!saving)await meals.toggle(el);return;}
 if(el.dataset.action!=='toggle'||saving)return;
 const {id,date:key}=el.dataset,copy=clone(),days=new Set(copy.completed[id]??[]);
 if(el.checked)days.add(key);else days.delete(key);
 copy.completed[id]=[...days];
 const ii=copy.items.find(x=>x.id===id);
 if(ii?.steps?.length){const k=org.occurrenceKey(id,key);if(el.checked)copy.rituals[k]=ii.steps.map((_,index)=>index);else delete copy.rituals[k];}
 if(await save(copy)){render();root.querySelectorAll('input[data-action="toggle"]').forEach(x=>{if(x.dataset.id===id)x.focus({preventScroll:true});});notice(el.checked?'Atividade concluída':'Atividade reaberta');}
 else el.checked=!el.checked;
});
root.addEventListener('submit',async ev=>{
 ev.preventDefault();if(saving)return;
 const f=ev.target,fd=new FormData(f),copy=clone();
 if(f.id.startsWith('rap-')){await rapunzel.submit(f,fd,copy);return;}
 if(f.id.startsWith('well-')){await wellness.submit(f,fd,copy);return;}
 if(f.id.startsWith('work-')){await workouts.submit(f,fd,copy);return;}
 if(f.id.startsWith('meal-')){await meals.submit(f,fd,copy);return;}
 const key=value(fd,'date'),time=value(fd,'time');let message;
 if(['cycle-date-form','cycle-end-form'].includes(f.id)&&!checkPeriod(f,false))return;
 if(f.id==='priority-form'){
  if(!org.setPriorities(copy,date(),fd.getAll('priority')))return error(f,'Marque no máximo 3 atividades.');
  if(await save(copy,f)){close();notice('Prioridades salvas');}return;
 }
 if(f.id==='capture-form'){
  const title=value(fd,'text').trim();
  if(!title||title.length>100)return error(f,'Escreva sua ideia em até 100 caracteres.');
  if(copy.inbox.length>=200)return error(f,'Organize um item antes de adicionar outro. O limite é 200.');
  copy.inbox.unshift({id:freshId(),text:title,createdAt:Date.now()});
  if(await save(copy,f)){if(panel==='quick')close();else render();root.querySelector('#capture-form input')?.focus({preventScroll:true});notice('Anotação guardada');}return;
 }
 if(f.id==='move-form'){
  const dest=value(fd,'dest'),resolved=dest==='custom'?key:dest;
  if(await move(moveTarget.item.id,moveTarget.day,resolved,f)){close();}return;
 }
 if(f.id==='review-form'){
  if(reviewDay!==date())return error(f,'Virou o dia. Volte e abra a revisão novamente.');
  const pending=ov.reviewList(copy,reviewDay).filter(i=>!org.did(copy,i.id,reviewDay));let conflict=false;
  for(const i of pending){
   const decision=value(fd,'move-'+i.id);
   if(!['tomorrow','soon'].includes(decision))continue;
   const dest=decision==='soon'?'soon':addDays(reviewDay,1);
   if(org.clash(copy,i,dest))conflict=true;
   if(!org.moveOccurrence(copy,i.id,reviewDay,dest,freshId))return error(f,'Não foi possível aplicar todos os ajustes. Nenhuma atividade foi alterada.');
  }
  if(conflict&&!confirm('Há atividades no mesmo horário amanhã. Salvar a revisão mesmo assim?'))return;
  if(!copy.reviewed.includes(reviewDay))copy.reviewed.push(reviewDay);
  if(await save(copy,f)){close();notice('Revisão salva');}return;
 }
 if(f.id==='model-form'){
  const title=value(fd,'title').trim(),group=value(fd,'group'),steps=stepsFrom(value(fd,'steps'));
  if(!title||title.length>100||!steps.length||steps.length>20||steps.some(s=>s.length>100)||!copy.groups.some(g=>g.id===group))return error(f,'Use até 20 passos, com até 100 caracteres cada.');
  if(!model.id&&copy.models.length>=60)return error(f,'Você chegou ao limite de modelos.');
  const data={id:model.id||freshId(),title,group,steps};
  copy.models=model.id?copy.models.map(m=>m.id===data.id?data:m):[...copy.models,data];
  if(await save(copy,f)){model=data;close();notice('Modelo salvo');}return;
 }
 if(f.id==='copy-form'){
  const plan=copyPlan(copySource,[...copyDates],copy.items);
  if(!plan.dates.length)return error(f,'Selecione datas em que esta atividade ainda não existe.');
  if(copy.items.length+plan.dates.length>1000)return error(f,'Você chegou ao limite de 1.000 atividades.');
  copy.items.push(...copiesFor(copySource,plan.dates,freshId));
  if(await save(copy,f)){
   close();
   notice(plan.dates.length===1?'1 cópia criada':plan.dates.length+' cópias criadas');
  }
  return;
 }
 if(f.id==='note-scope-form'){
  const scope=value(fd,'scope'),day=value(fd,'day');
  const link=normalizeLink({activityId:linkTarget.id,scope,date:day},linkTarget);
  if(!link)return error(f,'A atividade não acontece nesse dia. Escolha outra data ou use todas as repetições.');
  note.link=link;
  if(scopeFromItem){panel='note';render(true);}
  else{stack.pop();close();showNoteCheck();}
  return;
 }
 if(f.id==='note-form'){
  const pending=updateNoteDraft();const checks=[...note.checks];
  if(pending){
   if(checks.length>=80||pending.length>200)return error(f,'Use até 80 itens e 200 caracteres por item.');
   checks.push({id:freshId(),text:pending,done:false});
  }
  if(!note.title.trim()&&!note.body.trim()&&!checks.length)return error(f,'Escreva um título, uma anotação ou um item.');
  if(!note.id&&copy.notes.length>=200)return error(f,'Você chegou ao limite de 200 notas.');
  const link=normalizeLink(note.link,copy.items.find(i=>i.id===note.link?.activityId));
  if(note.link&&!link)return error(f,'Este vínculo não é mais válido. Escolha outra atividade ou salve como nota avulsa.');
  const data={...note,link,checks,title:note.title.trim(),tag:note.tag.trim(),id:note.id||freshId(),updatedAt:Date.now()};
  copy.notes=note.id?copy.notes.map(n=>n.id===note.id?data:n):[data,...copy.notes];
  if(await save(copy,f)){
   if(noteFilters.tag&&noteFilters.tag!==data.tag)noteFilters.tag='';
   if(noteFilters.pinned&&!data.pinned)noteFilters.pinned=false;
   if((noteFilters.scope==='linked'&&!data.link)||(noteFilters.scope==='loose'&&data.link))noteFilters.scope='all';
   noteFilters.query='';close();notice('Nota salva');
  }
  return;
 }
 if(f.id==='when-form'){
   readWhen();const {date:key,time:a,endTime:b}=draftWhen;
   if(!validDate(key)||(a&&!validTime(a))||(b&&(!a||!validTime(b)||b<=a)))return error(f,'O fim precisa ser depois do início e no mesmo dia.');
   Object.assign(item,{date:key,time:a,endTime:b,bucket:''});close();return;
 }
 if(f.id==='item-form'){
  captureItem();
  const {id=freshId(),title,date:key,time,endTime,group,repeat,type}={...item,title:item.title.trim()};
  const updated={...item,id,title};
  if(!title||title.length>100||!validDate(key)||(time&&!validTime(time))||(endTime&&(!time||!validTime(endTime)||endTime<=time))||!Object.hasOwn(REPEATS,repeat)||!Object.hasOwn(TYPES,type)||!copy.groups.some(g=>g.id===group))return error(f,'Confira o título, a data e os demais campos.');
  if(type==='appointment'&&!time)return error(f,'Escolha um horário em Quando para criar o compromisso.');
  if(type==='ritual'&&(!updated.steps.length||updated.steps.length>20||updated.steps.some(s=>s.length>100)))return error(f,'Informe de 1 a 20 passos, com até 100 caracteres por linha.');
  if(type!=='ritual')updated.steps=[];
  if(updated.bucket&&repeat!=='once')return error(f,'Defina uma data em Quando antes de repetir a atividade.');
  if(repeat==='weekdays'&&!updated.weekdays.length)return error(f,'Marque pelo menos um dia da semana.');
  if(repeat!=='weekdays')updated.weekdays=[];
  const prev=copy.items.find(i=>i.id===id);
  if(!prev&&copy.items.length>=1000)return error(f,'Você chegou ao limite de 1.000 atividades.');
  if(item.captureId){
   if(!copy.inbox.some(x=>x.id===item.captureId))return error(f,'A anotação já foi organizada. Volte para a Caixa de entrada.');
   copy.inbox=copy.inbox.filter(x=>x.id!==item.captureId);delete updated.captureId;
  }
  if(prev&&JSON.stringify(prev.steps||[])!==JSON.stringify(updated.steps)){
   const touched=Object.keys(copy.rituals).filter(k=>k.startsWith(id+'@'));
   if(touched.length&&!confirm('Editar os passos vai limpar as marcações dos checklists em andamento. Atividades já concluídas continuam concluídas. Continuar?'))return;
   for(const k of touched)delete copy.rituals[k];
  }
  copy.items=prev?copy.items.map(i=>i.id===id?updated:i):[...copy.items,updated];
  if(prev&&(prev.date!==key||prev.repeat!==repeat))delete copy.completed[id];
  const unlinked=copy.notes.some(n=>n.link?.activityId===id&&!normalizeLink(n.link,updated));
  if(unlinked&&!confirm('Essa mudança deixa notas de dias que não fazem mais parte da atividade. Elas vão continuar no caderno como avulsas. Salvar mesmo assim?'))return;
  if(!await save(copy,f))return;
  if(active==='calendar'&&!stack.some(Boolean)){
   setDay(key,false);
   if(time&&mode!=='month'){gridScroll=Math.max(0,(toMinutes(time)-480)/60*46-110);highlight=id;}
  }
  if(item.captureId)captureSelected='';
  close();notice(prev?'Alterações salvas':type==='appointment'?'Compromisso salvo':type==='ritual'?'Ritual criado':type==='reminder'?'Lembrete salvo':'Tarefa salva');return;
 }else if(f.id==='prefs-form'){
  copy.prefs={name:value(fd,'name').trim().slice(0,36),showQuote:fd.has('quote')};message='Preferências salvas';
 }else if(f.id==='group-form'){
  const name=value(fd,'name').trim();
  if(!name||name.length>45)return error(f,'Informe um nome de até 45 caracteres.');
  if(copy.groups.length>=60)return error(f,'Você chegou ao limite de responsabilidades.');
  if(copy.groups.some(g=>g.name.localeCompare(name,'pt-BR',{sensitivity:'base'})===0))return error(f,'Essa responsabilidade já existe.');
  copy.groups.push({id:freshId(),name});message='Responsabilidade criada';
 }else if(f.id==='cycle-date-form'){
  if(!validDate(key)||key>date())return error(f,'Escolha uma data válida que não seja futura.');
  if(copy.cycle.dates.includes(key))return error(f,'Essa data já está registrada.');
  if(copy.cycle.dates.length>=300)return error(f,'Exclua um registro antigo para adicionar outro.');
  const end=value(fd,'end');
  if(end&&!validCycleEnd(key,end,date()))return error(f,'O fim deve estar entre a data de início e hoje.');
  copy.cycle.dates.push(key);
  if(end)copy.cycle.ends[key]=end;
  message=end?'Período registrado':'Início registrado';
 }else if(f.id==='cycle-end-form'){
  if(!copy.cycle.dates.includes(cycleStart))return error(f,'Este registro não está mais no histórico.');
  const end=value(fd,'end');
  if(end&&!validCycleEnd(cycleStart,end,date()))return error(f,'O fim deve estar entre a data de início e hoje.');
  if(end)copy.cycle.ends[cycleStart]=end;
  else delete copy.cycle.ends[cycleStart];
  message=end?'Data de fim salva':'Registro atualizado';
 }else if(f.id==='cycle-reminder-form'){
  if(!validDate(key)||key<date()||!validTime(time))return error(f,'Escolha uma data a partir de hoje e um horário válido.');
  copy.cycle.reminder={date:key,time};message='Lembrete pessoal salvo';
 }else return;
 if(await save(copy,f)){close();notice(message);}
});
root.addEventListener('keydown',ev=>{
 if(panel==='note'&&ev.target.name==='check'&&ev.key==='Enter'){ev.preventDefault();addCheck();}
});
setInterval(()=>{if(panel==='work-session'&&!document.hidden)workouts.tick();},1000);
function tick(){
 if(document.hidden||saving)return;
 const n=new Date();
 if((panel==='rap-plan'||panel?.startsWith('well-'))&&!privatePanels.has(panel)&&renderedDay!==keyOf(n))render();
 if(panel||renderedDay===keyOf(n)&&document.activeElement?.matches('button,input,select'))return;
 if(cue(store.data,n)!==renderedCue)render();
 const clock=root.querySelector('.now-line time');
 if(clock)clock.textContent=n.toLocaleTimeString('pt-BR',{hour:'2-digit',minute:'2-digit'});
}
document.addEventListener('visibilitychange',tick);setInterval(tick,15000);
if(store.readError)showStorage('O Ritmo não conseguiu abrir seus dados locais. Feche as outras abas e reabra. Não limpe os dados.');
else if(!await store.migrateLegacy())showStorage('Não foi possível atualizar a proteção dos dados. Feche as outras abas do Ritmo e tente novamente.');
try{quoteHiddenOn=sessionStorage.getItem('ritmo.hide-quote')||'';}catch{}
render();
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});
