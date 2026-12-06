import {humanDate} from './domain.mjs';
import {safeExerciseUrl} from './workouts.mjs';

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
export function detail(w,d,session){
 if(!w)return title('Treino não encontrado','Volte para abrir outra ficha.');
 const completed=new Set(session?.completed??[]);
 return `${title(w.title,`${humanDate(d)} · ${completed.size} de ${w.exercises.length} exercícios feitos hoje`)}
 <progress class="work-progress" aria-label="Exercícios feitos hoje" max="${w.exercises.length}" value="${completed.size}"></progress>
 <section class="work-board">${w.exercises.map((x,i)=>`<article class="meal-paper work-card">
 <label class="meal-inline work-check"><div><small>Exercício ${i+1}</small><strong>${e(x.name)}</strong></div><input type="checkbox" data-work-check="${x.id}" aria-label="Concluído: ${e(x.name)}" ${completed.has(x.id)?'checked':''}></label>
 ${exerciseDetails(x)}${b('Editar links','work-edit-links','text-button',`data-id="${x.id}" aria-label="Editar links de ${e(x.name)}"`)}</article>`).join('')}</section>
 ${w.notes?`<section class="block meal-paper"><h2>Observações da ficha</h2><p class="work-detail">${e(w.notes)}</p></section>`:''}
 ${w.links.length?`<section class="block meal-paper"><h2>Outros links da ficha</h2>${linkList(w.links)}</section>`:''}
 ${b('Excluir este treino','work-delete','text-button danger')}`;
}
export function editLinks(x){
 return `${title('Editar links',x.name)}<form id="work-links-form" class="form">
 ${[...x.links,{url:'',label:''}].map((l,i)=>`<section class="meal-paper work-card">${field('Nome do link (opcional)',`<input name="label-${i}" value="${e(l.label)}" maxlength="180">`)}${field('Endereço HTTPS',`<input type="url" name="url-${i}" value="${e(l.url)}" maxlength="2048" autocapitalize="off" inputmode="url" placeholder="https://…">`)}</section>`).join('')}
 <p class="quiet">Para retirar um link, apague o endereço. Links são abertos fora do Ritmo.</p>${err}${submit('Salvar links')}</form>`;
}
