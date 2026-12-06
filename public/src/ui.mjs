import {HAIR,REPEATS,TYPES,entriesFor,monthGrid,moveMonth,dateOf,humanDate,capital,isDue,cycleDue,nextHair,occurs,welcome,nextTimed,weekDates,dateLabel,scheduleLabel,timeline,fromMinutes,toMinutes,freeSuggestions,hasOverlap,WEEKDAYS,repeatLabel} from './domain.mjs';
export const e=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ico=(n)=>`<img class="icon" src="./assets/${n}.svg" alt="">`;
const btn=(title,action,cl='primary',data='')=>`<button type="button" class="${cl}" data-action="${action}" ${data}>${e(title)}</button>`;
export const nav=view=>[['today','Hoje','Home'],['calendar','Calendário','Cal'],['routines','Rotinas','Repeat'],['notes','Notas','Note']].map(([id,t,i])=>`<button data-nav="${id}" ${id===view?'aria-current="page"':''}><span>${ico(i==='Note'?(id===view?'NoteActive':'Note'):'Icone'+i+(id===view?'Purple21':'Sub21'))}</span>${t}</button>`).join('');
const long=d=>capital(humanDate(d,{weekday:'long',day:'numeric',month:'long'}));
const stamp=(date,time,d)=>[date===d?'Hoje':capital(humanDate(date)),time].filter(Boolean).join(' · ');
const done=(s,i,d)=>(s.completed[i.id]??[]).includes(d);
const groupName=(s,id)=>s.groups.find(g=>g.id===id)?.name??'Pessoal';
const info=(a,b,i='IconeLockPurple19',c='lilac')=>`<div class="info ${c}">${ico(i)}<div><strong>${e(a)}</strong><small>${e(b)}</small></div></div>`;
const plus=d=>`<button class="plus" data-action="new" data-date="${d}" aria-label="Nova atividade">${ico('IconePlusPaper24')}</button>`;
const back=()=>`<button class="back" data-action="back" aria-label="Voltar">${ico('IconeBackPurple20')}</button>`;
const heading=(t,n,d='',k='Ritmo / Organizador')=>`<header class="screen-head"><div class="kicker">${e(k)}</div><div class="heading-line"><div><h1>${e(t)}</h1>${n?`<p>${e(n)}</p>`:''}</div>${d?plus(d):''}</div></header>`;
const detail=(t,k,n='')=>`<div class="detail-top">${back()}</div>${heading(t,n,'',k)}`;
const empty=(t,n)=>`<div class="empty"><strong>${e(t)}</strong><p>${e(n)}</p></div>`;
const route=(t,n,i,color,a,g='')=>`<button class="route" data-action="${a}" data-group="${e(g)}"><span class="route-mark ${color}">${ico(i)}</span><span class="route-text"><strong>${e(t)}</strong><small>${e(n)}</small></span>${ico('IconeChevPurple18')}</button>`;
function items(s,all,d,now){
 return all.length?`<ul class="items">${all.map(i=>{
 const checked=done(s,i,d),action=i.steps?.length?'open-ritual':'edit';
 const meta=[i.time?scheduleLabel(i):'',groupName(s,i.group),i.type==='reminder'?(isDue(d,i.time,now)&&!checked?'Lembrete pendente':'Lembrete'):''].filter(Boolean).join(' · ');
 return `<li class="item ${checked?'done':''}"><label class="task-check"><input type="checkbox" data-action="toggle" data-id="${e(i.id)}" data-date="${d}" aria-label="${e(i.title)}" ${checked?'checked':''}><span aria-hidden="true">${ico('IconeCheckGreen17')}</span></label><button class="item-text" data-action="${action}" data-id="${e(i.id)}" data-occurrence="${e(d)}"><strong>${e(i.title)}</strong><small>${e(meta)}</small></button></li>`;
 }).join('')}</ul>`:'';
}
export function today(s,d,now,hideQuote=false,focusSection="",toolsSection=""){
 const all=entriesFor(s.items,d), completed=all.filter(i=>done(s,i,d)).length, next=nextHair(s.items,s.completed,d), imminent=nextTimed(s.items,s.completed,d,now);
 const words=welcome(now,s.prefs?.name);
 return `<header class="screen-head welcome-head"><div class="kicker">Ritmo / Hoje</div><button class="soft-icon" data-action="preferences" aria-label="Configurações">${ico('Settings')}</button><h1>${e(words.greeting)}</h1><p>${e(long(d))}</p></header>
 ${s.prefs?.showQuote!==false&&!hideQuote?`<section class="welcome-quote ${words.period}"><div class="kicker">No seu ritmo</div><p>${e(words.quote)}</p>${ico('IlustracaoRitmoEmOrbita')}<button class="quote-close" data-action="hide-quote" aria-label="Ocultar frase por hoje">${ico('Dismiss')}</button></section>`:''}
 ${imminent?`<button class="route next-time" data-action="${imminent.steps?.length?'open-ritual':'edit'}" data-id="${e(imminent.id)}" data-occurrence="${e(d)}"><span class="route-mark lime">${ico('Clock')}</span><span class="route-text"><span class="kicker">Próximo horário</span><strong>${e(imminent.title)}</strong><small>${e(scheduleLabel(imminent)+' · '+groupName(s,imminent.group))}</small></span>${ico('IconeChevPurple18')}</button>`:`<div class="route next-time"><span class="route-mark lime">${ico('Clock')}</span><span class="route-text"><span class="kicker">Agenda de hoje</span><strong>${all.length?'Sem mais horários hoje':'Nenhum horário marcado'}</strong><small>Planeje quando quiser.</small></span></div>`}
 ${cycleDue(s.cycle,now)?`<button class="personal-alert" data-action="cycle">${ico('IconeBellPurple22')} Ver seu lembrete pessoal ${ico('IconeChevPurple18')}</button>`:''}
 ${focusSection}
 <section class="block"><div class="section-head"><div><h2>Tarefas do dia</h2><div class="day-progress"><span>${completed} de ${all.length} concluídas</span><progress value="${completed}" max="${all.length||1}" aria-label="Progresso do dia"></progress></div></div>${createButton(d)}</div>${items(s,all,d,now)||empty('Seu dia começa aqui','Adicione uma tarefa ou um lembrete com o botão +.')}</section>
 ${toolsSection}
 <section class="block"><button class="secondary" data-action="open-calendar">Ver agenda de hoje</button><div class="tinted today-routine">${route('Cronograma capilar',next?`${stamp(next.occurrence,next.time,d)} · ${HAIR.find(x=>x.id===next.stage).name}`:'Escolha uma etapa para começar','IconeSparkPurple20','paper','hair')}</div></section>`;
}
const createButton=d=>`<button class="plus" data-action="new" data-date="${e(d)}" aria-label="Nova atividade">${ico('IconePlusPaper24')}</button>`;
const monthHeading=month=>capital(humanDate(month+'-01',{month:'long',year:'numeric'}).replace(' de ',' '));
const modes=[['day','Dia'],['week','Semana'],['month','Mês']];
const weekday=['SEG','TER','QUA','QUI','SEX','SÁB','DOM'];
function monthCells(s,month,selected,today,picker=false){
 const copy=selected instanceof Set;
 return `<div class="calendar-grid">${weekday.map(x=>`<span class="weekday">${x}</span>`).join('')}
 ${monthGrid(month).map(k=>{
 const count=s.items.reduce((n,i)=>n+Number(occurs(i,k)),0),on=copy?selected.has(k):k===selected;
 return `<button type="button" class="${k.startsWith(month)?'':'outside'} ${on?'selected':''} ${count?'marked':''}" data-action="${copy?'copy-day':picker?'pick-day':'day'}" data-date="${e(k)}" aria-pressed="${on}" ${k===today?'aria-current="date"':''} aria-label="${e(long(k))}${count?', '+count+' atividades':''}"><span>${dateOf(k).getDate()}</span></button>`;}).join('')}</div>`;
}
function weekStrip(s,day,action='day'){
 return `<div class="week-strip" aria-label="Dias da semana">${weekDates(day).map((d,i)=>{
 const count=s.items.filter(x=>occurs(x,d)).length;
 return `<button type="button" data-action="${action}" data-date="${d}" aria-pressed="${d===day}" aria-label="${e(long(d))}${count?', '+count+' atividades':''}"><small>${weekday[i]}</small><strong>${dateOf(d).getDate()}</strong>${count?'<span class="day-dot"></span>':''}</button>`;}).join('')}</div>`;
}
const shade=id=>id==='casa'?'green':id==='cuidado'?'care':'personal';
function timeGrid(s,days,selected,now){
 const perDay=days.map(d=>entriesFor(s.items,d)), start=8*60, end=21*60;
 const spans=perDay.map(timeline);
 const clocks=Array.from({length:(end-start)/60},(_,i)=>start+i*60);
 function entry(s,item,date){
 return `<button class="event-block ${shade(item.item.group)}" type="button" data-event="true" data-start="${item.start}" data-end="${item.end}" data-lane="${item.lane}" data-lanes="${item.lanes}" data-action="${item.item.steps?.length?'open-ritual':'edit'}" data-id="${e(item.item.id)}" data-occurrence="${e(date)}" aria-label="${e(item.item.title+', '+scheduleLabel(item.item)+', '+groupName(s,item.item.group))}"><strong>${e(item.item.title)}</strong><small>${e(scheduleLabel(item.item))}${days.length===1?' · '+e(groupName(s,item.item.group)):''}</small></button>`;
 }
 return `<div class="time-calendar ${days.length>1?'three':'one'}">
 ${days.length>1?`<div class="time-headers"><span></span>${days.map(d=>`<button data-action="open-day" data-date="${d}" class="${d===selected?'focused':''}">${e(dateLabel(d).split(' de ')[0])}</button>`).join('')}</div>`:''}
 <div class="time-view" aria-label="Agenda por horário"><div class="time-labels">${clocks.map(m=>`<span>${fromMinutes(m)}</span>`).join('')}</div>
 ${days.map((d,j)=>`<div class="time-lane ${d===selected?'focused':''}"><div class="hour-slots">${clocks.map(m=>`<button data-action="new-slot" data-date="${d}" data-time="${fromMinutes(m)}" aria-label="${e('Adicionar às '+fromMinutes(m)+', '+long(d))}"><span>+ ${fromMinutes(m)}</span></button>`).join('')}</div>
 ${spans[j].filter(x=>x.start<end&&x.end>start).map(x=>entry(s,{...x,start:Math.max(start,x.start),end:Math.min(end,x.end)},d)).join('')}</div>`).join('')}</div></div>
 ${perDay.flat().some(i=>i.time&&(toMinutes(i.time)<start||toMinutes(i.time)>=end))?`<section class="block"><h2>Fora da grade (08h–21h)</h2>${days.map((d,j)=>{const outside=perDay[j].filter(i=>i.time&&(toMinutes(i.time)<start||toMinutes(i.time)>=end));return outside.length?`<div class="quiet">${e(long(d))}</div>${items(s,outside,d,now)}`:'';}).join('')}</section>`:''}`;
}
export function calendar(s,selected,month,d,now,mode='month',period=0){
 const all=entriesFor(s.items,selected), days=mode==='week'?weekDates(selected).slice(period,period+3):[selected];
 const title=mode==='month'?monthHeading(month):mode==='week'?e(humanDate(days[0],{day:'numeric'}))+' a '+e(humanDate(days.at(-1))):long(selected);
 const actions=`<div class="calendar-toolbar"><button class="date-jump" data-action="jump-date">${ico('IconeCalPurple21')}<strong>${e(title)}</strong></button><div><button class="text-button" data-action="go-today">Hoje</button><button class="icon-button" data-action="period" data-dir="-1" aria-label="Anterior">${ico('IconeBackPurple20')}</button><button class="icon-button" data-action="period" data-dir="1" aria-label="Próximo">${ico('IconeChevPurple19')}</button></div></div>`;
 const untimed=all.filter(i=>!i.time);
 return `${heading('Calendário','Veja seus horários ou planeje um novo dia.',selected)}
 <button class="secondary org-entry" data-action="open-plan">Planejar semana</button>
 <div class="view-switch" aria-label="Visão do calendário">${modes.map(([key,text])=>`<button data-action="calendar-mode" data-mode="${key}" aria-pressed="${mode===key}">${text}</button>`).join('')}</div>
 ${actions}
 ${mode==='month'?`<section class="calendar-box">${monthCells(s,month,selected,d)}</section><section class="block"><div class="section-head"><h2>${e(long(selected))}</h2><button class="text-button" data-action="open-day" data-date="${selected}">Abrir dia</button></div>${items(s,all,selected,now)||empty('Nada marcado','Use o botão + para planejar este dia.')}</section>`:
 `${weekStrip(s,selected,mode==='week'?'open-day':'day')}<div class="untimed"><span class="kicker">Sem horário</span><div class="untimed-items">${untimed.length?untimed.map(i=>`<button type="button" data-action="${i.steps?.length?'open-ritual':'edit'}" data-id="${e(i.id)}" data-occurrence="${e(selected)}">${e(i.title)}</button>`).join(''):'Nenhuma tarefa neste dia'}</div></div>${timeGrid(s,days,selected,now)}`}
 <p class="quiet">Os registros do ciclo não aparecem no calendário.</p>`;
}
export function dateJump(s,selected,month,d){
 return `${detail('Escolher data','Calendário','Abra o dia que você quer planejar.')}
 <section class="calendar-box"><div class="calendar-top"><h2>${e(monthHeading(month))}</h2><div><button class="icon-button" data-action="picker-month" data-dir="-1" aria-label="Mês anterior">${ico('IconeBackPurple20')}</button><button class="icon-button" data-action="picker-month" data-dir="1" aria-label="Próximo mês">${ico('IconeChevPurple19')}</button></div></div>${monthCells(s,month,selected,d,true)}</section>`;
}
export function routines(s,d,installed){
 return `${heading('Rotinas','Organize os lembretes por responsabilidade.',d)}
 ${route('Treinos','Abra suas fichas, exercícios e vídeos','IconeCheckGreen17','lilac','workouts')}
 ${route('Cardápio e mercado','Planeje refeições ou importe uma dieta em PDF','IconeCalPurple21','lime','meals')}
 ${route('Modelos de rotina','Crie ou reutilize uma rotina com checklist','IconeRepeatPurple21','lilac','open-models')}
 ${s.groups.map(g=>{
 const count=s.items.filter(i=>i.group===g.id&&!i.stage&&!i.bucket).length;
 return `<section class="routine-group"><h2 class="kicker">${e(g.name)}</h2>
 ${g.id==='cuidado'?route('Cronograma capilar','Hidratação, nutrição e reconstrução','IconeSparkPurple20','lilac','hair'):''}
 ${route(g.id==='casa'?'Rotina da casa':g.id==='cuidado'?'Outros cuidados':g.name,count?`${count} ${count===1?'atividade':'atividades'}`:'Ainda sem atividades','IconeHomePurple20',g.id==='casa'?'lime':'lilac','group',g.id)}</section>`;
 }).join('')}
 ${btn('+ Nova responsabilidade','new-group','secondary')}
 <section class="routine-group"><h2 class="kicker">Privado</h2>${route('Ciclo menstrual','Registro separado do calendário','IconeLockPurple20','rose','cycle')}</section>
 ${info('Seus dados ficam neste navegador.','Sem conta, sincronização ou senha no app.')}
 ${!installed?btn('Instalar Ritmo','install','secondary install-button'):''}`;
}
export function group(s,id,d){
 const all=s.items.filter(i=>i.group===id&&!i.stage&&!i.bucket).sort((a,b)=>a.date.localeCompare(b.date));
 return `${detail(groupName(s,id),'Responsabilidade','Tarefas e lembretes desta área.')}
 ${all.length?`<ul class="items">${all.map(i=>`<li><button class="summary-row" data-action="edit" data-id="${e(i.id)}"><span><strong>${e(i.title)}</strong><small>${e(stamp(i.date,i.time,d))} · ${e(repeatLabel(i))}</small></span>${ico('IconeChevPurple19')}</button></li>`).join('')}</ul>`:empty('Ainda sem atividades','Crie a primeira atividade desta responsabilidade.')}
 ${btn('Adicionar tarefa ou lembrete','new','primary',`data-group="${e(id)}" data-date="${d}"`)}`;
}
export function hair(s,d){
 const next=nextHair(s.items,s.completed,d);
 return `${detail('Cronograma capilar','Cuidado pessoal')}
 <section class="hero hair-hero">${ico('IconeSparkLime39')}<div class="kicker">Próxima etapa</div><h2>${next?HAIR.find(x=>x.id===next.stage).name:'Monte sua rotina'}</h2><p>${next?e(stamp(next.occurrence,next.time,d)):'Agende a primeira etapa abaixo.'}</p></section>
 <div class="stages">${HAIR.map((stage,i)=>{
 const all=s.items.filter(x=>x.stage===stage.id), soon=nextHair(all,s.completed,d);
 return `<section class="stage"><div class="stage-head"><span class="stage-n ${next?.stage===stage.id?'lime':'lilac'}">0${i+1}</span><button class="stage-add" data-action="new" data-group="cuidado" data-stage="${stage.id}" data-date="${d}"><span><strong>${stage.name}</strong><small>${soon?e(stamp(soon.occurrence,soon.time,d)):'Toque para agendar'}</small></span><span aria-hidden="true">+</span></button></div>
 ${all.map(x=>`<button class="stage-edit" data-action="edit" data-id="${e(x.id)}">${e(x.title)} <small>${e(repeatLabel(x))}</small></button>`).join('')}</section>`;
 }).join('')}</div>`;
}
export function cycle(s){
 const dates=s.cycle.dates.slice().reverse(),r=s.cycle.reminder,ends=s.cycle.ends??{};
 const latestEnd=ends[dates[0]];
 return `${detail('Ciclo menstrual','Área privada / opcional','Registre datas e, se quiser, programe um aviso.')}
 <section class="cycle-hero rose">${ico('IconeDropBerry33')}<div class="kicker">Último início registrado</div><h2>${dates[0]?e(humanDate(dates[0])):'Nenhum registro'}</h2><small>${latestEnd?`Fim: ${e(humanDate(latestEnd))}`:'Data informada por você, sem estimativas.'}</small></section>
 ${btn('Registrar início','cycle-date')}
 <section class="block"><h2>Lembrete discreto</h2><div class="reminder-card"><strong>“Ver seu lembrete pessoal”</strong><p>${r?`Agendado para ${e(humanDate(r.date))}, às ${r.time}.`:'Aparece em Hoje sem citar o ciclo, se você ativar.'}</p>
 <div class="inline-actions">${btn(r?'Editar lembrete':'Configurar lembrete','cycle-reminder','text-button')}${r?btn('Desativar','clear-reminder','text-button danger'):''}</div></div></section>
 ${dates.length?`<section class="block"><h2>Histórico</h2><ul class="history">${dates.map(d=>`<li class="cycle-entry"><div><strong>${e(humanDate(d,{day:'numeric',month:'long',year:'numeric'}))}</strong><small>${ends[d]?`Fim: ${e(humanDate(ends[d],{day:'numeric',month:'long',year:'numeric'}))}`:'Sem data de fim'}</small></div><div class="cycle-entry-actions">${btn(ends[d]?'Editar fim':'Registrar fim','cycle-end','text-button',`data-date="${d}" aria-label="${ends[d]?'Editar':'Registrar'} fim do período iniciado em ${e(humanDate(d))}"`)}${btn('Excluir','delete-cycle','text-button danger',`data-date="${d}" aria-label="Excluir registro de ${e(humanDate(d))}"`)}</div></li>`).join('')}</ul></section>`:''}
 ${info('Dados só no aparelho','Sem sincronização ou senha no app. Limpar os dados do navegador apaga os registros.','IconeLockBerry21','rose')}`;
}
const select=(name,opts,value)=>`<select name="${name}">${opts.map(([k,t])=>`<option value="${e(k)}" ${value===k?'selected':''}>${e(t)}</option>`).join('')}</select>`;
const input=(n,t,v,opt='')=>`<input name="${n}" type="${t}" value="${e(v)}" ${opt}>`;
const field=(t,control)=>`<label class="field"><span>${t}</span>${control}</label>`;
const error='<p class="form-error" role="alert" hidden></p>';
const submit=t=>`<button type="submit" class="primary">${e(t)}</button>`;
export function itemForm(s,i,notesSection=''){
 return `${detail(i.id?'Editar atividade':'Nova atividade','Organizador','Escolha o que fazer e quando.')}
 <form id="item-form" class="form" data-id="${e(i.id)}">
 ${field('O que lembrar?',input('title','text',i.title,'placeholder="Ex.: Hidratação capilar" maxlength="100" required'))}
 ${field('Tipo',select('type',Object.entries(TYPES),i.type))}
 <div id="ritual-fields" ${i.type==='ritual'?'':'hidden'}><label class="field"><span>Checklist do ritual · um passo por linha</span><textarea name="steps" rows="5" maxlength="2020" placeholder="Ex.: Separar os produtos">${e((i.steps??[]).join('\n'))}</textarea></label></div>
 ${field('Responsabilidade',select('group',s.groups.map(g=>[g.id,g.name]),i.group))}
 <div id="hair-field" ${i.group==='cuidado'?'':'hidden'}>${field('Etapa do cronograma capilar',select('stage',[['','Nenhuma'],...HAIR.map(x=>[x.id,x.name])],i.stage))}</div>
 <button class="when-field" type="button" data-action="when">${ico('IconeCalPurple21')}<span><small>Quando</small><strong>${i.bucket?'Sem data':e(long(i.date))}</strong><span>${i.bucket?'Escolher data':e(scheduleLabel(i))}</span></span>${ico('IconeChevPurple18')}</button>
 ${field('Repetir',select('repeat',Object.entries(REPEATS),i.repeat))}
 <fieldset id="repeat-days" class="repeat-days" ${i.repeat==='weekdays'?'':'hidden'}><legend>Em quais dias?</legend>
 <div class="repeat-options">${WEEKDAYS.map(([n,short,full])=>`<label><input type="checkbox" name="weekday" value="${n}" aria-label="${full}" ${(i.weekdays??[]).includes(n)?'checked':''}><span>${short}</span></label>`).join('')}</div>
 <small>A partir da data escolhida. Só aparece nos dias marcados.</small></fieldset>
 ${notesSection}
 ${info('Lembretes dentro do Ritmo','Veja os avisos em Hoje. Não há notificações com o app fechado.','IconeBellPurple22')}
 ${error}${submit(i.id?'Salvar alterações':'Salvar atividade')}
 ${i.id?`<button type="button" class="secondary copy-trigger" data-action="copy-activity" data-id="${e(i.id)}">${ico('Copy')} Copiar para outros dias</button>`+btn('Excluir atividade','delete-item','secondary danger',`data-id="${e(i.id)}"`):''}
 </form>`;
}
export function groupForm(){
 return `${detail('Nova responsabilidade','Rotinas','Crie uma área para organizar suas atividades.')}
 <form id="group-form" class="form">${field('Nome',input('name','text','','required maxlength="45" placeholder="Ex.: Estudos"'))}${error}${submit('Criar responsabilidade')}</form>`;
}
export function cycleForm(s,d,reminder,start=''){
 const r=s.cycle.reminder;
 if(start)return `${detail('Data de fim','Área privada',`Início registrado em ${e(humanDate(start))}.`)}
 <form id="cycle-end-form" class="form">
 ${field('Data de fim (opcional)',input('end','date',s.cycle.ends?.[start]??'',`min="${e(start)}" max="${d}"`))}
 <p class="quiet">Deixe em branco se não quiser registrar o fim. Se já houver uma data, você pode apagá-la.</p>
 ${error}${submit('Salvar registro')}</form>`;
 return `${detail(reminder?'Lembrete pessoal':'Registrar início','Área privada',reminder?'Escolha quando mostrar o aviso dentro do Ritmo.':'Informe o início. Se o período já terminou, você também pode registrar o último dia.')}
 <form id="${reminder?'cycle-reminder-form':'cycle-date-form'}" class="form">
 ${field(reminder?'Data do lembrete':'Data de início',input('date','date',reminder?r?.date||d:d,reminder?`required min="${d}" max="9999-12-31"`:`required min="2000-01-01" max="${d}"`))}
 ${reminder?field('Horário',input('time','time',r?.time||'09:00','required')):field('Data de fim (opcional)',input('end','date','',`min="2000-01-01" max="${d}"`))}
 <p class="quiet">${reminder?'O aviso não cita o ciclo e aparece somente dentro do app.':'O registro fica separado do calendário.'}</p>
 ${error}${submit(reminder?'Salvar lembrete':'Salvar registro')}</form>`;
}
export function install(apple){
 return `${detail('Instalar Ritmo','No seu aparelho','Abra o organizador direto pela tela de início.')}
 <div class="install-card"><img src="./assets/app-192.png" alt="" width="64" height="64"><h2>Ritmo</h2><ol>${(apple?['Abra este endereço no Safari.','Toque em Compartilhar.','Escolha Adicionar à Tela de Início.','Se aparecer, ative Abrir como App da Web e toque em Adicionar.']:['Abra o menu do navegador.','Escolha Instalar app ou Adicionar à tela inicial.','Abra o Ritmo pelo ícone para começar.']).map(t=>`<li>${e(t)}</li>`).join('')}</ol></div>
 ${info('Seus dados não sincronizam.','Instale primeiro e use sempre o mesmo ícone e endereço.','IconeLockPurple19')}`;
}
export function preferences(s){
 const p=s.prefs??{name:'',showQuote:true};
 return `${detail('Configurações','Ritmo / Preferências','Do seu jeito, no seu ritmo.')}
 <form id="prefs-form" class="form">
 ${field('Como quer ser chamada?',input('name','text',p.name,'maxlength="36" autocomplete="given-name" placeholder="Seu nome (opcional)"'))}
 <p class="quiet">A saudação acompanha a hora local do aparelho.</p>
 <label class="toggle-field"><span><strong>Frase ao abrir</strong><small>Uma mensagem curta, sem interromper.</small></span><input type="checkbox" name="quote" ${p.showQuote?'checked':''}></label>
 <h2>Prévia da saudação</h2><div class="preview-greetings">${[9,15,20].map(h=>`<p data-greeting-hour="${h}">${e(welcome(new Date(2026,5,16,h),p.name).greeting)}</p>`).join('')}</div>
 ${error}${submit('Salvar preferências')}</form>`;
}
export function whenPicker(s,w,now,showMonth=false,displayMonth=w.date.slice(0,7)){
 const start=toMinutes(w.time),end=toMinutes(w.endTime),duration=start!==null&&end!==null?end-start:null;
 const suggestions=freeSuggestions(s.items,w.date,{ignoreId:w.id,duration:duration||30,preferred:w.time,now});
 return `${detail('Data e horário','Nova atividade','Escolha o dia e ajuste a hora antes de confirmar.')}
 <div class="section-head"><h2>${e(long(w.date))}</h2><button class="text-button" data-action="toggle-month">${showMonth?'Fechar mês':'Ver mês'}</button></div>
 ${showMonth?`<section class="calendar-box"><div class="calendar-top"><h2>${e(monthHeading(displayMonth))}</h2><div><button class="icon-button" data-action="picker-month" data-dir="-1" aria-label="Mês anterior">${ico('IconeBackPurple20')}</button><button class="icon-button" data-action="picker-month" data-dir="1" aria-label="Próximo mês">${ico('IconeChevPurple19')}</button></div></div>${monthCells(s,displayMonth,w.date,w.date,true)}</section>`:weekStrip(s,w.date,'pick-day')}
 <form id="when-form" class="form when-form">
 <div class="section-head"><div><h2>Início</h2><p class="quiet">Sugestões deste dia</p></div><button class="text-button" type="button" data-action="no-time">Deixar sem horário</button></div>
 ${suggestions.length?`<div class="options">${suggestions.map(t=>`<button type="button" data-action="quick-time" data-time="${t}" aria-pressed="${t===w.time}">${t}</button>`).join('')}</div>`:'<p class="quiet">Sem sugestões para este dia. Você pode informar a hora.</p>'}
 ${field('Horário exato de início',input('time','time',w.time))}
 <h2>Duração</h2><div class="options">${[[30,'30 min'],[60,'1 hora'],[0,'Sem fim']].map(([m,name])=>`<button type="button" data-action="duration" data-value="${m}" aria-pressed="${m===0?duration===null:m===duration}">${name}</button>`).join('')}</div>
 ${field('Horário de fim (opcional)',input('endTime','time',w.endTime))}
 ${hasOverlap(s.items,w.date,w)?'<p class="conflict-note">Já tem uma atividade nesse intervalo. Você pode salvar mesmo assim.</p>':''}
 ${error}${submit('Confirmar · '+scheduleLabel(w))}</form>`;
}
export function copyActivity(s,source,selected,month,day){
 const total=selected.size;
 return `${detail('Copiar atividade','Ritmo / Agenda','Escolha uma ou mais datas no calendário.')}
 <div class="info lilac">${ico('Copy')}<div><strong>${e(source.title)}</strong><small>${e(scheduleLabel(source)+' · '+groupName(s,source.group))}</small></div></div>
 <section class="calendar-box copy-calendar"><div class="calendar-top"><h2>${e(monthHeading(month))}</h2><div><button class="icon-button" data-action="copy-month" data-dir="-1" aria-label="Mês anterior">${ico('IconeBackPurple20')}</button><button class="icon-button" data-action="copy-month" data-dir="1" aria-label="Próximo mês">${ico('IconeChevPurple19')}</button></div></div>${monthCells(s,month,selected,day)}</section>
 <section class="block copy-summary"><h2>${total===1?'1 data selecionada':total+' datas selecionadas'}</h2>
 ${total?`<div class="copy-chips">${[...selected].sort().map(d=>`<button type="button" class="copy-chip" data-action="copy-day" data-date="${d}" aria-label="Remover ${e(long(d))}">${e(humanDate(d,{day:'2-digit',month:'2-digit',year:'numeric'}))} ×</button>`).join('')}</div>`:''}
 <p class="quiet">Cada cópia é avulsa e começa em aberto. A atividade original não muda.</p>
 <form id="copy-form" class="form">${error}<button type="submit" class="primary" ${total?'':'disabled'}>${total?'Criar '+total+(total===1?' cópia':' cópias'):'Selecione as datas'}</button></form></section>`;
}
