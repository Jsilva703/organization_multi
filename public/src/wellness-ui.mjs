import {e,icon,circle,subhead,control,route} from './mobile.mjs';
import {humanDate,capital,weekDates} from './domain.mjs';
import {blocks,habitWeek,percent,waterToday} from './wellness.mjs';

const num=n=>n.toLocaleString('pt-BR');
const liters=ml=>num(ml/1000)+' L';
const button=(action,label,cls='text-button',attrs='')=>`<button type="button" class="${cls}" data-action="well-${action}" ${attrs}>${label}</button>`;
const heading=(title,end='')=>`<div class="row-heading well-heading"><h2>${title}</h2>${end}</div>`;
const hint=label=>`<p class="well-hint">${label}</p>`;
const progress=g=>`<progress class="well-progress" aria-label="Progresso da meta" value="${g.current}" max="${g.target}"></progress>`;
const tones=['lav','mint','pink','blue'];
function badge(name,index,fallback){
  const key=/livro|ler |leitura|estud/i.test(name)?'book-open':/treino|academia/i.test(name)?'dumbbell':
    /caminh|correr|sol/i.test(name)?'sun':/meditar|dormir/i.test(name)?'moon':/pele|cuidar/i.test(name)?'Flower2':fallback;
  return circle(key,tones[index%tones.length]);
}
const rowText=(name,description)=>`<span class="row-body"><strong>${e(name)}</strong><small>${e(description)}</small></span>`;
const doneToday=(list,day)=>list.filter(h=>h.days.includes(day)).length;
const ratio=(list,day)=>doneToday(list,day)+' de '+list.length;
const deadlineLabel=d=>humanDate(d,{day:'numeric',month:'long',year:'numeric'});

export function routes(w,d){
  const left=w.goals.filter(g=>g.current<g.target).length;
  return route('Hábitos',w.habits.length?ratio(w.habits,d)+' hoje':'Comece um hábito','repeat-2','mint','well-habits')+
    route('Metas',w.goals.length?left+' em andamento':'Defina seu primeiro objetivo','target','lav','well-goals')+
    route('Hidratação',liters(waterToday(w.water,d).total)+' de '+liters(w.water.target),'droplet','blue','well-water');
}

export function tiles(w,day){
  const {total,target,percent:p}=waterToday(w.water,day);
  const goal=w.goals.find(g=>g.current<g.target)??w.goals[0];
  const label=(key,title)=>`<span>${icon(key)}${title}${icon('ArrowUpRight')}</span>`;
  const glasses=Array.from({length:8},(_,i)=>`<i class="${i<Math.floor(total*8/target)?'full':''}"></i>`).join('');
  const water=`${label('droplet','Água')}<strong>${liters(total)}</strong><small>de ${liters(target)} · ${p}%</small><span class="well-glasses">${glasses}</span>`;
  const stats=goal?`<strong>${num(goal.current)} de ${num(goal.target)}</strong><small>${e(goal.unit)} · ${percent(goal)}%</small>${progress(goal)}<small class="well-ellipsis">${goal.current===goal.target?'Metas concluídas':e(goal.name)}</small>`:
    '<strong>Nova meta</strong><small>Escolha seu objetivo</small>';
  return `<div class="duo well-tiles">${button('water',water,'blue')}${button('goals',label('target','Metas')+stats,'mint')}</div>`;
}

function habitRow(h,i,d,week){
  const checked=h.days.includes(d);
  const days=week?.map(day=>day<=d&&h.days.includes(day));
  const info=days?days.filter(Boolean).length+' de '+h.frequency+(h.frequency===1?' dia na semana':' dias na semana'):checked?'Concluído hoje':'Falta fazer';
  const bars=days?`<span class="well-days">${days.map(done=>`<i class="${done?'filled':''}"></i>`).join('')}</span>`:'';
  const content=badge(h.name,i,'repeat-2')+rowText(h.name,info);
  const mark=`<span class="well-tick">${checked?icon('check'):''}</span>`;
  const attrs=`data-id="${h.id}" data-date="${d}" aria-pressed="${checked}" aria-label="Marcar ${e(h.name)}"`;
  if(!week)return button('check',content+mark,'mobile-row well-check',attrs);
  return `<div class="well-card well-habit">
    <div class="well-line">${button('habit-form',content,'mobile-row',`data-id="${h.id}" aria-label="Editar ${e(h.name)}"`)}
    ${button('check',mark,'tap well-check',attrs)}</div>${bars}</div>`;
}
export function habitSummary(list,d){
  const title=`Hábitos <span class="well-count">${ratio(list,d)}</span>`;
  return heading(title,button('habits','Ver todos '+icon('ChevronRight')))+
    (list.map((h,i)=>({h,i})).sort((a,b)=>Number(a.h.days.includes(d))-Number(b.h.days.includes(d)))
      .slice(0,3).map(({h,i})=>habitRow(h,i,d)).join('')||route('Criar hábito','Escolha quantos dias por semana','repeat-2','mint','well-habit-form'));
}
export function pinned(notes){
  const list=notes.filter(n=>n.pinned).sort((a,b)=>b.updatedAt-a.updatedAt);
  return heading('Notas fixadas','<button class="text-button" data-nav="notes">Ver notas</button>')+
    (list.map(n=>route(n.title||n.body.slice(0,50)||'Lista',n.checks.length?num(n.checks.filter(c=>c.done).length)+' de '+n.checks.length+' itens':n.tag||'Abrir nota','NotebookPen1','lav','open-note',`data-id="${e(n.id)}"`)).join('')||hint('Fixe uma nota na aba Notas para vê-la aqui.'));
}
export function customize(layout){
  return subhead('Personalizar Hoje',button('reset','Padrão'))+
    '<p class="quiet">Escolha o que aparece na tela Hoje. Use as setas para mudar a ordem.</p>'+
    layout.map(({key,show},i)=>{
      const [name,image,tone]=blocks[key];
      const arrow=(direction,label,disabled)=>button(direction,icon('arrow-'+direction),'well-arrow',`data-key="${key}" aria-label="${label} ${name}" ${disabled?'disabled':''}`);
      return `<div class="mobile-row well-order">${circle(image,tone)}<strong>${name}</strong>
        ${arrow('up','Subir',!i)}${arrow('down','Descer',i===layout.length-1)}
        ${button('show','<span></span>','well-switch',`data-key="${key}" role="switch" aria-checked="${show}" aria-label="${name}"`)}</div>`;
    }).join('')+hint('Ocultar um bloco mantém os seus registros. Você pode exibi-lo de novo quando quiser.')+
    button('save','Salvar alterações','primary');
}

export function habits(list,d){
  const week=weekDates(d),days=['Seg','Ter','Qua','Qui','Sex','Sáb','Dom'];
  const shortDate=d=>humanDate(d,{day:'numeric',month:'short'}).replace(' de ',' ').replace('.','');
  const dates=shortDate(week[0])+' a '+shortDate(week[6]);
  return subhead('Hábitos',control('well-habit-form','Plus','Novo hábito'))+
    `<section class="well-hero"><div class="well-line"><span class="kicker">${dates}</span>
      <span class="well-badge">${icon('flame')}${ratio(list,d)} hoje</span></div>
      <h2>Seu ritmo na semana</h2><div class="well-week">
      ${habitWeek(list,d).map(({date,count},i)=>`<span>${days[i]}<b class="${date===d?'today':date<d?'past':''}">${count??'–'}</b></span>`).join('')}
      </div><small>Hábitos concluídos por dia</small></section>`+
    heading('Hoje, '+shortDate(d),button('habit-form','Novo hábito'))+
    (list.map((h,i)=>habitRow(h,i,d,week)).join('')||hint('Crie seu primeiro hábito para começar a acompanhar a semana.'));
}

function ring(p){
  return `<div class="well-ring"><svg width="86" height="86" aria-hidden="true"><circle cx="43" cy="43" r="36" stroke="#735780" stroke-width="8" fill="none"/><circle cx="43" cy="43" r="36" transform="rotate(-90 43 43)" stroke="#ddf493" stroke-width="8" stroke-linecap="round" stroke-dasharray="${p*2.262} 227" fill="none"/></svg><b>${p}%</b></div>`;
}
const achieved=g=>num(g.current)+' de '+num(g.target)+' '+e(g.unit);
export function goals(list,day){
  const complete=list.filter(g=>g.current===g.target).length;
  const avg=list.reduce((n,g)=>n+g.current/g.target,0)/(list.length||1);
  const month=capital(humanDate(day,{month:'long'}));
  return subhead('Metas',control('well-goal-form','Plus','Nova meta'))+
    `<section class="well-hero well-line"><div><span class="kicker">Progresso médio</span><h2>${month}</h2><small>${complete} de ${list.length} metas concluídas</small></div>${ring(complete===list.length?Math.round(avg*100):Math.min(99,Math.round(avg*100)))}</section>`+
    heading('Minhas metas',button('goal-form','Nova meta'))+
    (list.map((g,i)=>{
      const due=g.current===g.target?'Concluída':(g.deadline<day?'Prazo encerrado em ':'Até ')+deadlineLabel(g.deadline);
      return button('detail',`<span class="well-line">${badge(g.name,i,'target')}${rowText(g.name,due)}${icon('ChevronRight')}</span>
        <span class="well-line well-values"><b>${achieved(g)}</b><small>${percent(g)}%</small></span>${progress(g)}`,'well-card',`data-id="${g.id}"`);
    }).join('')||hint('Crie uma meta com prazo e acompanhe seu progresso por aqui.'));
}
export function goalDetail(g){
  if(!g)return subhead('Metas')+hint('Esta meta não está mais disponível.');
  const id=`data-id="${g.id}"`;
  return subhead('Minha meta',control('well-goal-form','pencil','Editar meta',id))+
    `<section class="well-hero well-line"><div><span class="kicker">Até ${deadlineLabel(g.deadline)}</span><h2>${e(g.name)}</h2><small>${achieved(g)}</small></div>${ring(percent(g))}</section>
    ${heading('Atualizar progresso')}<div class="well-card"><small>Total realizado</small><div class="well-line well-step">
    ${control('well-subtract','minus','Diminuir',id+(!g.current?' disabled':''))}<strong>${num(g.current)}</strong>
    ${control('well-add','Plus','Aumentar',id+(g.current===g.target?' disabled':''))}</div>
    <small>${g.current===g.target?'Meta concluída!':'Restam '+num(g.target-g.current)+' '+e(g.unit)+' para a meta.'}</small></div>
    ${hint('Hoje destaca a primeira meta em andamento. Use o lápis para editar o total ou o prazo.')}
    <button class="primary" data-action="back">Voltar às metas</button>`;
}

function glass(total,target){
  const level=156-122*Math.min(1,total/target);
  return `<svg class="well-glass" aria-hidden="true" viewBox="0 0 124 178">
    <path d="M10 17H114L103 148Q102 163 87 163H37Q22 163 21 148Z" fill="#fff"/>
    ${total?`<path class="well-wave" d="M${17+level*.074} ${level} Q41 ${level-9} 62 ${level}T${107-level*.074} ${level} L96 147Q95 156 86 156H38Q29 156 28 147Z" fill="#77b7eb"/>
    <path class="well-wave" d="M${17+level*.074} ${level+2} Q43 ${level+12} 62 ${level+2}T${107-level*.074} ${level+2}L96 147Q95 156 86 156H38Q29 156 28 147Z" fill="#4588c5"/>`:''}
    ${[48,74,100,126].map(y=>`<path d="M53 ${y}h18" stroke="#c4deef" stroke-width="3" stroke-linecap="round"/>`).join('')}
    ${level<110?'<circle cx="42" cy="132" r="4" fill="#a2cff5"/><circle cx="47" cy="119" r="2.5" fill="#a2cff5"/>':''}
  </svg>`;
}
export function hydration(water,day,expanded){
  const {log,total,target,percent:p}=waterToday(water,day);
  return subhead('Hidratação',control('well-target','settings-2','Editar meta de água'))+
    `<section class="well-drink"><div><span class="kicker">Água de hoje</span><strong>${liters(total)}</strong>
    <p>de ${liters(target)} · ${p}%</p><p>${total<target?'Faltam '+num(target-total)+' ml':'Meta alcançada!'}</p>
    ${button('target',icon('pencil')+'Editar meta','well-edit')}</div>${glass(total,target)}</section>
    ${heading('Registrar água',button('amount','Outro valor'))}
    <div class="well-line well-amounts">${[200,300,500].map(ml=>button('drink','+ '+ml+' ml','',`data-ml="${ml}" data-date="${day}"`)).join('')}</div>
    ${heading('Registros de hoje',log.length?button('undo','Desfazer último','text-button',`data-date="${day}"`):'')}
    <div class="well-card well-log">${[...log].reverse().slice(0,expanded?log.length:3).map(({ml,time})=>`<div class="well-line">${circle('glass-water','blue')}<b>${num(ml)} ml</b><small>${time}</small></div>`).join('')||'<p class="quiet">Nenhum registro hoje.</p>'}</div>
    ${log.length>3?button('expand',expanded?'Ver menos':'Ver todos os registros ('+log.length+')'):''}`;
}

const field=(label,name,value,attrs)=>`<label class="field"><span>${label}</span><input required name="${name}" value="${e(value)}" ${attrs}></label>`;
const number=(label,name,value,max=9999,min=1)=>field(label,name,value,`type="number" min="${min}" max="${max}" step="1" inputmode="numeric"`);
function form(action,title,fields,submit,entry){
  return subhead(title)+`<form class="form well-form" id="well-${action}">${fields}
    <p class="form-error" role="alert" hidden></p><button type="submit" class="primary">${submit}</button>
    ${entry?button('delete','Excluir '+(action==='habit-form'?'hábito':'meta'),'text-button',`data-id="${entry.id}"`):''}</form>`;
}
export function habitForm(h){
  return form('habit-form',h?'Editar hábito':'Novo hábito',
    field('Nome do hábito','name',h?.name,'maxlength="60" placeholder="Ex. Alongar por 10 minutos"')+
    number('Dias por semana','frequency',h?.frequency??5,7)+
    hint('Marque o hábito uma vez por dia. A contagem da semana começa na segunda-feira.'),
    h?'Salvar alterações':'Criar hábito',h);
}
export function goalForm(g,day){
  const end=new Date(Number(day.slice(0,4)),Number(day.slice(5,7)),0).getDate();
  return form('goal-form',g?'Editar meta':'Nova meta',
    field('Nome da meta','name',g?.name,'maxlength="60" placeholder="Ex. Estudar inglês"')+
    `<div class="well-fields">${number('Objetivo','target',g?.target??10)}${field('Unidade','unit',g?.unit,'maxlength="16" placeholder="Ex. horas"')}</div>`+
    number('Total realizado','current',g?.current??0,9999,0)+
    field('Prazo','deadline',g?.deadline??day.slice(0,8)+end,`type="date" min="${g?.deadline<day?g.deadline:day}" max="9999-12-31"`),
    g?'Salvar alterações':'Criar meta',g);
}
export function waterForm(target,ml){
  return form(target?'target':'amount',target?'Meta de água':'Registrar água',
    number(target?'Meta diária em ml':'Quantidade em ml','ml',target?ml:250)+
    hint('Escolha o valor que faz sentido para você.'),target?'Salvar meta':'Registrar água');
}
