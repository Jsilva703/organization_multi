import {subhead,icon,circle,week as weekPicker,planned,upcoming,control} from './mobile.mjs';
import {addDays,humanDate} from './domain.mjs';
import {weekShopping} from './meals.mjs';

const e=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const b=(text,action,kind='text-button',attrs='')=>`<button type="button" class="${kind}" data-action="${action}" ${attrs}>${e(text)}</button>`;
const err='<p class="form-error" role="alert" hidden></p>';
const submit=(s)=>`<button type="submit" class="primary">${e(s)}</button>`;
const field=(title,inner)=>`<label class="field"><span>${title}</span>${inner}</label>`;
const short=(d)=>humanDate(d,{day:'numeric',month:'short'});
const when=(d)=>humanDate(d,{weekday:'short',day:'numeric',month:'short'});
const amount=(q,u)=>q?`${String(q).replace('.',',')} ${e(u)}`:'Quantidade não confirmada';
const title=(heading,sub)=>`<header class="screen-head meal-head">${b('Voltar','back')}<p class="kicker">Ritmo · Alimentação</p><h1>${e(heading)}</h1><p>${e(sub)}</p></header>`;
function notes(rows){
 return rows.length?`<section class="block meal-notes"><h2>Observações da dieta</h2>${rows.map(n=>`<article class="meal-paper">${n.page?`<small>Pág. ${n.page} do PDF</small>`:''}<p>${e(n.text)}</p></article>`).join('')}</section>`:'';
}
function mealInfo(m){
 return `<strong>${e(m.title)}</strong><small>${[m.time,m.page?`Pág. ${m.page}`:'',`${m.ingredients.length} ingredientes`].filter(Boolean).map(e).join(' · ')}</small>`;
}
export function planner(food,week,day=week,today=day){
 const entries=food.plan.filter(x=>x.day>=week&&x.day<=addDays(week,6)).sort((a,b)=>a.day.localeCompare(b.day));
 const meals=planned(food,day);
 const next=upcoming(meals,day,new Date())||meals.find(m=>!m.checked);
 const market=food.list?.week===week?'meal-market':entries.length?'meal-ingredients':'meal-new';
 return `${subhead('Cardápio',control(market,market==='meal-new'?'Plus':'shopping-basket',market==='meal-new'?'Cadastrar refeição':'Lista de mercado'))}
 ${weekPicker(day,'meal-day',[],food)}
 <div class="row-heading"><h2>${day===today?'Refeições de hoje':e(when(day))}</h2><small>${meals.filter(m=>m.checked).length} de ${meals.length}</small></div>
 ${meals.map((m,i)=>{
 const current=m===next;
 const foods=m.ingredients.map(x=>x.options[x.choice]||x);
 const desc=m.checked?'Concluída':current?'Próxima refeição':foods[0]?.name;
 return `<article class="meal-today ${current?'mint':''}"><div class="daily-row">
 <button class="mobile-row" data-action="meal-edit" data-id="${m.id}">${circle(current?'Salad':['coffee','Utensils','apple','moon'][i%4],current?'pea':i===2?'pink':'lav')}<span class="row-body"><strong>${e(m.title)}</strong><small>${e([m.time,desc].filter(Boolean).join(' · '))}</small></span></button>
 <label class="tap"><input class="tick" type="checkbox" data-meal-done data-date="${day}" data-id="${m.id}" aria-label="Concluir ${e(m.title)}" ${m.checked?'checked':''}></label></div>
 ${current?foods.map(x=>`<div class="food-portion"><span>${e(x.name)}</span><strong>${amount(x.amount,x.unit)}</strong></div>`).join(''):''}</article>`;
 }).join('')||'<p class="empty">Nenhuma refeição planejada para este dia.</p>'}
 ${entries.length||food.list?.week===week?b('Lista de mercado',market,'primary'):''}
 <div class="meal-actions week-controls">${b('Anterior','meal-prev')}<small>${e(short(week))} a ${e(short(addDays(week,6)))}</small>${b('Próxima','meal-next')}</div>
 ${b('Importar dieta em PDF','meal-import','secondary')}
 <section class="block"><h2>Refeições planejadas</h2>
 ${entries.length?entries.map(x=>{const m=food.meals.find(v=>v.id===x.meal);return m?`<article class="meal-paper meal-inline"><div><small>${e(when(x.day))}</small>${mealInfo(m)}</div>${b('Retirar','meal-unplan','text-button',`data-date="${x.day}" data-id="${e(m.id)}" aria-label="Retirar ${e(m.title)} de ${e(short(x.day))}"`)}</article>`:'';}).join(''):'<p class="quiet">Nenhuma refeição nessa semana.</p>'}
 ${food.meals.length?b('Planejar refeições','meal-plan','secondary'):''}</section>
 ${entries.length&&food.list?.week===week?b('Revisar ingredientes','meal-ingredients','primary'):''}

 <section class="block"><h2>Minhas refeições</h2>${food.meals.map(m=>`<article class="meal-paper meal-inline"><div>${mealInfo(m)}</div>${b('Editar','meal-edit','text-button',`data-id="${e(m.id)}" aria-label="Editar ${e(m.title)}"`)}</article>`).join('')}${b('Cadastrar refeição','meal-new','secondary')}</section>
 ${notes(food.notes)}`;
}
export function importView(){
 return `${title('Importar dieta','Escolha um PDF dos seus Arquivos. A leitura acontece no aparelho e o original não é guardado.')}
 <form id="meal-import-form" class="form">${field('Arquivo PDF','<input type="file" accept=".pdf,application/pdf" name="pdf" required>')}
 <p class="quiet">Use um PDF com texto selecionável. Arquivos escaneados ainda não são suportados.</p>
 <p role="status" class="quiet" data-pdf-progress></p>${err}${submit('Ler e revisar dieta')}</form>`;
}
const previewOptions=(i,mi,ii)=> i.options.length?`<details class="meal-alt"><summary>Ver substituições reconhecidas de ${e(i.name)}</summary>
 ${field('Escolher para as compras',`<select name="pick-${mi}-${ii}"><option value="-1">${e(i.name)} (original)</option>${i.options.map((o,j)=>`<option value="${j}">${e(o.name)} · ${amount(o.amount,o.unit)}</option>`).join('')}</select>`)}</details>`:'';
export function importReview(data){
 return `${title('Revisar dieta',`${data.meals.length} refeições reconhecidas em ${data.pages} páginas. Escolha o que salvar. Nada vai pro mercado sem você planejar os dias.`)}
 <form id="meal-review-form" class="form">${data.meals.map((m,mi)=>`<article class="meal-paper meal-preview">
 <label class="meal-inline"><div>${mealInfo(m)}</div><input name="keep" type="checkbox" value="${mi}" checked aria-label="Salvar ${e(m.title)}"></label>
 ${m.ingredients.length?`<ul class="meal-parts">${m.ingredients.map((i,ii)=>`<li><strong>${e(i.name)}</strong><small>${amount(i.amount,i.unit)}${i.needsReview?' · confira antes de comprar':''}</small>${previewOptions(i,mi,ii)}</li>`).join('')}</ul>`:'<p class="quiet">Nenhum ingrediente pôde ser separado. Você pode completar a refeição depois.</p>'}
 ${notes(m.notes)}</article>`).join('')}
 ${notes(data.notes)}
 <p class="quiet">As observações ficam separadas dos ingredientes. Alternativas que precisem de revisão também ficam ali. Se houver opções de refeição pro mesmo horário, planeje só a que pretende usar.</p>
 ${err}${submit('Salvar refeições e observações')}</form>`;
}
export function editMeal(m){
 return `${title(m.id?'Editar refeição':'Nova refeição','As informações só entram nas compras quando você planeja a refeição.')}
 <form id="meal-edit-form" class="form">
 ${field('Nome da refeição',`<input required maxlength="120" name="title" value="${e(m.title)}">`)}
 ${field('Horário (opcional)',`<input type="time" name="time" value="${e(m.time)}">`)}
 <section class="block meal-editor-items"><h2>Ingredientes</h2>
 ${m.ingredients.map((i,j)=>`<fieldset class="meal-paper meal-editor-item"><legend>Ingrediente ${j+1}</legend>
 ${field('Alimento',`<input name="ingredient-${j}" maxlength="220" value="${e(i.name)}" placeholder="Ex.: tomate">`)}
 <div class="meal-quantity">${field('Quantidade',`<input name="amount-${j}" inputmode="decimal" maxlength="24" value="${e(i.rawAmount??i.amount??'')}" placeholder="Ex.: 2">`)}
 ${field('Unidade',`<input name="unit-${j}" maxlength="32" value="${e(i.unit)}" placeholder="Ex.: un, g, ml">`)}</div>
 ${i.options.length?field('Opção para a lista',`<select name="selection-${j}"><option value="-1">Original</option>${i.options.map((o,k)=>`<option value="${k}" ${k===i.choice?'selected':''}>${e(o.name)} · ${amount(o.amount,o.unit)}</option>`).join('')}</select>`):''}
 ${i.needsReview?'<p class="quiet">Se houver alternativas no original, deixe só o alimento escolhido aqui.</p>':''}
 ${b('Retirar ingrediente','meal-food-remove','text-button',`data-id="${j}"`)}</fieldset>`).join('')}
 ${b('Adicionar ingrediente','meal-food-add','secondary')}</section>
 <p class="quiet">Se a quantidade não estiver clara, deixe em branco. Você confere antes de criar a lista.</p>
 ${field('Sua anotação (opcional)',`<textarea name="note" rows="3" maxlength="2000">${e(m.notes.find(x=>x.page===null)?.text??'')}</textarea>`)}
 ${notes(m.notes.filter(x=>x.page!==null))}${err}${submit('Salvar refeição')}
 ${m.id?b('Excluir refeição','meal-delete','text-button danger'):''}
 </form>`;
}
export function schedule(food,week,day=week){
 return `${title('Planejar refeições','Escolha um dia e marque o que pretende preparar. Se quiser, repita em outros dias.')}
 <form id="meal-plan-form" class="form">${field('Dia do cardápio',`<input type="date" name="day" value="${day}" min="${week}" max="${addDays(week,6)}" required>`)}
 ${food.meals.map(m=>`<label class="meal-paper meal-inline"><div>${mealInfo(m)}</div><input name="meal" type="checkbox" value="${e(m.id)}"></label>`).join('')}
 ${err}${submit('Adicionar ao dia')}</form>`;
}
export function reviewList(food,week){
 const {items,unresolved}=weekShopping(food,week);
 return `${title('Revisar ingredientes','Marque o que já tem em casa. Só o restante entra na lista.')}
 <form id="meal-shopping-form" class="form">
 ${unresolved.length?`<section class="meal-paper meal-callout"><strong>${unresolved.length} ingredientes para conferir</strong><p>Volte e edite a refeição para informar quantidades ou escolher uma alternativa. O Ritmo não vai omitir esses itens sem você saber.</p><ul class="meal-parts">${unresolved.map(x=>`<li>${e(x.name)} · ${e(x.meal)}</li>`).join('')}</ul>
 <label class="meal-inline"><span>Gerar uma lista só com o que já foi conferido</span><input type="checkbox" name="acceptPartial"></label></section>`:''}
 ${items.map((x,i)=>`<label class="meal-paper meal-inline"><div><strong>${e(x.name)}</strong><small>${amount(x.amount,x.unit)}</small></div><span class="meal-have"><input type="checkbox" name="have" value="${i}"> Já tenho</span></label>`).join('')}
 ${!items.length?'<p class="quiet">Nenhum ingrediente com quantidade confirmada nesta semana.</p>':''}
 ${err}${items.length?submit(food.list?.week===week?'Atualizar lista do mercado':'Criar lista do mercado'):''}</form>`;
}
const sections=[
 ['Hortifruti',/\b(?:alface|banana|tomate|cebola|maca|pera|abacaxi|cenoura|batata|abobrinha|uva|laranja|morango|couve|brocolis|manga|pepino|pimentao|mamao|limao|abacate)\b/u],
 ['Açougue e peixaria',/\b(?:frango|peixe|carne|patinho|alcatra|lombo|tilapia|salmao|acém|acem)\b/u],
 ['Laticínios e ovos',/\b(?:leite|queijo|iogurte|requeijao|ovo|ovos)\b/u],
 ['Mercearia',/\b(?:arroz|feijao|macarrao|farinha|aveia|granola|azeite|oleo|cafe|cha|sal|acucar)\b/u],
 ['Outros',/.*/u]
];
const grocerySection=x=>{
 const name=x.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
 return sections.find(([,re])=>re.test(name))[0];
};
export function market(food){
 const {list}=food;if(!list)return title('Lista do mercado','Nenhuma lista criada.');
 const complete=list.items.filter(x=>x.checked).length;
 const items=list.items.map((x,i)=>({x,i,section:grocerySection(x.name)}));
 return `${subhead('Lista de mercado',control('meal-add-extra','Plus','Adicionar item'))}
 <section class="basket-total"><div><strong>${complete} de ${list.items.length} itens</strong><small>${short(list.week)} – ${short(addDays(list.week,6))}</small></div>
 <progress aria-label="Itens comprados" value="${complete}" max="${list.items.length||1}"></progress></section>
 ${sections.map(([section])=>{
  const group=items.filter(x=>x.section===section);
  return group.length?`<section class="basket-group"><div class="row-heading"><h2>${section}</h2><small>${group.filter(v=>v.x.checked).length} de ${group.length}</small></div>
 <ul>${group.map(({x,i})=>`<li><label><input class="tick" type="checkbox" data-meal-check="${i}" aria-label="Comprado: ${e(x.name)}" ${x.checked?'checked':''}><span>${e(x.name)}</span><small>${x.amount?amount(x.amount,x.unit):'Item avulso'}</small></label></li>`).join('')}</ul></section>`:'';
 }).join('')}
 <form id="meal-extra-form" class="form">${field('Adicionar item avulso','<input name="extra" maxlength="120" placeholder="Ex.: Café" required>')}${err}${submit('Adicionar item')}</form>`;
}
