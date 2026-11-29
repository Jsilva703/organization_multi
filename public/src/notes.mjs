import {e} from './ui.mjs';
const fold=v=>v.normalize('NFD').replace(/\p{M}/gu,'').toLocaleLowerCase('pt-BR');
export function findNotes(notes,{query='',tag='',pinned=false}={}){
 const words=fold(query.trim()).split(/\s+/).filter(Boolean);
 return notes.filter(n=>{
  if((pinned&&!n.pinned)||(tag&&n.tag!==tag))return false;
  const blob=fold([n.title,n.body,n.tag,...n.checks.map(c=>c.text)].join(' '));
  return words.every(word=>blob.includes(word));
 }).sort((a,b)=>Number(b.pinned)-Number(a.pinned)||b.updatedAt-a.updatedAt);
}
const icon=(key)=>`<img class="icon" src="./assets/${key}.svg" alt="">`;
const noteTitle=(name,kicker,body)=>`<div class="kicker">${e(kicker)}</div><h1>${e(name)}</h1><p class="quiet">${e(body)}</p>`;
export function notesList(s,filters){
 const tags=[...new Set(s.notes.map(n=>n.tag).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'pt-BR'));
 return `<header class="notes-head"><div>${noteTitle('Notas','Ritmo / Caderno','Ideias, listas e coisas pra lembrar.')}</div><button class="plus" data-action="new-note" aria-label="Nova nota">${icon('IconePlusPaper24')}</button></header>
 <label class="notes-search"><span class="sr-only">Buscar notas</span><input id="notes-search" type="search" placeholder="Buscar por texto, checklist ou etiqueta" value="${e(filters.query)}"></label>
 <div class="notes-filters"><button class="text-button filter-chip" data-action="notes-filter" data-filter="all" aria-pressed="${!filters.pinned}">Todas</button><button class="text-button filter-chip" data-action="notes-filter" data-filter="pinned" aria-pressed="${filters.pinned}">Favoritas</button>
 <label><span class="sr-only">Filtrar por etiqueta</span><select id="notes-tag"><option value="">Toda etiqueta</option>${tags.map(t=>`<option value="${e(t)}" ${filters.tag===t?'selected':''}>${e(t)}</option>`).join('')}</select></label></div>
 <section id="note-results" aria-label="Resultados de notas">${noteResults(s,filters)}</section>`;
}
export function noteResults(s,filters){
 const matches=findNotes(s.notes,filters);
 if(!matches.length)return s.notes.length
  ?'<div class="empty"><strong>Nenhuma nota encontrada</strong><p>Tente mudar o texto ou remover um filtro.</p></div>'
  :`<div class="notes-empty"><span class="route-mark lilac">${icon('NoteActive')}</span><strong>Seu caderno começa aqui</strong><p>Guarde uma ideia ou monte uma lista de coisas a fazer.</p><button class="secondary" data-action="new-note">Criar primeira nota</button></div>`;
 return `<div class="note-grid">${matches.map(n=>{
  const done=n.checks.filter(c=>c.done).length;
  const summary=(n.body.trim()||n.checks.map(c=>c.text).join(' · ')).slice(0,145);
  return `<button class="note-card ${n.pinned?'pinned':''}" data-action="open-note" data-id="${e(n.id)}">
   <span class="note-card-top">${n.tag?`<span class="note-tag">${e(n.tag)}</span>`:'<span></span>'}${n.pinned?'<small>Favorita</small>':''}</span>
   <strong>${e(n.title||'Sem título')}</strong>${summary?`<span class="note-summary">${e(summary)}</span>`:''}
   ${n.checks.length?`<small class="note-count">${done} de ${n.checks.length} concluídos</small>`:''}
  </button>`;
 }).join('')}</div>`;
}
export function noteEditor(n){
 return `<div class="detail-top"><button class="back" data-action="back" aria-label="Voltar">${icon('IconeBackPurple20')}</button></div>
 ${noteTitle(n.id?'Editar nota':'Nova nota','Ritmo / Caderno','Guarde o que não cabe na agenda.')}
 <form id="note-form" class="form note-form">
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
