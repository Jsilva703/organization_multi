import {subhead,icon,control} from './mobile.mjs';
import {humanDate} from './domain.mjs';
import {safeExerciseUrl,setRows} from './workouts.mjs';

const e=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const b=(text,action,kind='text-button',attrs='')=>`<button type="button" class="${kind}" data-action="${action}" ${attrs}>${e(text)}</button>`;
const err='<p class="form-error" role="alert" hidden></p>';
const submit=(s)=>`<button type="submit" class="primary">${e(s)}</button>`;
const field=(title,inner)=>`<label class="field"><span>${title}</span>${inner}</label>`;
const title=(heading,sub)=>`<header class="screen-head meal-head">${b('Voltar','back')}<p class="kicker">Ritmo · Treinos</p><h1>${e(heading)}</h1><p>${e(sub)}</p></header>`;
const count=w=>w.exercises.reduce((n,x)=>n+x.links.length,0)+w.links.length;
const short=w=>`${w.exercises.length} exercícios · ${count(w)} ${count(w)===1?'link':'links'}`;
function linkList(links){
 return links.length?`<ul class="work-links">${links.flatMap(x=>{
  const url=safeExerciseUrl(x.url);
  return url?`<li><a href="${e(url)}" target="_blank" rel="noopener noreferrer">${e(x.label||'Abrir vídeo')} <small>${e(new URL(url).hostname)}</small></a></li>`:[];
 }).join('')}</ul>`:'';
}
function exerciseDetails(x){
 return `${x.sets.length?`<div class="work-sets" role="table" aria-label="Séries do exercício"><div class="work-set-row work-set-head" role="row"><span role="columnheader">Séries × rep.</span><span role="columnheader">Carga</span><span role="columnheader">Pausa</span></div>
 ${x.sets.map(row=>`<div class="work-set-row" role="row"><span role="cell">${e(row.reps)}</span><span role="cell">${e(row.load||'—')}</span><span role="cell">${e(row.rest||'—')}</span></div>`).join('')}</div>`:''}
 ${x.details?`<p class="work-detail">${e(x.details)}</p>`:''}${linkList(x.links)}`;
}
export function home(training,today){
 const countToday=training.sessions.filter(s=>s.day===today).length;
 return `${title('Treinos','Suas fichas, séries, pausas e vídeos ficam neste aparelho.')}
 <section class="cycle-hero meal-hero"><p class="kicker">Suas fichas</p><h2>${training.routine.length} ${training.routine.length===1?'treino salvo':'treinos salvos'}</h2><small>${countToday?countToday+' com atividade registrada hoje':'Registre os exercícios conforme for fazendo.'}</small></section>
 ${b('Importar ficha em PDF','work-import','primary')}
 <section class="block work-board"><h2>Meus treinos</h2>
 ${training.routine.length?training.routine.map(w=>`<article class="meal-paper meal-inline"><div><strong>${e(w.title)}</strong><small>${e(short(w))}</small></div>${b('Abrir','work-open','text-button',`data-id="${w.id}" aria-label="Abrir ${e(w.title)}"`)}</article>`).join(''):'<p class="quiet">Importe sua primeira ficha para ver os treinos aqui.</p>'}
 </section>`;
}
export function importer(){
 return `${title('Importar ficha','O PDF é lido no aparelho. O Ritmo não envia o arquivo nem abre os links automaticamente.')}
 <form id="work-import-form" class="form">${field('Arquivo PDF','<input type="file" name="pdf" accept=".pdf,application/pdf" required>')}
 <p class="quiet">Use uma ficha com texto selecionável e exercícios numerados. Os links seguem com cada exercício quando o PDF permite identificar a relação.</p>
 <p class="quiet" role="status" data-work-progress></p>${err}${submit('Ler e revisar ficha')}</form>`;
}
export function review(result){
 return `${title('Revisar ficha',`${result.routine.length} treinos reconhecidos. Confira os exercícios, as séries e os links antes de salvar.`)}
 <form id="work-review-form" class="form">
 ${result.unread.length?`<aside class="meal-paper work-warning">Não reconheci exercícios nas páginas ${result.unread.join(', ')}. Elas não serão importadas.</aside>`:''}
 ${result.routine.map((w,i)=>`<article class="meal-paper work-card"><label class="meal-inline"><div><strong>${e(w.title)}</strong><small>Pág. ${w.page} · ${e(short(w))}</small></div><input type="checkbox" name="keep" value="${i}" checked aria-label="Importar ${e(w.title)}"></label>
 ${w.exercises.map(x=>`<details class="work-preview"><summary>${e(x.name)} ${x.links.length?`<small>· ${x.links.length} ${x.links.length===1?'link':'links'}</small>`:''}</summary>${exerciseDetails(x)}</details>`).join('')}
 ${w.notes?`<p class="work-detail">${e(w.notes)}</p>`:''}
 ${w.links.length?`<h3>Links da página sem exercício identificado</h3>${linkList(w.links)}`:''}
 </article>`).join('')}
 <p class="quiet">Os treinos já salvos não são substituídos.</p>${err}${submit('Salvar treinos')}</form>`;
}
export function detail(w,d,session,history=[]){
 if(!w)return title('Treino não encontrado','Volte para abrir outra ficha.');
 const completed=new Set(session?.completed??[]);
 return `${subhead('Treinos',control('schedule-workout','calendar-days','Agendar treino',`data-id="${w.id}"`))}
 <section class="focus-card workout-cover"><img class="icon" src="./assets/IlustracaoRitmoEmOrbita.svg" alt="">
 <span class="kicker">Treino · ${humanDate(d)}</span><h2>${e(w.title)}</h2><small>${completed.size} de ${w.exercises.length} exercícios feitos hoje</small>
 <progress aria-label="Exercícios feitos hoje" max="${w.exercises.length}" value="${completed.size}"></progress></section>
 <div class="row-heading"><h2>Exercícios</h2>${b('Ver histórico','work-history')}</div>
 <section class="exercise-list">${w.exercises.map((x,i)=>`<article>
 <div class="exercise-top"><label class="tap"><input class="tick" type="checkbox" data-work-check="${x.id}" aria-label="Concluído: ${e(x.name)}" ${completed.has(x.id)?'checked':''}></label>
 <details><summary><strong>${e(x.name)}</strong><small>${e(x.sets.map(s=>[s.reps,s.load].filter(Boolean).join(' · ')).join(' / ')||'Ver detalhes')}</small></summary>
 ${exerciseDetails(x)}${b('Editar links','work-edit-links','text-button',`data-id="${x.id}" aria-label="Editar links de ${e(x.name)}"`)}</details>
 ${control('work-start','circle-play','Iniciar '+x.name,`data-index="${i}"`)}</div></article>`).join('')}</section>
 ${b('Começar treino','work-start','primary')}
 ${w.notes?`<section class="block meal-paper"><h2>Observações da ficha</h2><p class="work-detail">${e(w.notes)}</p></section>`:''}
 ${w.links.length?`<section class="block meal-paper"><h2>Outros links da ficha</h2>${linkList(w.links)}</section>`:''}
 <details id="work-history"><summary>Histórico</summary>${history.slice().sort((a,b)=>b.day.localeCompare(a.day)).map(x=>`<p>${humanDate(x.day,{dateStyle:'medium'})} · ${x.completed.length} de ${w.exercises.length} exercícios</p>`).join('')||'Nenhum treino registrado.'}</details>
 ${b('Agendar treino','schedule-workout','secondary',`data-id="${w.id}"`)}
 ${b('Excluir este treino','work-delete','text-button danger')}`;
}
export function clock(ms){
 const seconds=Math.max(0,Math.floor(ms/1000));
 return [Math.floor(seconds/60),seconds%60].map(v=>String(v).padStart(2,'0')).join(':');
}
export function session(w,index,session,started,restUntil){
 const x=w?.exercises[index];if(!x)return subhead('Exercício indisponível');
 const rows=setRows(x),full=session?.completed.includes(x.id),partial=session?.partial?.[x.id]||[];
 return `${subhead(w.title)}<section class="focus-card live-work">
 <div class="section-head"><span class="kicker">Exercício ${index+1} / ${w.exercises.length}</span><strong data-elapsed>${clock(Date.now()-started)}</strong></div>
 <h2>${e(x.name)}</h2><small>${rows.length} ${rows.length===1?'série':'séries'}${rows[0].rest?' · Pausa de '+e(rows[0].rest):''}</small>
 <progress max="${rows.length}" value="${full?rows.length:partial.length}" aria-label="Progresso por série"></progress></section>
 <div class="row-heading"><h2>Séries</h2></div>
 <section class="set-table"><div><span>Série</span><span>Carga</span><span>Repetições</span></div>
 ${rows.map((row,i)=>`<label><span>${i+1}</span><span>${e(row.load||'—')}</span><span>${e(row.reps)}</span><input type="checkbox" class="tick" data-set-index="${i}" aria-label="Concluir série ${i+1}" ${full||partial.includes(i)?'checked':''}></label>`).join('')}</section>
 <div class="rest-time mint">${icon('timer')} Descanso <strong data-rest>${clock(restUntil-Date.now())}</strong></div>
 ${x.details?`<p class="work-detail">${e(x.details)}</p>`:''}${linkList(x.links)}
 ${index+1<w.exercises.length?b('Próximo exercício','work-next','primary'):''}
 ${index?b('Exercício anterior','work-prev','text-button'):''}
 ${b('Voltar à ficha','back','secondary')}`;
}
export function editLinks(x){
 return `${title('Editar links',x.name)}<form id="work-links-form" class="form">
 ${[...x.links,{url:'',label:''}].map((l,i)=>`<section class="meal-paper work-card">${field('Nome do link (opcional)',`<input name="label-${i}" value="${e(l.label)}" maxlength="180">`)}${field('Endereço HTTPS',`<input type="url" name="url-${i}" value="${e(l.url)}" maxlength="2048" autocapitalize="off" inputmode="url" placeholder="https://…">`)}</section>`).join('')}
 <p class="quiet">Para retirar um link, apague o endereço. Links são abertos fora do Ritmo.</p>${err}${submit('Salvar links')}</form>`;
}
