import {header,icon as glyph} from './mobile.mjs';
import {humanDate,occurs,validDate,TYPES,repeatLabel} from './domain.mjs';
import {notesForActivity} from './note-links.mjs';
import {e} from './ui.mjs';
const fold=v=>v.normalize('NFD').replace(/\p{M}/gu,'').toLocaleLowerCase('pt-BR');
export function findNotes(notes,{query='',tag='',pinned=false,scope='all',items=[]}={}){
 const activityNames=new Map(items.map(i=>[i.id,i.title]));
 const words=fold(query.trim()).split(/\s+/).filter(Boolean);
 return notes.filter(n=>{
  if((scope==='loose'&&n.link)||(scope==='linked'&&!n.link)||(pinned&&!n.pinned)||(tag&&n.tag!==tag))return false;
  const blob=fold([n.title,n.body,n.tag,activityNames.get(n.link?.activityId),...n.checks.map(c=>c.text)].join(' '));
  return words.every(word=>blob.includes(word));
 }).sort((a,b)=>Number(b.pinned)-Number(a.pinned)||b.updatedAt-a.updatedAt);
}
const icon=(key)=>`<img class="icon" src="./assets/${key}.svg" alt="">`;
const noteTitle=(name,kicker,body)=>`<div class="kicker">${e(kicker)}</div><h1>${e(name)}</h1><p class="quiet">${e(body)}</p>`;
export function notesList(s,filters){
 const tags=[...new Set(s.notes.map(n=>n.tag).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'pt-BR'));
 return `${header('Notas','Seu caderno','new-note','Plus','Nova nota')}
 <label class="notes-search"><span class="sr-only">Buscar notas</span><input id="notes-search" type="search" placeholder="Buscar nas notas" value="${e(filters.query)}"></label>
 <div class="notes-filters" aria-label="Tipo de nota">${[['all','Todas'],['loose','Avulsas'],['linked','Vinculadas'],['pinned','Favoritas']].map(([id,label])=>`<button class="text-button filter-chip" data-action="notes-filter" data-filter="${id}" aria-pressed="${id==='pinned'?filters.pinned:!filters.pinned&&filters.scope===id}">${label}</button>`).join('')}
 <label ${tags.length?'':'hidden'}><span class="sr-only">Filtrar por etiqueta</span><select id="notes-tag"><option value="">Toda etiqueta</option>${tags.map(t=>`<option value="${e(t)}" ${filters.tag===t?'selected':''}>${e(t)}</option>`).join('')}</select></label></div>
 <section id="note-results" aria-label="Resultados de notas">${noteResults(s,filters)}</section>`;
}
export function noteResults(s,filters){
 const matches=findNotes(s.notes,{...filters,items:s.items});
 if(!matches.length)return s.notes.length
  ?'<div class="empty"><strong>Nenhuma nota encontrada</strong><p>Tente mudar o texto ou remover um filtro.</p></div>'
  :`<div class="notes-empty"><span class="route-mark lilac">${icon('NoteActive')}</span><strong>Seu caderno começa aqui</strong><p>Guarde uma ideia ou monte uma lista de coisas a fazer.</p><button class="secondary" data-action="new-note">Criar primeira nota</button></div>`;
 return `<div class="note-grid">${matches.map((n,index)=>{
  const done=n.checks.filter(c=>c.done).length;
  const first=!index||matches[index-1].pinned!==n.pinned;
  const group=n.pinned?'Fixadas':'Recentes';
  const count=matches.filter(v=>v.pinned===n.pinned).length;
  return `${first?`<div class="row-heading"><h2>${group}</h2><small>${count} ${count===1?'nota':'notas'}</small></div>`:''}
  <button class="note-card ${n.pinned?(index%2?'mint':'lav'):''}" data-action="open-note" data-id="${e(n.id)}">
  <span class="note-card-top"><strong>${e(n.title||'Sem título')}</strong>${n.pinned?glyph('pin'):glyph('ChevronRight')}</span>
  ${n.body.trim()?`<span class="note-summary">${e(n.body.slice(0,145))}</span>`:''}
  ${n.checks.slice(0,3).map(x=>`<span class="mini-check ${x.done?'checked':''}">${e(x.text)}</span>`).join('')}
  ${n.checks.length?`<small>${done} de ${n.checks.length} concluídos</small>`:''}
  ${n.tag?`<span class="note-tag">${e(n.tag)}</span>`:''}
  ${n.link?`<span class="note-link-label">${glyph('calendar-days')} ${e(linkLabel(n.link,s.items.find(i=>i.id===n.link.activityId)))}</span>`:''}</button>`;
 }).join('')}</div>`;
}
export function noteEditor(n,s={items:[]}){
 const linked=s.items.find(i=>i.id===n.link?.activityId);
 return `<div class="detail-top"><button class="back" data-action="back" aria-label="Voltar">${icon('IconeBackPurple20')}</button></div>
 ${noteTitle(n.id?'Editar nota':'Nova nota','Ritmo / Caderno','Escreva livremente ou associe a nota a uma tarefa ou lembrete.')}
 <form id="note-form" class="form note-form">
 <section class="note-destination" aria-labelledby="note-destination-title">
 <h2 id="note-destination-title">Onde a nota fica</h2>
 ${s.items.length?`<button type="button" class="note-link" data-action="link-picker" ${linked?'aria-label="Alterar atividade vinculada"':''}><span><strong>${linked?e(linked.title):'Vincular a uma atividade'}</strong><small>${linked?e(linkScope(n.link)):'Opcional · sem vínculo, fica só em Notas'}</small></span>${icon('IconeChevPurple18')}</button>`:'<div class="note-link"><span><strong>Nota avulsa</strong><small>Não há tarefas ou lembretes neste aparelho. Salve a nota e vincule depois de criar uma atividade.</small></span></div>'}
 </section>
 <label class="field"><span>Título</span><input name="title" maxlength="100" value="${e(n.title)}" placeholder="Ex.: Ideias da semana"></label>
 <label class="field"><span>Anotação</span><textarea name="body" rows="6" maxlength="8000" placeholder="Escreva aqui…">${e(n.body)}</textarea></label>
 <div class="note-options"><label class="field"><span>Etiqueta (opcional)</span><input name="tag" maxlength="36" value="${e(n.tag)}" placeholder="Ex.: Casa"></label><label class="note-favorite"><input type="checkbox" name="pinned" ${n.pinned?'checked':''}> Favorita</label></div>
 <div class="section-head"><h2>Checklist</h2><span class="quiet" id="note-check-progress">${n.checks.filter(c=>c.done).length} de ${n.checks.length} marcados</span></div>
 <div class="note-checks">${n.checks.map(c=>`<div class="note-check">
   <label><input type="checkbox" name="done" value="${e(c.id)}" ${c.done?'checked':''}> <span>${e(c.text)}</span></label>
   <button type="button" class="text-button danger" data-action="remove-check" data-id="${e(c.id)}" aria-label="Remover item: ${e(c.text)}">×</button>
 </div>`).join('')}</div>
 <div class="note-new-check"><label><span class="sr-only">Novo item do checklist</span><input type="text" name="check" maxlength="200" placeholder="Novo item do checklist"></label><button class="soft-add" type="button" data-action="add-check">Adicionar</button></div>
 <p class="form-error" role="alert" hidden></p>
 <button class="primary" type="submit">Salvar nota</button>
 ${n.id?'<button class="secondary danger" type="button" data-action="delete-note">Excluir nota</button>':''}
 </form>`;
}

const linkScope=link=>link.scope==='day'?'Só em '+humanDate(link.date,{day:'numeric',month:'long',year:'numeric'}):link.scope==='series'?'Série inteira':'Atividade';
const linkLabel=(link,activity)=>[activity?.title,linkScope(link)].filter(Boolean).join(' · ');
export function activityNotes(s,item,occurrence) {
 const notes=notesForActivity(s.notes,item.id,occurrence).concat(item.origin?s.notes.filter(n=>n.link?.scope==='series'&&n.link.activityId===item.origin.id):[]);
 return `<section class="activity-notes" aria-label="Notas desta atividade"><div class="section-head"><h2>Notas desta atividade</h2>
 <button type="button" class="text-button" data-action="activity-note">+ Adicionar nota</button></div>
 ${occurrence&&item.repeat!=='once'?`<small class="quiet">Notas da série e de ${e(humanDate(occurrence))}</small>`:''}
 ${notes.length?notes.map(n=>`<button type="button" class="note-link-row" data-action="open-note" data-id="${e(n.id)}"><span><strong>${e(n.title||'Sem título')}</strong><small>${e(linkScope(n.link))}</small></span>${icon('IconeChevPurple18')}</button>`).join(''):'<p class="quiet">Guarde instruções, listas ou o que aconteceu neste dia.</p>'}</section>`;
}
export function activityChoices(s,query,current){
 const q=fold(query.trim());
 const groups=new Map(s.groups.map(g=>[g.id,g.name]));
 const matches=s.items.filter(i=>fold([i.title,groups.get(i.group),TYPES[i.type]].join(' ')).includes(q))
 .sort((a,b)=>Number(b.id===current)-Number(a.id===current)||b.date.localeCompare(a.date)||a.title.localeCompare(b.title,'pt-BR'));
 return matches.length?matches.map(i=>`<button class="note-link-row" type="button" data-action="choose-link" data-id="${e(i.id)}"><span><strong>${e(i.title)}</strong><small>${e(TYPES[i.type])} · ${e(groups.get(i.group))} · ${i.bucket?'Sem data':i.repeat==='once'?e(humanDate(i.date,{day:'numeric',month:'short',year:'numeric'})):e(repeatLabel(i))}${current===i.id?' · Vinculada':''}</small></span>${icon('IconeChevPurple18')}</button>`).join(''):`<p class="quiet">${s.items.length?'Nenhuma atividade encontrada.':'Crie uma atividade na agenda para poder vincular.'}</p>`;
}
export function linkPicker(s,n,query){
 return `<div class="detail-top"><button class="back" data-action="back" aria-label="Voltar">${icon('IconeBackPurple20')}</button></div>
 ${noteTitle('Vincular atividade','Ritmo / Caderno','Toque na tarefa ou lembrete que deve mostrar esta nota.')}
 <label class="field note-link-search"><span>Buscar atividade</span><input id="link-search" type="search" value="${e(query)}" placeholder="Ex.: Hidratação"></label>
 ${n.link?`<button class="text-button" data-action="unlink">Transformar em nota avulsa</button>`:''}
 <section id="link-results" aria-label="Atividades encontradas" aria-live="polite">${activityChoices(s,query,n.link?.activityId)}</section>`;
}
export function scopePicker(i,day,current){
 const isDay=current==='day'||(!current&&validDate(day)&&occurs(i,day));
 return `<div class="detail-top"><button class="back" data-action="back" aria-label="Voltar">${icon('IconeBackPurple20')}</button></div>
 ${noteTitle('Onde a nota aparece?','Ritmo / Atividade recorrente',i.title)}
 <form id="note-scope-form" class="form">
 <fieldset class="note-scope-options"><legend class="sr-only">Escolha em quais dias a nota aparece</legend>
 <label class="note-scope"><input type="radio" name="scope" value="series" ${isDay?'':'checked'}><span><strong>Em todas as repetições</strong><small>A mesma nota aparece sempre que a atividade acontece.</small></span></label>
 <label class="note-scope"><input type="radio" name="scope" value="day" ${isDay?'checked':''}><span><strong>Só em um dia</strong><small>Escolha a data da atividade.</small></span></label>
 </fieldset>
 <div id="note-scope-day" ${isDay?'':'hidden'}><label class="field"><span>Dia em que a atividade acontece</span><input name="day" type="date" value="${e(day)}" min="${e(i.date)}" required ${isDay?'':'disabled'}></label><p class="quiet">${e(repeatLabel(i))}</p></div>
 <p class="form-error" role="alert" hidden></p>
 <button class="primary" type="submit">Usar esta atividade</button></form>`;
}
