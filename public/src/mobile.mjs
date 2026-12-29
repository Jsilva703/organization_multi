import {treatmentOn} from './rapunzel.mjs';
import {entriesFor,keyOf,weekDates,humanDate,dateOf,scheduleLabel,toMinutes,isDue} from './domain.mjs';

export const e=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const icon=key=>`<img class="glyph" src="./assets/mobile/${key}.svg" alt="">`;
export const circle=(key,tone='lav')=>`<span class="disc ${tone}">${icon(key)}</span>`;
export const control=(action,key,title,attrs='')=>`<button type="button" class="round" data-action="${action}" aria-label="${e(title)}" ${attrs}>${icon(key)}</button>`;
export const subhead=(title,right='')=>`<header class="subhead">${control('back','arrow-left','Voltar')}<h1>${e(title)}</h1>${right||'<span></span>'}</header>`;
export function header(title,label,action='quick',key='Plus',hint='Adicionar',attrs=''){
 return `<header class="mobile-head"><div><p>${e(label)}</p><h1>${e(title)}</h1></div>${control(action,key,hint,attrs)}</header>`;
}
export function week(day,action,items=[],food,plans){
 return `<div class="mobile-week">${weekDates(day).map((d,i)=>`<button type="button" data-action="${action}" data-date="${d}" ${entriesFor(items,d).length||planned(food,d).length||treatmentOn(plans,d).length?'data-busy':''} aria-label="${humanDate(d)}" aria-pressed="${d===day}">${['Seg','Ter','Qua','Qui','Sex','Sáb','Dom'][i]}<strong>${dateOf(d).getDate()}</strong></button>`).join('')}</div>`;
}
export function route(title,label,key,tone,action,attrs=''){
 return `<button type="button" class="mobile-row" data-action="${action}" ${attrs}>${circle(key,tone)}<span class="row-body"><strong>${e(title)}</strong><small>${e(label)}</small></span>${icon('ChevronRight')}</button>`;
}
export function quick(){
 return `${subhead('Adicionar',control('quick-calendar','calendar-days','Agenda'))}
 <form id="capture-form" class="quick-form form"><label><span class="kicker">Caixa de entrada</span><input name="text" maxlength="100" required placeholder="O que você quer lembrar?"></label>
 <div class="section-head"><small>Sem data ou horário</small><button class="primary">${icon('inbox')} Guardar</button></div><p class="form-error" role="alert" hidden></p></form>
 <h2 class="row-heading">Criar agora</h2>
 ${[['task','Tarefa','Organize algo que precisa fazer','ListChecks','lav'],['appointment','Compromisso','Reserve um horário na agenda','calendar-days','mint'],['reminder','Lembrete','Defina quando quer ver o aviso','Bell','pink'],['ritual','Ritual','Crie uma sequência de passos','repeat-2','blue']].map(([kind,title,label,key,tone])=>route(title,label,key,tone,'new',`data-kind="${kind}"`)).join('')}
 ${route('Nota','Anote uma ideia ou faça uma lista','NotebookPen1','lav','new-note')}`;
}
export function planned(food,day){
 if(!food)return [];
 return food.plan.filter(x=>x.day===day).flatMap(x=>{
  const m=food.meals.find(m=>m.id===x.meal);
  return m?[{...m,meal:true,checked:!!x.done}]:[];
 }).sort((a,b)=>(a.time||'99').localeCompare(b.time||'99'));
}
export function schedule(s,day){
 const items=entriesFor(s.items,day).map(i=>({...i,checked:s.completed[i.id]?.includes(day)??false,
  training:i.workout?s.workouts?.routine.find(w=>w.id===i.workout):null}));
 return [...items,...planned(s.food,day),...treatmentOn(s.rapunzel,day)].sort((a,b)=>(a.time||'99').localeCompare(b.time||'99'));
}
export const upcoming=(all,day,now)=>all.find(i=>!i.checked&&i.time&&!isDue(day,i.endTime||i.time,now));
function meta(i,s){
 if(i.rap)return ['Flower2','pink','Projeto Rapunzel'];
 if(i.meal)return ['Utensils','mint','Alimentação'];
 if(i.training)return ['dumbbell','lav','Treino'];
 if(i.stage)return ['Flower2','pink','Cuidado pessoal'];
 const group=s.groups.find(g=>g.id===i.group)?.name||'Pessoal';
 return [i.group==='casa'?'House':'NotebookPen1','lav',group];
}
export function destination(i,d,featured=false){
 const go=i.rap?'rap-detail':i.meal?'meals':featured&&i.training?'work-open':i.steps?.length?'open-ritual':'edit';
 return `data-action="${go}" data-id="${e(i.training&&featured?i.training.id:i.id)}" data-occurrence="${d}" data-date="${d}"`;
}
export function agendaRows(s,all,d,now,agenda=false){
 const next=upcoming(all,d,now);
 const current=String(now.getHours()).padStart(2,'0')+':'+String(now.getMinutes()).padStart(2,'0');
 const nextSlot=agenda&&d===keyOf(now)?all.find(i=>i.time>=current):null;
 return all.map(i=>{
  const [key,tone,group]=meta(i,s);
  const duration=i.endTime?toMinutes(i.endTime)-toMinutes(i.time):0;
  const info=agenda?(duration?duration+' min':group):[i.time?scheduleLabel(i):'',group,i.type==='reminder'&&isDue(d,i.time,now)&&!i.checked?'Pendente':''].filter(Boolean).join(' · ');
  const content=`<span class="row-body"><strong>${e(i.title)}</strong><small>${e(info)}</small></span>`;
  if(agenda)return `${i===nextSlot?`<div class="now-line"><time>${current}</time></div>`:''}<div class="timeline-row"><time>${i.time||'Livre'}</time><button class="mobile-row ${i.checked?'':i===next?'featured':tone}" ${destination(i,d)}>${icon(key)}${content}${icon(i.checked?'check':'ChevronRight')}</button></div>`;
  if(i.rap)return `<div class="daily-row ${i.checked?"done":""}"><button class="mobile-row" ${destination(i,d)}>${circle(key,tone)}${content}</button><button type="button" class="rp-check" data-action="rap-toggle" data-date="${d}" aria-label="Concluir tratamento" aria-pressed="${i.checked}">${i.checked?icon("check"):""}</button></div>`;
  return `<div class="daily-row ${i.checked?'done':''}"><button class="mobile-row" ${destination(i,d)}>${circle(key,tone)}${content}</button>
  <label class="tap"><input class="tick" type="checkbox" ${i.meal?'data-meal-done':'data-action="toggle"'} data-id="${e(i.id)}" data-date="${d}" aria-label="${e(i.title)}" ${i.checked?'checked':''}></label></div>`;
 }).join('');
}
