export const DEFAULT_GROUPS = [
  {id:'cuidado', name:'Cuidado pessoal'}, {id:'casa', name:'Casa'}, {id:'pessoal', name:'Pessoal'}
];
export const HAIR = [
  {id:'hidratacao',name:'Hidratação'}, {id:'nutricao',name:'Nutrição'}, {id:'reconstrucao',name:'Reconstrução'}
];
export const REPEATS = {once:'Não repetir',daily:'Todo dia',weekly:'Toda semana',monthly:'Todo mês'};
export const TYPES = {task:'Tarefa',reminder:'Lembrete'};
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
  if (key<item.date) return false;
  if (item.repeat==='once') return key===item.date;
  if (item.repeat==='daily') return true;
  if (item.repeat==='weekly') return (utcDay(key)-utcDay(item.date))%7===0;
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
  return hair.filter(x=>x.date>addDays(today,60)).sort((a,b)=>a.date.localeCompare(b.date)||a.time.localeCompare(b.time))[0]
    ? futureHair(hair,today):null;
}
function futureHair(items,today){
  const item=items.filter(x=>x.date>addDays(today,60)).sort((a,b)=>a.date.localeCompare(b.date)||a.time.localeCompare(b.time))[0];
  return {...item,occurrence:item.date};
}
export function isDue(date,time,now=new Date()){
  const today=keyOf(now);
  return date<today||(date===today&&(!time||time<=pad(now.getHours())+':'+pad(now.getMinutes())));
}
export function cycleDue(cycle,now=new Date()){
  const r=cycle.reminder;
  return Boolean(r?.date&&isDue(r.date,r.time,now));
}
export const humanDate = (key,opts={day:'numeric',month:'long'}) => dateOf(key).toLocaleDateString('pt-BR',opts);
export const capital = text => text.charAt(0).toUpperCase()+text.slice(1);
