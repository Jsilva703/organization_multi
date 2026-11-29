import {HAIR,TYPES,REPEATS,keyOf,validDate,validTime,entriesFor,isDue,cycleDue} from './domain.mjs';
import {openStore} from './storage.mjs';
import * as view from './ui.mjs';

const root=document.querySelector('main'), navbar=document.querySelector('nav'), toast=document.querySelector('#toast');
const storageAlert=document.querySelector('#storage-alert');
let local;
try{local=window.localStorage;}catch{}
const store=openStore(local);
const display=matchMedia('(display-mode: standalone)');
const isInstalled=()=>display.matches||navigator.standalone===true;
let pendingInstall,eventTimer, renderedCue;
let active='today', panel=null, stack=[];
let selected=keyOf(), month=selected.slice(0,7);
let currentItem=null, currentGroup=null;
const date=()=>keyOf();
const value=(fd,n)=>String(fd.get(n)??'');
const freshId=()=>crypto.randomUUID();
const clone=()=>structuredClone(store.data);
function notice(message){
 clearTimeout(eventTimer);toast.textContent=message;
 eventTimer=setTimeout(()=>{toast.textContent='';},3200);
}
function save(data){
 const okay=store.save(data);storageAlert.hidden=okay;
 return okay;
}
const error=(form,message)=>{const p=form.querySelector('.form-error');p.hidden=false;p.textContent=message;};
const formNames=['item','group-form','cycle-date','cycle-reminder'];
function cue(s,d,n){
 return JSON.stringify([d,cycleDue(s.cycle,n),entriesFor(s.items,active==='calendar'?selected:d).filter(x=>x.type==='reminder'&&isDue(active==='calendar'?selected:d,x.time,n)).map(x=>x.id)]);
}
function render(focus=false){
 const s=store.data,n=new Date(),d=keyOf(n);
 root.innerHTML=panel==='item'?view.itemForm(s,currentItem):
 panel==='group-form'?view.groupForm():
 panel==='hair'?view.hair(s,d):
 panel==='group'?view.group(s,currentGroup,d):
 panel==='cycle'?view.cycle(s):
 panel==='cycle-date'||panel==='cycle-reminder'?view.cycleForm(s,d,panel==='cycle-reminder'):
 panel==='install'?view.install(/iP(hone|ad|od)/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)):
 active==='calendar'?view.calendar(s,selected,month,d,n):
 active==='routines'?view.routines(s,d,isInstalled()):
 view.today(s,d,n);
 navbar.hidden=formNames.includes(panel);
 navbar.innerHTML=view.nav(active);
 renderedCue=cue(s,d,n);
 if(focus){window.scrollTo(0,0);root.focus({preventScroll:true});}
}
function open(next){stack.push({panel,currentGroup,currentItem});panel=next;render(true);}
function close(){
 const previous=stack.pop();
 ({panel,currentItem,currentGroup}=previous??{panel:null,currentItem:null,currentGroup:null});render(true);
}
function main(next){
 active=next;panel=null;stack=[];render(true);
}
function selectDay(key){
 selected=key;month=key.slice(0,7);render();
 root.querySelector('.calendar-grid button[aria-pressed="true"]')?.focus({preventScroll:true});
}
window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();pendingInstall=event;});
window.addEventListener('appinstalled',()=>{pendingInstall=null;if(panel==='install')close();else if(!formNames.includes(panel))render();notice('Ritmo instalado');});
display.addEventListener?.('change',()=>{if(!formNames.includes(panel))render();});
async function showInstall(){
 if(!pendingInstall){open('install');return;}
 const event=pendingInstall;pendingInstall=null;
 try{await event.prompt();const answer=await event.userChoice;if(answer.outcome!=='accepted')open('install');}
 catch{open('install');}
}
document.addEventListener('click',event=>{
 const el=event.target.closest('button[data-action],button[data-nav]');if(!el)return;
 if(el.dataset.nav){main(el.dataset.nav);return;}
 const {action,id,date:key,group,stage,month:requested}=el.dataset;
 const state=store.data;
 switch(action){
 case 'back': close();break;
 case 'new':{
   const seed={title:stage?HAIR.find(x=>x.id===stage).name+' capilar':'',date:key||date(),time:'',type:'reminder',repeat:'once',group:group||'pessoal',stage:stage||''};
   stack.push({panel,currentItem,currentGroup});currentItem=seed;panel='item';render(true);break;
 }
 case 'edit':{
   const item=state.items.find(i=>i.id===id);if(!item)break;
   stack.push({panel,currentItem,currentGroup});currentItem=item;panel='item';render(true);break;
 }
 case 'delete-item':{
   if(!confirm('Excluir esta atividade e todas as repetições?'))break;
   const copy=clone();copy.items=copy.items.filter(i=>i.id!==id);delete copy.completed[id];
   if(save(copy)){close();notice('Atividade excluída');} break;
 }
 case 'day': selectDay(key);break;
 case 'month':{
   if(!validDate(requested+'-01'))break;
   month=requested;selected=month+'-01';
   if(month===date().slice(0,7))selected=date();
   const direction=el.getAttribute('aria-label');render();
   root.querySelector(`[aria-label="${direction}"]`)?.focus({preventScroll:true});break;
 }
 case 'hair':case 'cycle':case 'cycle-date':case 'cycle-reminder':open(action);break;
 case 'group':stack.push({panel,currentGroup,currentItem});currentGroup=group;panel='group';render(true);break;
 case 'new-group':open('group-form');break;
 case 'clear-reminder':{
   const copy=clone();copy.cycle.reminder=null;
   if(save(copy)){render();notice('Lembrete desativado');}break;
 }
 case 'delete-cycle':{
   if(!confirm('Apagar este registro do ciclo neste aparelho?'))break;
   const copy=clone();copy.cycle.dates=copy.cycle.dates.filter(d=>d!==key);
   if(save(copy)){render();notice('Registro excluído');}break;
 }
 case 'install':void showInstall();break;
 }
});
root.addEventListener('change',event=>{
 const el=event.target;
 if(el.name==='group'){document.querySelector('#hair-field').hidden=el.value!=='cuidado';}
 if(el.dataset.action!=='toggle')return;
 const id=el.dataset.id,key=el.dataset.date,copy=clone();
 const days=new Set(copy.completed[id]??[]);
 if(el.checked)days.add(key);else days.delete(key);
 copy.completed[id]=[...days];
 if(save(copy)){
   render();
   root.querySelectorAll('input[data-action="toggle"]').forEach(x=>{if(x.dataset.id===id)x.focus({preventScroll:true});});
   notice(el.checked?'Atividade concluída':'Atividade reaberta');
 }else el.checked=!el.checked;
});
root.addEventListener('submit',event=>{
 event.preventDefault();const f=event.target;const data=new FormData(f),copy=clone();
 const key=value(data,'date'),time=value(data,'time');let message;
 if(f.id==='item-form'){
   const id=f.dataset.id||freshId(),title=value(data,'title').trim(),group=value(data,'group'),repeat=value(data,'repeat'),type=value(data,'type'),stage=group==='cuidado'?value(data,'stage'):'';
   if(!title||title.length>100||!validDate(key)||(time&&!validTime(time))||!Object.hasOwn(REPEATS,repeat)||!Object.hasOwn(TYPES,type)||!copy.groups.some(g=>g.id===group))return error(f,'Confira o título, a data e os demais campos.');
   if(!f.dataset.id&&copy.items.length>=1000)return error(f,'Você chegou ao limite de 1.000 atividades.');
   const item={id,title,date:key,time,group,repeat,type,stage};
   const previous=copy.items.find(i=>i.id===id);
   copy.items=previous?copy.items.map(i=>i.id===id?item:i):[...copy.items,item];
   // Keep history when editing text; a new recurrence schedule starts over.
   if(previous&&(previous.date!==key||previous.repeat!==repeat))delete copy.completed[id];
   message=previous?'Alterações salvas':type==='reminder'?'Lembrete salvo':'Tarefa salva';
 }else if(f.id==='group-form'){
   const name=value(data,'name').trim();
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
 if(!save(copy))return error(f,'Não foi possível salvar neste navegador.');
 close();notice(message);
});
function tick(){
 if(document.hidden||panel||document.activeElement?.matches('button,input,select'))return;
 const n=new Date();if(cue(store.data,keyOf(n),n)!==renderedCue)render();
}
document.addEventListener('visibilitychange',tick);setInterval(tick,15000);
if(store.readError)storageAlert.hidden=false;
render();
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{});
