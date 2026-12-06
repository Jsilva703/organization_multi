export const DEFAULT_GROUPS = [
  {id:'cuidado', name:'Cuidado pessoal'}, {id:'casa', name:'Casa'}, {id:'pessoal', name:'Pessoal'}
];
export const HAIR = [
  {id:'hidratacao',name:'Hidratação'}, {id:'nutricao',name:'Nutrição'}, {id:'reconstrucao',name:'Reconstrução'}
];
export const REPEATS = {once:'Não repetir',daily:'Todo dia',weekly:'Toda semana',weekdays:'Dias específicos da semana',monthly:'Todo mês'};
export const TYPES = {task:'Tarefa',reminder:'Lembrete',appointment:'Compromisso',ritual:'Ritual'};
const pad = n => String(n).padStart(2,'0');
export const keyOf = (date=new Date()) => [date.getFullYear(),pad(date.getMonth()+1),pad(date.getDate())].join('-');
export const dateOf = key => {
  const [y,m,d]=key.split('-').map(Number);
  // Noon, in local time: day arithmetic must not slide around DST boundaries.
  return new Date(y,m-1,d,12);
};
export const validDate = key => typeof key==='string' && /^[2-9]\d{3}-\d\d-\d\d$/.test(key) && keyOf(dateOf(key))===key;
export const validTime = value => /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
export function addDays(key,number) {
  const date=dateOf(key); date.setDate(date.getDate()+number); return keyOf(date);
}
const utcDay = key => {
  const [y,m,d]=key.split('-').map(Number); return Date.UTC(y,m-1,d)/86400000;
};
export function occurs(item,key) {
  if (item.bucket || key<item.date || item.skips?.includes(key)) return false;
  if (item.repeat==='once') return key===item.date;
  if (item.repeat==='daily') return true;
  if (item.repeat==='weekly') return (utcDay(key)-utcDay(item.date))%7===0;
  if (item.repeat==='weekdays') return normalizeWeekdays(item.weekdays).includes(dateOf(key).getDay());
  if (item.repeat==='monthly') {
    const date=dateOf(key);
    const last=new Date(date.getFullYear(),date.getMonth()+1,0).getDate();
    return date.getDate()===Math.min(dateOf(item.date).getDate(),last);
  }
  return false;
}
export function entriesFor(items,key) {
  return items.filter(item=>occurs(item,key)).sort((a,b)=>(a.time||'99:99').localeCompare(b.time||'99:99')||a.title.localeCompare(b.title,'pt-BR'));
}
export function monthGrid(month) {
  const first=month+'-01'; const d=dateOf(first);
  const offset=(d.getDay()+6)%7;
  const last=new Date(d.getFullYear(),d.getMonth()+1,0).getDate();
  return Array.from({length:Math.ceil((offset+last)/7)*7},(_,i)=>addDays(first,i-offset));
}
export function moveMonth(month,by) {
  const d=dateOf(month+'-01');d.setMonth(d.getMonth()+by);return keyOf(d).slice(0,7);
}
export function nextHair(items,completions,today) {
  const hair=items.filter(item=>item.group==='cuidado'&&item.stage);
  for(let i=0;i<=60;i++){
    const date=addDays(today,i);
    const item=entriesFor(hair,date).find(x=>!(completions[x.id]||[]).includes(date));
    if(item)return {...item,occurrence:date};
  }
  return hair.filter(x=>!x.bucket&&x.date>addDays(today,60)).sort((a,b)=>a.date.localeCompare(b.date)||a.time.localeCompare(b.time))[0]
    ? futureHair(hair,today):null;
}
function futureHair(items,today){
  const item=items.filter(x=>!x.bucket&&x.date>addDays(today,60)).sort((a,b)=>a.date.localeCompare(b.date)||a.time.localeCompare(b.time))[0];
  return {...item,occurrence:item.date};
}
export function isDue(date,time,now=new Date()){
  const today=keyOf(now);
  return date<today||(date===today&&(!time||time<=pad(now.getHours())+':'+pad(now.getMinutes())));
}
export function validCycleEnd(start,end,today=keyOf()){
  return validDate(start)&&validDate(end)&&end>=start&&end<=today;
}
export function cycleDue(cycle,now=new Date()){
  const r=cycle.reminder;
  return Boolean(r?.date&&isDue(r.date,r.time,now));
}
export const humanDate = (key,opts={day:'numeric',month:'long'}) => dateOf(key).toLocaleDateString('pt-BR',opts);
export const capital = text => text.charAt(0).toUpperCase()+text.slice(1);

export const toMinutes=time=>validTime(time)?Number(time.slice(0,2))*60+Number(time.slice(3)):null;
export const fromMinutes=min=>Number.isInteger(min)&&min>=0&&min<1440?pad(Math.floor(min/60))+':'+pad(min%60):'';
export const dateLabel=(d)=>capital(humanDate(d,{weekday:'short',day:'numeric',month:'short'}).replaceAll('.',''));
export const scheduleLabel=i=>i.time?(i.endTime?i.time+'–'+i.endTime:i.time):'Sem horário';
export function weekStart(day){return addDays(day,-((dateOf(day).getDay()+6)%7));}
export const weekDates=day=>Array.from({length:7},(_,i)=>addDays(weekStart(day),i));
export function welcome(now=new Date(),name=''){
 const h=now.getHours();const k=h<12?'morning':h<18?'afternoon':'night';
 const copy={morning:['Bom dia','Um passo de cada vez também é progresso.'],afternoon:['Boa tarde','Ainda dá tempo de fazer o que importa pra você.'],night:['Boa noite','Descansar também é parte de cuidar de você.']}[k];
 return {period:k,greeting:copy[0]+(name?', '+name:'')+'!',quote:copy[1]};
}
export function nextTimed(items,completed,day,now){
 return entriesFor(items,day).find(i=>i.time&&!isDue(day,i.endTime||i.time,now)&&!(completed[i.id]||[]).includes(day))??null;
}
export function freeSuggestions(items,day,{ignoreId='',duration=30,preferred='',now=new Date()}={}){
 const spans=entriesFor(items,day).filter(i=>i.id!==ignoreId&&i.time).map(i=>{
  const start=toMinutes(i.time);return [start,toMinutes(i.endTime)??start+30];
 });
 const floor=day===keyOf(now)?now.getHours()*60+now.getMinutes():0;
 const eligible=m=>m>=floor&&m+duration<1440&&!spans.some(([s,e])=>m<e&&s<m+duration);
 const start=toMinutes(preferred)??(9*60);
 const candidates=Array.from({length:26},(_,i)=>9*60+i*30).filter(eligible);
 return candidates.sort((a,b)=>Math.abs(a-start)-Math.abs(b-start)||a-b).slice(0,3).sort((a,b)=>a-b).map(fromMinutes);
}
export function hasOverlap(items,day,item){
 const a=toMinutes(item.time);if(a===null)return false;
 const b=toMinutes(item.endTime)??a+30;
 return entriesFor(items,day).some(i=>{
   const s=toMinutes(i.time);return i.id!==item.id&&s!==null&&a<(toMinutes(i.endTime)??s+30)&&s<b;
 });
}
// Assign lanes within each overlap cluster. All values consumed by CSS are bounded integers.
export function timeline(items){
 const spans=items.filter(i=>validTime(i.time)).map(i=>{
  const start=toMinutes(i.time);return {item:i,start,end:toMinutes(i.endTime)??Math.min(start+30,1440)};
 }).sort((a,b)=>a.start-b.start||b.end-a.end);
 const result=[];let cluster=[],ends=[],right=-1;
 const flush=()=>{for(const s of cluster)result.push({...s,lanes:ends.length});cluster=[];ends=[];right=-1;};
 for(const s of spans){
  if(s.start>=right)flush();
  let lane=ends.findIndex(end=>end<=s.start);if(lane<0)lane=ends.length;
  ends[lane]=s.end;cluster.push({...s,lane});right=Math.max(right,s.end);
 }
 flush();return result;
}

export const WEEKDAYS=[[1,'Seg','Segunda-feira'],[2,'Ter','Terça-feira'],[3,'Qua','Quarta-feira'],[4,'Qui','Quinta-feira'],[5,'Sex','Sexta-feira'],[6,'Sáb','Sábado'],[0,'Dom','Domingo']];
export function normalizeWeekdays(values){
 const parts=Array.isArray(values)?values.filter(n=>typeof n==='number'&&Number.isInteger(n)): [];
 return WEEKDAYS.map(([n])=>n).filter(n=>parts.includes(n));
}
export function repeatLabel(item){
 if(item.repeat!=='weekdays')return REPEATS[item.repeat]||REPEATS.once;
 const days=normalizeWeekdays(item.weekdays);
 return days.length===7?'Todos os dias':WEEKDAYS.filter(([d])=>days.includes(d)).map(([,short])=>short).join(', ');
}
export function copyPlan(item,dates,existing){
 const requested=[...new Set(dates.filter(validDate))].sort();
 const matches=(x,d)=>x.title===item.title&&x.group===item.group&&x.type===item.type&&x.stage===item.stage&&
 x.time===item.time&&(x.endTime||'')===(item.endTime||'')&&occurs(x,d);
 return {dates:requested.filter(d=>!existing.some(x=>matches(x,d))),
         skipped:requested.filter(d=>existing.some(x=>matches(x,d)))};
}
export function copiesFor(item,dates,makeId){
 return dates.map(date=>({...item,id:makeId(),date,repeat:'once',weekdays:[],skips:[],origin:null,bucket:''}));
}
