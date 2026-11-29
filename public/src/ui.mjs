import {HAIR,REPEATS,TYPES,entriesFor,monthGrid,moveMonth,dateOf,humanDate,capital,isDue,cycleDue,nextHair,occurs} from './domain.mjs';
export const e=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ico=(n)=>`<img class="icon" src="./assets/${n}.svg" alt="">`;
const btn=(title,action,cl='primary',data='')=>`<button type="button" class="${cl}" data-action="${action}" ${data}>${e(title)}</button>`;
export const nav=view=>[['today','Hoje','Home'],['calendar','Calendário','Cal'],['routines','Rotinas','Repeat']].map(([id,t,i])=>`<button data-nav="${id}" ${id===view?'aria-current="page"':''}><span>${ico('Icone'+i+(id===view?'Purple21':'Sub21'))}</span>${t}</button>`).join('');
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
 const checked=done(s,i,d);
 const meta=[i.time,groupName(s,i.group),i.type==='reminder'?(isDue(d,i.time,now)&&!checked?'Lembrete pendente':'Lembrete'):''].filter(Boolean).join(' · ');
 return `<li class="item ${checked?'done':''}"><label class="task-check"><input type="checkbox" data-action="toggle" data-id="${e(i.id)}" data-date="${d}" aria-label="${e(i.title)}" ${checked?'checked':''}><span aria-hidden="true">${ico('IconeCheckGreen17')}</span></label><button class="item-text" data-action="edit" data-id="${e(i.id)}"><strong>${e(i.title)}</strong><small>${e(meta)}</small></button></li>`;
 }).join('')}</ul>`:'';
}
export function today(s,d,now){
 const all=entriesFor(s.items,d), completed=all.filter(i=>done(s,i,d)).length, next=nextHair(s.items,s.completed,d);
 return `${heading('Hoje',long(d),d)}
 <section class="hero" aria-label="Progresso de hoje">${ico('IlustracaoRitmoEmOrbita')}<div class="kicker">No seu ritmo</div><strong class="hero-number">${completed} de ${all.length}</strong><div class="hero-caption">atividades concluídas</div><progress value="${completed}" max="${all.length||1}" aria-label="Progresso do dia"></progress></section>
 ${cycleDue(s.cycle,now)?`<button class="personal-alert" data-action="cycle">${ico('IconeBellPurple22')} Ver seu lembrete pessoal ${ico('IconeChevPurple18')}</button>`:''}
 <section class="block"><h2>Tarefas do dia</h2>${items(s,all,d,now)||empty('Seu dia começa aqui','Adicione uma tarefa ou um lembrete com o botão +.')}</section>
 <section class="block"><h2>Próxima rotina</h2><div class="tinted">${route('Cronograma capilar',next?`${stamp(next.occurrence,next.time,d)} · ${HAIR.find(x=>x.id===next.stage).name}`:'Escolha uma etapa para começar','IconeSparkPurple20','paper','hair')}</div></section>`;
}
export function calendar(s,selected,month,d,now){
 const label=capital(humanDate(month+'-01',{month:'long',year:'numeric'}).replace(' de ',' '));
 return `${heading('Calendário','Escolha uma data para ver o dia.',selected)}
 <section class="calendar-box" aria-label="Calendário mensal"><div class="calendar-top"><h2>${e(label)}</h2><div>${[-1,1].map(n=>`<button class="icon-button" data-action="month" data-month="${moveMonth(month,n)}" aria-label="${n<0?'Mês anterior':'Próximo mês'}">${ico(n<0?'IconeBackPurple20':'IconeChevPurple19')}</button>`).join('')}</div></div>
 <div class="calendar-grid">${['Segunda','Terça','Quarta','Quinta','Sexta','Sábado','Domingo'].map(x=>`<span class="weekday" aria-label="${x}">${x[0]}</span>`).join('')}
 ${monthGrid(month).map(k=>{
 const count=s.items.reduce((n,i)=>n+Number(occurs(i,k)),0), on=k===selected;
 return `<button class="${k.startsWith(month)?'':'outside'} ${on?'selected':''} ${count?'marked':''}" data-action="day" data-date="${k}" aria-pressed="${on}" ${k===d?'aria-current="date"':''} aria-label="${e(long(k))}${count?', '+count+' atividades':''}"><span>${dateOf(k).getDate()}</span></button>`;
 }).join('')}</div></section>
 <section class="block"><div class="section-head"><h2>${e(long(selected))}</h2>${btn('Hoje','day','text-button',`data-date="${d}"`)}</div>${items(s,entriesFor(s.items,selected),selected,now)||empty('Nada marcado','Use o botão + para planejar este dia.')}</section>
 <p class="quiet">Os registros do ciclo não aparecem no calendário.</p>`;
}
export function routines(s,d,installed){
 return `${heading('Rotinas','Organize os lembretes por responsabilidade.',d)}
 ${s.groups.map(g=>{
 const count=s.items.filter(i=>i.group===g.id&&!i.stage).length;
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
 const all=s.items.filter(i=>i.group===id&&!i.stage).sort((a,b)=>a.date.localeCompare(b.date));
 return `${detail(groupName(s,id),'Responsabilidade','Tarefas e lembretes desta área.')}
 ${all.length?`<ul class="items">${all.map(i=>`<li><button class="summary-row" data-action="edit" data-id="${e(i.id)}"><span><strong>${e(i.title)}</strong><small>${e(stamp(i.date,i.time,d))} · ${REPEATS[i.repeat]}</small></span>${ico('IconeChevPurple19')}</button></li>`).join('')}</ul>`:empty('Ainda sem atividades','Crie a primeira atividade desta responsabilidade.')}
 ${btn('Adicionar tarefa ou lembrete','new','primary',`data-group="${e(id)}" data-date="${d}"`)}`;
}
export function hair(s,d){
 const next=nextHair(s.items,s.completed,d);
 return `${detail('Cronograma capilar','Cuidado pessoal')}
 <section class="hero hair-hero">${ico('IconeSparkLime39')}<div class="kicker">Próxima etapa</div><h2>${next?HAIR.find(x=>x.id===next.stage).name:'Monte sua rotina'}</h2><p>${next?e(stamp(next.occurrence,next.time,d)):'Agende a primeira etapa abaixo.'}</p></section>
 <div class="stages">${HAIR.map((stage,i)=>{
 const all=s.items.filter(x=>x.stage===stage.id), soon=nextHair(all,s.completed,d);
 return `<section class="stage"><div class="stage-head"><span class="stage-n ${next?.stage===stage.id?'lime':'lilac'}">0${i+1}</span><button class="stage-add" data-action="new" data-group="cuidado" data-stage="${stage.id}" data-date="${d}"><span><strong>${stage.name}</strong><small>${soon?e(stamp(soon.occurrence,soon.time,d)):'Toque para agendar'}</small></span><span aria-hidden="true">+</span></button></div>
 ${all.map(x=>`<button class="stage-edit" data-action="edit" data-id="${e(x.id)}">${e(x.title)} <small>${REPEATS[x.repeat]}</small></button>`).join('')}</section>`;
 }).join('')}</div>`;
}
export function cycle(s){
 const dates=s.cycle.dates.slice().reverse(),r=s.cycle.reminder;
 return `${detail('Ciclo menstrual','Área privada / opcional','Registre datas e, se quiser, programe um aviso.')}
 <section class="cycle-hero rose">${ico('IconeDropBerry33')}<div class="kicker">Último início registrado</div><h2>${dates[0]?e(humanDate(dates[0])):'Nenhum registro'}</h2><small>Data informada por você, sem estimativas.</small></section>
 ${btn('Registrar início','cycle-date')}
 <section class="block"><h2>Lembrete discreto</h2><div class="reminder-card"><strong>“Ver seu lembrete pessoal”</strong><p>${r?`Agendado para ${e(humanDate(r.date))}, às ${r.time}.`:'Aparece em Hoje sem citar o ciclo, se você ativar.'}</p>
 <div class="inline-actions">${btn(r?'Editar lembrete':'Configurar lembrete','cycle-reminder','text-button')}${r?btn('Desativar','clear-reminder','text-button danger'):''}</div></div></section>
 ${dates.length?`<section class="block"><h2>Histórico</h2><ul class="history">${dates.map(d=>`<li><span>${e(humanDate(d,{day:'numeric',month:'long',year:'numeric'}))}</span>${btn('Excluir','delete-cycle','text-button danger',`data-date="${d}" aria-label="Excluir registro de ${e(humanDate(d))}"`)}</li>`).join('')}</ul></section>`:''}
 ${info('Dados só no aparelho','Sem sincronização ou senha no app. Limpar os dados do navegador apaga os registros.','IconeLockBerry21','rose')}`;
}
const select=(name,opts,value)=>`<select name="${name}">${opts.map(([k,t])=>`<option value="${e(k)}" ${value===k?'selected':''}>${e(t)}</option>`).join('')}</select>`;
const input=(n,t,v,opt='')=>`<input name="${n}" type="${t}" value="${e(v)}" ${opt}>`;
const field=(t,control)=>`<label class="field"><span>${t}</span>${control}</label>`;
const error='<p class="form-error" role="alert" hidden></p>';
const submit=t=>`<button type="submit" class="primary">${t}</button>`;
export function itemForm(s,i){
 return `${detail(i.id?'Editar atividade':'Nova atividade','Organizador','Escolha o que fazer e quando.')}
 <form id="item-form" class="form" data-id="${e(i.id)}">
 ${field('O que lembrar?',input('title','text',i.title,'placeholder="Ex.: Hidratação capilar" maxlength="100" required'))}
 ${field('Tipo',select('type',Object.entries(TYPES),i.type))}
 ${field('Responsabilidade',select('group',s.groups.map(g=>[g.id,g.name]),i.group))}
 <div id="hair-field" ${i.group==='cuidado'?'':'hidden'}>${field('Etapa do cronograma capilar',select('stage',[['','Nenhuma'],...HAIR.map(x=>[x.id,x.name])],i.stage))}</div>
 <div class="form-two">${field('Data',input('date','date',i.date,'required min="2000-01-01" max="9999-12-31"'))}${field('Horário (opcional)',input('time','time',i.time))}</div>
 ${field('Repetir',select('repeat',Object.entries(REPEATS),i.repeat))}
 ${info('Lembretes dentro do Ritmo','Veja os avisos em Hoje. Não há notificações com o app fechado.','IconeBellPurple22')}
 ${error}${submit(i.id?'Salvar alterações':'Salvar atividade')}${i.id?btn('Excluir atividade','delete-item','secondary danger',`data-id="${e(i.id)}"`):''}
 </form>`;
}
export function groupForm(){
 return `${detail('Nova responsabilidade','Rotinas','Crie uma área para organizar suas atividades.')}
 <form id="group-form" class="form">${field('Nome',input('name','text','','required maxlength="45" placeholder="Ex.: Estudos"'))}${error}${submit('Criar responsabilidade')}</form>`;
}
export function cycleForm(s,d,reminder){
 const r=s.cycle.reminder;
 return `${detail(reminder?'Lembrete pessoal':'Registrar início','Área privada',reminder?'Escolha quando mostrar o aviso dentro do Ritmo.':'Escolha o primeiro dia do ciclo.')}
 <form id="${reminder?'cycle-reminder-form':'cycle-date-form'}" class="form">
 ${field(reminder?'Data do lembrete':'Data de início',input('date','date',reminder?r?.date||d:d,reminder?`required min="${d}" max="9999-12-31"`:`required min="2000-01-01" max="${d}"`))}
 ${reminder?field('Horário',input('time','time',r?.time||'09:00','required')):''}
 <p class="quiet">${reminder?'O aviso não cita o ciclo e aparece somente dentro do app.':'O registro fica separado do calendário.'}</p>
 ${error}${submit(reminder?'Salvar lembrete':'Salvar registro')}</form>`;
}
export function install(apple){
 return `${detail('Instalar Ritmo','No seu aparelho','Abra o organizador direto pela tela de início.')}
 <div class="install-card"><img src="./assets/app-192.png" alt="" width="64" height="64"><h2>Ritmo</h2><ol>${(apple?['Abra este endereço no Safari.','Toque em Compartilhar.','Escolha Adicionar à Tela de Início.','Se aparecer, ative Abrir como App da Web e toque em Adicionar.']:['Abra o menu do navegador.','Escolha Instalar app ou Adicionar à tela inicial.','Abra o Ritmo pelo ícone para começar.']).map(t=>`<li>${e(t)}</li>`).join('')}</ol></div>
 ${info('Seus dados não sincronizam.','Instale primeiro e use sempre o mesmo ícone e endereço.','IconeLockPurple19')}`;
}
