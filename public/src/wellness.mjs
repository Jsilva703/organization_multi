import {validDate,validTime,weekDates} from './domain.mjs';

export const blocks={
  next:['Próximo horário','calendar-days','lav'],
  stats:['Água e metas','droplet','blue'],
  habits:['Hábitos de hoje','repeat-2','mint'],
  agenda:['Agenda do dia','clock-3','pink'],
  notes:['Notas fixadas','NotebookPen1','lav'],
  shortcuts:['Atividades e cardápio','ListChecks','mint']
};
export const defaultHome=()=>Object.keys(blocks).map(key=>({key,show:key!=='notes'}));
export const emptyWellness=()=>({home:defaultHome(),habits:[],goals:[],water:{target:2000,days:{}}});
export const positive=(n,max=9999)=>Number.isInteger(n)&&n>0&&n<=max;
const text=(s,max)=>typeof s==='string'&&s.trim()&&s.length<=max;
const array=a=>Array.isArray(a)?a:[];
function records(items,read){
  const seen=new Set(),out=[];
  for(const item of array(items)){
    if(!item||typeof item.id!=='string'||!/^[a-z0-9-]{1,80}$/i.test(item.id)||seen.has(item.id)||!text(item.name,60))continue;
    const fields=read(item);
    if(!fields)continue;
    seen.add(item.id);
    out.push({id:item.id,name:item.name.trim(),...fields});
  }
  return out;
}
export function normalizeWellness(value){
  const result=emptyWellness(),layout=new Map();
  for(const entry of array(value?.home)){
    if(entry&&Object.hasOwn(blocks,entry.key)&&typeof entry.show==='boolean'&&!layout.has(entry.key))layout.set(entry.key,entry.show);
  }
  for(const {key,show} of result.home)if(!layout.has(key))layout.set(key,show);
  result.home=Array.from(layout,([key,show])=>({key,show}));
  result.habits=records(value?.habits,h=>positive(h.frequency,7)&&{
    frequency:h.frequency,days:[...new Set(array(h.days).filter(validDate))].sort()
  });
  result.goals=records(value?.goals,g=>positive(g.target)&&text(g.unit,16)&&validDate(g.deadline)&&
    Number.isInteger(g.current)&&g.current>=0&&g.current<=g.target&&{
      target:g.target,current:g.current,unit:g.unit.trim(),deadline:g.deadline
    });
  if(positive(value?.water?.target))result.water.target=value.water.target;
  for(const [day,entries] of Object.entries(value?.water?.days??{})){
    if(!validDate(day))continue;
    const log=array(entries).filter(x=>positive(x?.ml)&&typeof x.time==='string'&&validTime(x.time))
      .map(({ml,time})=>({ml,time}));
    if(log.length)result.water.days[day]=log;
  }
  return result;
}
export function toggleHabit(h,day){
  if(h.days.includes(day))h.days=h.days.filter(d=>d!==day);
  else h.days.push(day);
}
export function habitWeek(habits,day){
  const week=weekDates(day);
  return week.map(d=>({date:d,count:d>day?null:habits.filter(h=>h.days.includes(d)).length}));
}
export function waterToday(water,day){
  const log=water.days[day]??[],total=log.reduce((n,x)=>n+x.ml,0);
  return {log,total,target:water.target,percent:Math.round(total*100/water.target)};
}
export function recordDrink(water,day,time,ml){
  if(!positive(ml)||!validDate(day)||!validTime(time))return false;
  (water.days[day]??=[]).push({time,ml});
  return true;
}
export function adjustGoal(goal,step){
  goal.current=Math.max(0,Math.min(goal.target,goal.current+step));
}
export const percent=g=>g.current===g.target?100:Math.min(99,Math.round(g.current*100/g.target));
