import {HAIR,TYPES,REPEATS,keyOf,validDate,validTime,entriesFor,isDue,cycleDue,addDays,moveMonth,weekDates,toMinutes,fromMinutes,scheduleLabel,welcome} from './domain.mjs';
import {openStore,KEY} from './storage.mjs';
import * as view from './ui.mjs';

const root=document.querySelector('main'),navbar=document.querySelector('nav'),toast=document.querySelector('#toast'),storageAlert=document.querySelector('#storage-alert');
let local;try{local=window.localStorage;}catch{}
const store=openStore(local);
const display=matchMedia('(display-mode: standalone)');
const isInstalled=()=>display.matches||navigator.standalone===true;
const freshId=()=>crypto.randomUUID();
const date=()=>keyOf();
const clone=()=>structuredClone(store.data);
const value=(fd,n)=>String(fd.get(n)??'');
const privatePanels=new Set(['item','when','date-jump','prefs','group-form','cycle-date','cycle-reminder']);
let active='today',panel=null,stack=[],selected=date(),month=selected.slice(0,7),mode='week',period=0;
let item=null,draftWhen=null,groupId=null,pickerMonth=month,showMonth=false,quoteHiddenOn='',highlight='',pendingInstall=null;
let eventTimer,renderedCue,saving=false,gridScroll=null;
function notice(message){clearTimeout(eventTimer);toast.textContent=message;eventTimer=setTimeout(()=>{toast.textContent='';},3400);}
function showStorage(message){storageAlert.textContent=message;storageAlert.hidden=false;}
const error=(form,message)=>{const p=form.querySelector('.form-error');if(p){p.hidden=false;p.textContent=message;}};
async function save(copy,form){
 if(saving)return false;saving=true;
 try{
  const ok=await store.saveLocked(copy);
  if(ok){storageAlert.hidden=true;return true;}
  const message=store.lastError==='stale'
   ?'Outra aba atualizou o Ritmo. Sua alteração não foi salva. Confira os dados atualizados antes de tentar de novo.'
   :'O Ritmo não conseguiu salvar neste navegador. Não feche a tela se precisar copiar o que digitou.';
  showStorage(message);
  if(form)error(form,message);
  return false;
 }finally{saving=false;}
}
function cue(s,n){
 const d=keyOf(n);
 return JSON.stringify([d,welcome(n).period,cycleDue(s.cycle,n),entriesFor(s.items,active==='calendar'?selected:d).filter(x=>isDue(active==='calendar'?selected:d,x.endTime||x.time,n)).map(x=>x.id)]);
}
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
 root.innerHTML=panel==='item'?view.itemForm(s,item):
  panel==='when'?view.whenPicker(s,draftWhen,n,showMonth,pickerMonth):
  panel==='date-jump'?view.dateJump(s,selected,pickerMonth,d):
  panel==='prefs'?view.preferences(s):
  panel==='group-form'?view.groupForm():
  panel==='hair'?view.hair(s,d):
  panel==='group'?view.group(s,groupId,d):
  panel==='cycle'?view.cycle(s):
  panel==='cycle-date'||panel==='cycle-reminder'?view.cycleForm(s,d,panel==='cycle-reminder'):
  panel==='install'?view.install(/iP(hone|ad|od)/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)):
  active==='calendar'?view.calendar(s,selected,month,d,n,mode,period):
  active==='routines'?view.routines(s,d,isInstalled()):view.today(s,d,n,quoteHiddenOn===d);
 navbar.hidden=privatePanels.has(panel);
 navbar.innerHTML=view.nav(active);
 layoutTimeline();
 renderedCue=cue(s,n);
 if(focus){window.scrollTo(0,0);root.focus({preventScroll:true});}
}
function open(next){stack.push(panel);panel=next;render(true);}
function close(){panel=stack.pop()??null;render(true);}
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
function openItem(next){
 gridScroll=root.querySelector('.time-view')?.scrollTop??null;
 item={...next};open('item');
}
function captureItem(){
 const f=root.querySelector('#item-form'),fd=new FormData(f);
 const g=value(fd,'group');
 item={...item,title:value(fd,'title'),group:g,type:value(fd,'type'),repeat:value(fd,'repeat'),stage:g==='cuidado'?value(fd,'stage'):''};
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
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();pendingInstall=e;});
window.addEventListener('appinstalled',()=>{pendingInstall=null;if(panel==='install')close();else if(!privatePanels.has(panel))render();notice('Ritmo instalado');});
window.addEventListener('storage',e=>{
 if(e.key!==KEY&&e.key!==null)return;
 // Do not dismiss a form or silently rebase a draft the user is editing.
 if(!privatePanels.has(panel)&&!saving&&store.refresh())render();
});
display.addEventListener?.('change',()=>{if(!privatePanels.has(panel))render();});
async function showInstall(){
 if(!pendingInstall){open('install');return;}
 const installer=pendingInstall;pendingInstall=null;
 try{await installer.prompt();if((await installer.userChoice).outcome!=='accepted')open('install');}catch{open('install');}
}
document.addEventListener('click',async ev=>{
 const el=ev.target.closest('button[data-action],button[data-nav]');if(!el||saving)return;
 if(el.dataset.nav){main(el.dataset.nav);return;}
 const {action,id,date:key,time,group,stage,dir}=el.dataset;
 const s=store.data;
 switch(action){
  case 'back': if(panel==='item'&&store.lastError==='stale'&&store.refresh())storageAlert.hidden=true;close();break;
  case 'preferences':open('prefs');break;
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
   openItem({title:stage?HAIR.find(x=>x.id===stage).name+' capilar':'',date:key||date(),time:anchor,endTime,repeat:'once',group:group||'pessoal',type:'reminder',stage:stage||''});
   break;
  }
  case 'edit':{const i=s.items.find(x=>x.id===id);if(i)openItem(i);break;}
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
   if(await save(copy)){close();notice('Atividade excluída');}break;
  }
  case 'hair':case 'cycle':case 'cycle-date':case 'cycle-reminder':open(action);break;
  case 'group':groupId=group;open('group');break;
  case 'new-group':open('group-form');break;
  case 'clear-reminder':{const copy=clone();copy.cycle.reminder=null;if(await save(copy)){render();notice('Lembrete desativado');}break;}
  case 'delete-cycle':{
   if(!confirm('Apagar este registro do ciclo neste aparelho?'))break;
   const copy=clone();copy.cycle.dates=copy.cycle.dates.filter(d=>d!==key);
   if(await save(copy)){render();notice('Registro excluído');}break;
  }
  case 'install':void showInstall();break;
 }
});
root.addEventListener('input',ev=>{
 const el=ev.target;
 if(panel==='prefs'&&el.name==='name'){
  for(const n of root.querySelectorAll('[data-greeting-hour]'))n.textContent=welcome(new Date(2026,5,16,Number(n.dataset.greetingHour)),el.value.trim()).greeting;
 }
});
root.addEventListener('change',async ev=>{
 const el=ev.target;
 if(panel==='item'&&el.name==='group')document.querySelector('#hair-field').hidden=el.value!=='cuidado';
 if(panel==='when'&&el.name==='time'){
  applyStart(el.value);root.querySelector('#when-form').elements.endTime.value=draftWhen.endTime;updateWhenSummary();
 }else if(panel==='when'&&el.name==='endTime'){draftWhen.endTime=el.value;updateWhenSummary();}
 if(el.dataset.action!=='toggle'||saving)return;
 const {id,date:key}=el.dataset,copy=clone(),days=new Set(copy.completed[id]??[]);
 if(el.checked)days.add(key);else days.delete(key);
 copy.completed[id]=[...days];
 if(await save(copy)){render();root.querySelectorAll('input[data-action="toggle"]').forEach(x=>{if(x.dataset.id===id)x.focus({preventScroll:true});});notice(el.checked?'Atividade concluída':'Atividade reaberta');}
 else el.checked=!el.checked;
});
root.addEventListener('submit',async ev=>{
 ev.preventDefault();if(saving)return;
 const f=ev.target,fd=new FormData(f),copy=clone();
 const key=value(fd,'date'),time=value(fd,'time');let message;
 if(f.id==='when-form'){
   readWhen();const {date:key,time:a,endTime:b}=draftWhen;
   if(!validDate(key)||(a&&!validTime(a))||(b&&(!a||!validTime(b)||b<=a)))return error(f,'O fim precisa ser depois do início e no mesmo dia.');
   Object.assign(item,{date:key,time:a,endTime:b});close();return;
 }
 if(f.id==='item-form'){
  captureItem();
  const {id= freshId(),title,date:key,time,endTime,group,repeat,type}={...item,title:item.title.trim()};
  const updated={...item,id,title};
  if(!title||title.length>100||!validDate(key)||(time&&!validTime(time))||(endTime&&(!time||!validTime(endTime)||endTime<=time))||!Object.hasOwn(REPEATS,repeat)||!Object.hasOwn(TYPES,type)||!copy.groups.some(g=>g.id===group))return error(f,'Confira o título, a data e os demais campos.');
  const prev=copy.items.find(i=>i.id===id);
  if(!prev&&copy.items.length>=1000)return error(f,'Você chegou ao limite de 1.000 atividades.');
  copy.items=prev?copy.items.map(i=>i.id===id?updated:i):[...copy.items,updated];
  if(prev&&(prev.date!==key||prev.repeat!==repeat))delete copy.completed[id];
  if(!await save(copy,f))return;
  if(active==='calendar'&&!stack.some(Boolean)){
   setDay(key,false);
   if(time&&mode!=='month'){gridScroll=Math.max(0,(toMinutes(time)-480)/60*46-110);highlight=id;}
  }
  close();notice(prev?'Alterações salvas':type==='reminder'?'Lembrete salvo':'Tarefa salva');return;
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
  copy.cycle.dates.push(key);message='Início registrado';
 }else if(f.id==='cycle-reminder-form'){
  if(!validDate(key)||key<date()||!validTime(time))return error(f,'Escolha uma data a partir de hoje e um horário válido.');
  copy.cycle.reminder={date:key,time};message='Lembrete pessoal salvo';
 }else return;
 if(await save(copy,f)){close();notice(message);}
});
function tick(){
 if(document.hidden||panel||saving||document.activeElement?.matches('button,input,select'))return;
 const n=new Date();if(cue(store.data,n)!==renderedCue)render();
}
document.addEventListener('visibilitychange',tick);setInterval(tick,15000);
if(store.readError)showStorage('O Ritmo não conseguiu abrir seus dados locais. Reabra a aba para tentar novamente.');
try{quoteHiddenOn=sessionStorage.getItem('ritmo.hide-quote')||'';}catch{}
render();
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});
