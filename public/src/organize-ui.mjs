import {e} from './ui.mjs';
import {addDays,dateLabel,entriesFor,humanDate,scheduleLabel,occurs} from './domain.mjs';
import {BUCKETS,did,dayPriorities,overdue,weekPlan,occurrenceKey,clash} from './organize.mjs';

const ic=(n)=>`<img class="icon" src="./assets/${n}.svg" alt="">`;
const attrs=(id='',day='')=>` data-id="${e(id)}" data-date="${e(day)}"`;
const b=(s,a,cl='text-button',att='')=>`<button type="button" class="${cl}" data-action="${a}" ${att}>${e(s)}</button>`;
const submit=s=>`<button class="primary" type="submit">${e(s)}</button>`;
const err='<p class="form-error" role="alert" hidden></p>';
const page=(title,which,text='')=>`<div class="org-head"><button class="back" data-action="back" aria-label="Voltar">${ic('IconeBackPurple20')}</button><div class="kicker">Ritmo / ${e(which)}</div><h1>${e(title)}</h1><p>${e(text)}</p></div>`;
const none=(title,text)=>`<div class="empty"><strong>${e(title)}</strong><p>${e(text)}</p></div>`;
const row=(title,copy,action,att='',icon='IconeCalPurple21')=>`<button class="org-row" type="button" data-action="${action}" ${att}><span class="route-mark lilac">${ic(icon)}</span><span><strong>${e(title)}</strong><small>${e(copy)}</small></span>${ic('IconeChevPurple18')}</button>`;
const heading=(label,content='')=>`<div class="section-head"><h2>${e(label)}</h2>${content}</div>`;
const movement=(i)=>i.repeat==='once'?'As outras atividades ficam como estão.':'Apenas este dia muda. As próximas repetições ficam como estão.';
const occurrenceAction=(i)=>i.steps?.length?'open-ritual':'edit';
const eventAttrs=(i,day)=>attrs(i.id,day)+` data-occurrence="${e(day)}"`;
export function todayFocus(s,day){
 const picks=dayPriorities(s,day);
 return `<section class="block org-block">${heading('Prioridades de hoje',b(picks.length?'Editar':'Escolher','pick-priorities'))}
 ${picks.length?picks.map(i=>`<div class="org-split"><label class="task-check"><input type="checkbox" data-action="toggle"${attrs(i.id,day)} aria-label="${e(i.title)}" ${did(s,i.id,day)?'checked':''}><span>${ic('IconeCheckGreen17')}</span></label>${row(i.title,scheduleLabel(i),occurrenceAction(i),eventAttrs(i,day),'Clock')}</div>`).join(''):none('Escolha até 3 atividades','Destaque o que importa no seu dia.')}</section>`;
}
export function todayTools(s,day){
 const late=overdue(s,day);
 return `<section class="block org-block">${heading('Ficou pendente',late.length>3?b('Ver todas','open-overdue'):'')}
 ${late.length?late.slice(0,3).map(({item,day:d})=>lateCard(item,d,day)).join(''):none('Nada pendente','O que ficou para trás aparece aqui.')}</section>
 <section class="block org-block">
 ${row('Caixa de entrada',s.inbox.length?`${s.inbox.length} para organizar`:'Anote algo sem data ou horário','open-inbox','','NoteActive')}
 ${row('Fechar o dia',s.reviewed.includes(day)?'Revisado hoje · abrir novamente':'Revise o que fez e o que ficou','open-review','','IconeCheckGreen17')}
 </section>`;
}
function lateCard(i,day,today){
 return `<article class="org-late"><strong>${e(i.title)}</strong><p>${e(dateLabel(day))} · ${e(scheduleLabel(i))}${i.repeat==='once'?'':' · Recorrente'}</p><div class="org-actions">${b('Reagendar','open-move','secondary',attrs(i.id,day))}${b('Fazer hoje','quick-move','primary',attrs(i.id,day)+` data-dest="${today}"`)}${b('Já fiz','mark-past','text-button',attrs(i.id,day))}</div></article>`;
}
export function overdueView(s,day){const list=overdue(s,day);return page('Ficou pendente','Hoje','Decida o que fazer com as atividades que ficaram para trás.')+
 (list.length?list.map(({item,day:d})=>lateCard(item,d,day)).join(''):none('Nada pendente','Está tudo em ordem.'));}
export function prioritiesView(s,day){
 const all=entriesFor(s.items,day),chosen=new Set(dayPriorities(s,day).map(i=>i.id));
 return page('Prioridades de hoje','Hoje','Escolha até 3. Você pode trocar quando quiser.')+(all.length?
 `<form id="priority-form" class="form">${all.map(i=>`<label class="org-choice"><input type="checkbox" name="priority" value="${e(i.id)}" ${chosen.has(i.id)?'checked':''}><span><strong>${e(i.title)}</strong><small>${e(scheduleLabel(i))}</small></span></label>`).join('')}${err}${submit('Salvar prioridades')}</form>`
 :none('Ainda não tem atividades hoje','Crie uma atividade ou planeje algo da Caixa de entrada.')+b('Nova atividade','new','primary',attrs('',day)));
}
export function inboxView(s,tab,selected,today){
 const tabs=[['capture','Para organizar'],['soon','Em breve'],['someday','Algum dia']];
 let body='';
 if(tab==='capture'){
  const i=s.inbox.find(x=>x.id===selected);
  body=`<form class="form" id="capture-form"><label class="field"><span>O que não quer esquecer?</span><input name="text" placeholder="Ex.: Comprar shampoo" maxlength="100" required></label>${err}${submit('Adicionar à caixa')}</form>
  <section class="block">${heading('Para organizar',`<span class="quiet">${s.inbox.length} itens</span>`)}
  ${s.inbox.length?s.inbox.map(x=>row(x.text,selected===x.id?'Selecionado':'Toque para organizar','select-capture',attrs(x.id),'NoteActive')).join(''):none('Caixa vazia','Anote rapidinho e decida depois.')}</section>
  ${i?`<section class="org-tray" id="capture-actions"><div class="kicker">${e(i.text)}</div><h2>O que isso vai virar?</h2><div class="org-actions">${[['task','Tarefa'],['appointment','Compromisso'],['note','Nota']].map(([k,label])=>b(label,'convert-capture','secondary',attrs(i.id)+` data-kind="${k}"`)).join('')}</div>${b('Excluir da caixa','delete-capture','text-button danger',attrs(i.id))}</section>`:''}`;
 }else{
  const list=s.items.filter(i=>i.bucket===tab).sort((a,b)=>a.title.localeCompare(b.title,'pt-BR'));
  const label=BUCKETS[tab];
  body=`<section class="block">${heading(label)}<p class="quiet">${tab==='soon'?'Para os próximos dias, sem prazo fixo.':'Fica guardado, sem virar atraso.'}</p>
  ${list.length?list.map(i=>row(i.title,'Sem data · Planejar','open-move',attrs(i.id,i.date),'NoteActive')).join(''):none('Nada aqui por enquanto','Organize uma anotação como tarefa na Caixa de entrada.')}</section>`;
 }
 return page('Caixa de entrada','Organizar','Anote agora. Organize quando fizer sentido.')+
 `<div class="org-tabs" aria-label="Destinos da caixa">${tabs.map(([id,label])=>b(label,'inbox-tab','filter-chip',`data-kind="${id}" aria-pressed="${id===tab}"`)).join('')}</div>${body}
 ${row('Hoje','Ver tarefas que já receberam uma data','inbox-today',attrs('',today),'IconeHomePurple20')}`;
}
export function planView(s,day,today,selected){
 const week=weekPlan(s,day),on=week.find(d=>d.day===day);
 const pending=[...s.items.filter(i=>i.bucket==='soon').map(item=>({item,day:item.date})),...overdue(s,today)];
 const pick=pending.find(p=>occurrenceKey(p.item.id,p.day)===selected);
 return page('Planejar semana','Calendário','Veja os dias mais cheios e encaixe suas pendências.')+
 `<div class="section-head org-week-head">${b('‹','plan-week','icon-button','data-dir="-1" aria-label="Semana anterior"')}<strong>${e(dateLabel(week[0].day))} a ${e(dateLabel(week[6].day))}</strong>${b('›','plan-week','icon-button','data-dir="1" aria-label="Próxima semana"')}</div>
 <div class="org-week">${week.map(({day:d,items})=>`<button data-action="plan-day"${attrs('',d)} aria-pressed="${d===day}" aria-label="${e(dateLabel(d))}: ${items.length} atividades"><small>${e(humanDate(d,{weekday:'short'}).replace('.',''))}</small><strong>${Number(d.slice(-2))}</strong><span class="load load-${Math.min(4,items.length)}" aria-hidden="true"></span><small>${items.length}</small></button>`).join('')}</div>
 <section class="block">${heading(dateLabel(day))}${on.items.length?on.items.map(i=>row(i.title,scheduleLabel(i),occurrenceAction(i),eventAttrs(i,day),'Clock')).join(''):none('Dia livre','Escolha algo abaixo para encaixar.')}</section>
 <section class="block">${heading('Para encaixar')}${pending.length?pending.map(({item,day:d})=>b(item.title+' · '+(item.bucket?'Sem data':dateLabel(d)),'plan-select','org-plan-choice',attrs(item.id,d)+` aria-pressed="${selected===occurrenceKey(item.id,d)}"`)).join(''):none('Nada para encaixar','As tarefas Em breve e as pendências aparecem aqui.')}</section>
 ${pick?`<section class="org-tray"><h2>${e(pick.item.title)}</h2><p class="quiet">Destino: ${e(dateLabel(day))} · ${e(scheduleLabel(pick.item))}</p>${day<today?'<p class="quiet">Escolha hoje ou um dia futuro para encaixar.</p>':b('Encaixar no dia escolhido','quick-move','primary',attrs(pick.item.id,pick.day)+` data-dest="${day}"`)}</section>`:''}`;
}
export function moveView(s,i,day,today,selected){
 const next=addDays(today,1), dated=selected&&selected!=='custom'&&!Object.hasOwn(BUCKETS,selected);
 const options=[[today,'Fazer hoje'],[next,'Mover para amanhã'],['custom','Escolher outro dia'],['soon','Guardar em Em breve'],['someday','Guardar em Algum dia']];
 return page('Reagendar','Organizar',i.title)+`<p class="org-callout">${e(movement(i))} ${i.time?'Horário atual: '+e(scheduleLabel(i))+'.':''}</p>
 <form class="form" id="move-form">${options.filter(([k])=>i.bucket!==k&&(i.bucket||k!==day)).map(([k,label])=>`<label class="org-choice"><input type="radio" name="dest" value="${k}" ${selected===k?'checked':''} required><span><strong>${label}</strong><small>${k==='custom'?'Escolha uma data no calendário':Object.hasOwn(BUCKETS,k)?'Sem data e sem virar atraso':e(dateLabel(k))}</small></span></label>`).join('')}
 <label class="field" id="move-custom" ${selected==='custom'?'':'hidden'}><span>Nova data</span><input type="date" name="date" min="${today}" ${selected==='custom'?'required':'disabled'}></label>
 ${dated&&clash(s,i,selected)?'<p class="quiet">Já tem outra atividade nesse horário.</p>':''}${err}${submit('Confirmar mudança')}</form>`;
}
export const reviewList=(s,day)=>entriesFor(s.items,day);
export function reviewView(s,day){
 const all=reviewList(s,day),pending=all.filter(i=>!did(s,i.id,day));
 return page('Fechar o dia','Revisão',dateLabel(day))+
 `<section class="hero org-review"><div class="kicker">Resumo do dia</div><h2>${all.length-pending.length} concluídas · ${pending.length} pendentes</h2><p>Você decide o que levar pra amanhã.</p></section>
 <form class="form block" id="review-form">${heading('Ficou para depois')}
 ${pending.length?pending.map(i=>`<label class="field"><span>${e(i.title)}${i.repeat==='once'?'':' · Só esta ocorrência'}</span><select name="move-${e(i.id)}"><option value="">Deixar pendente</option><option value="tomorrow">Mover para amanhã</option><option value="soon">Guardar em Em breve</option></select></label>`).join(''):none('Nada para reorganizar','Você pode encerrar o dia sem mudanças.')}
 <p class="quiet">Nada é movido até você salvar.</p>${err}${submit('Salvar revisão')}${b('Sair sem mudanças','back','secondary')}</form>`;
}
export function modelsView(s){
 return page('Modelos de rotina','Rotinas','Reaproveite um conjunto de passos sem mudar o modelo original.')+
 `${s.models.map(m=>row(m.title,`${m.steps.length} passos · ${s.groups.find(g=>g.id===m.group)?.name||'Pessoal'}`,'preview-model',attrs(m.id),'IconeRepeatPurple21')).join('')}${b('Criar modelo','new-model','primary')}`;
}
export function modelPreview(m){
 return page(m.title,'Prévia do modelo','Os passos serão reunidos em um único ritual.')+
 `<ol class="org-step-preview">${m.steps.map(step=>`<li>${e(step)}</li>`).join('')}</ol>${b('Personalizar e adicionar','use-model','primary',attrs(m.id))}${b('Editar modelo','edit-model','secondary',attrs(m.id))}`;
}
export function modelForm(s,m){
 return page(m.id?'Editar modelo':'Criar modelo','Rotinas','Um passo por linha. As atividades já criadas não mudam.')+
 `<form id="model-form" class="form"><label class="field"><span>Nome do modelo</span><input name="title" value="${e(m.title)}" maxlength="100" required></label>
 <label class="field"><span>Responsabilidade</span><select name="group">${s.groups.map(g=>`<option value="${e(g.id)}" ${g.id===m.group?'selected':''}>${e(g.name)}</option>`).join('')}</select></label>
 <label class="field"><span>Passos do checklist</span><textarea name="steps" rows="6" maxlength="2020" required>${e(m.steps.join('\n'))}</textarea></label>${err}${submit('Salvar modelo')}</form>`;
}
export function ritualView(s,i,day){
 const all=did(s,i.id,day),steps=new Set(s.rituals[occurrenceKey(i.id,day)]??[]),count=all?i.steps.length:steps.size;
 return page(i.title,'Ritual',dateLabel(day)+' · '+scheduleLabel(i))+
 `<section class="hero org-review"><div class="kicker">Progresso deste dia</div><h2>${count} de ${i.steps.length} passos</h2><progress value="${count}" max="${i.steps.length}" aria-label="Passos concluídos"></progress></section>
 <section class="block">${heading('Passos')}${i.steps.map((step,index)=>`<label class="org-choice"><input type="checkbox" data-action="ritual-step"${attrs(i.id,day)} data-step="${index}" ${all||steps.has(index)?'checked':''}><span><strong>${e(step)}</strong></span></label>`).join('')}</section>
 ${i.repeat!=='once'?'<p class="org-callout">Cada repetição começa com um checklist novo.</p>':''}
 ${all?'<p class="org-callout">Ritual concluído. Desmarque um passo para reabrir.</p>':b('Concluir ritual','finish-ritual','primary',attrs(i.id,day))}${b('Editar atividade','edit','secondary',eventAttrs(i,day))}`;
}
