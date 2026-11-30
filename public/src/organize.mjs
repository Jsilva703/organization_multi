import {addDays,entriesFor,occurs,validDate,weekDates,hasOverlap} from './domain.mjs';

export const BUCKETS={soon:'Em breve',someday:'Algum dia'};
export const LOOKBACK=30;
export const DEFAULT_MODELS=[
 {id:'hair-kit',title:'Lavagem do cabelo',group:'cuidado',steps:['Separar os produtos','Fazer a hidratação','Finalizar o cabelo']},
 {id:'week-kit',title:'Preparar a semana',group:'pessoal',steps:['Revisar o calendário','Escolher as prioridades','Organizar a bolsa','Separar o que ficou pendente']},
];
export const occurrenceKey=(id,day)=>id+'@'+day;
export const did=(s,id,day)=>(s.completed[id]??[]).includes(day);
export function overdue(s,today){
 const out=[];
 // Include all one-off tasks, but limit recurring history and surface only its latest pending day.
 for(const item of s.items){
  if(item.bucket||item.date>=today)continue;
  if(item.repeat==='once'){
   if(!did(s,item.id,item.date))out.push({item,day:item.date});
   continue;
  }
  const pattern={...item,skips:[]};
  for(let n=1;n<=LOOKBACK;n++){
   const day=addDays(today,-n);if(day<item.date)break;
   if(occurs(pattern,day)){if(occurs(item,day)&&!did(s,item.id,day))out.push({item,day});break;}
  }
 }
 return out.sort((a,b)=>b.day.localeCompare(a.day)||a.item.title.localeCompare(b.item.title,'pt-BR'));
}
export function dayPriorities(s,day){const byId=new Map(entriesFor(s.items,day).map(i=>[i.id,i]));return (s.priorities[day]||[]).map(id=>byId.get(id)).filter(Boolean);}
export const weekPlan=(s,start)=>weekDates(start).map(day=>({day,items:entriesFor(s.items,day)}));
export const clash=(s,item,dest)=>!Object.hasOwn(BUCKETS,dest)&&hasOverlap(s.items,dest,{...item,id:item.repeat==='once'?item.id:''});
export function setPriorities(s,day,ids){
 const possible=new Set(entriesFor(s.items,day).map(i=>i.id)),chosen=[...new Set(ids)].filter(id=>possible.has(id));
 if(chosen.length>3)return false;
 if(chosen.length)s.priorities[day]=chosen;else delete s.priorities[day];return true;
}
export function convertCapture(s,id,type,today,makeId){
 const next=s.inbox.find(i=>i.id===id);
 if(!next||!['task','appointment','note'].includes(type))return null;
 if(type==='note'){
  if(s.notes.length>=200)return null;
  const note={id:makeId(),title:next.text,body:'',tag:'',pinned:false,checks:[],link:null,updatedAt:Date.now()};
  s.notes.unshift(note);s.inbox=s.inbox.filter(i=>i.id!==id);return note;
 }
 if(s.items.length>=1000||type==='appointment')return null;
 const item={id:makeId(),title:next.text,type:'task',group:'pessoal',stage:'',repeat:'once',date:today,time:'',endTime:'',weekdays:[],bucket:'soon'};
 s.items.push(item);s.inbox=s.inbox.filter(i=>i.id!==id);return item;
}
export function moveOccurrence(s,id,day,dest,makeId){
 const item=s.items.find(i=>i.id===id),bucket=Object.hasOwn(BUCKETS,dest)?dest:'';
 if(!item||!validDate(day)||(!bucket&&!validDate(dest))||(!item.bucket&&!occurs(item,day))||
  (item.bucket&&day!==item.date)||did(s,id,day)||(!bucket&&!item.bucket&&day===dest)||item.bucket&&item.bucket===bucket)return null;
 const series=item.repeat!=='once';
 if(series&&(s.items.length>=1000||(item.skips||[]).length>=3650))return null;
 const target={...item,date:bucket?day:dest,bucket,repeat:'once',weekdays:[],skips:[]};
 if(series){
  target.id=makeId();
  target.origin={id,date:day};
  item.skips=[...(item.skips||[]),day];s.items.push(target);
  for(const n of s.notes)if(n.link?.activityId===id&&n.link.scope==='day'&&n.link.date===day)n.link={activityId:target.id,scope:'activity'};
 }else Object.assign(item,target);
 const prev=occurrenceKey(id,day),next=occurrenceKey(target.id,target.date);
 if(prev!==next&&Object.hasOwn(s.rituals,prev)){
  s.rituals[next]=s.rituals[prev];delete s.rituals[prev];
 }
 if(!bucket&&s.priorities[day]?.includes(id)&&!(s.priorities[dest]||[]).includes(target.id)&&(s.priorities[dest]?.length??0)<3)
  s.priorities[dest]=[...(s.priorities[dest]||[]),target.id];
 if(s.priorities[day])s.priorities[day]=s.priorities[day].filter(x=>x!==id);
 return target;
}
export function setStep(s,id,day,index,on){
 const item=s.items.find(i=>i.id===id);
 if(!item?.steps?.length||!occurs(item,day)||!Number.isInteger(index)||index<0||index>=item.steps.length)return false;
 const k=occurrenceKey(id,day), steps=new Set(s.rituals[k]??[]);
 const complete=new Set(s.completed[id]??[]);
 if(complete.has(day))item.steps.forEach((_,i)=>steps.add(i));
 if(on)steps.add(index);else steps.delete(index);
 s.rituals[k]=[...steps];
 if(steps.size===item.steps.length)complete.add(day);else complete.delete(day);
 s.completed[id]=[...complete];return true;
}
