import {addDays,humanDate,dateOf,capital} from './domain.mjs';
import {e,subhead,icon,route} from './mobile.mjs';
import {questions,stages,productOf,totals,stepsFor,suggestion} from './rapunzel.mjs';

const short=d=>humanDate(d,{day:'numeric',month:'short'}).replace(' de ',' ').replace('.','');
const full=d=>humanDate(d,{day:'numeric',month:'long',year:'numeric'});
const range=p=>short(p.start)+' – '+short(addDays(p.start,29));
const b=(action,title,cls='text-button',attrs='')=>`<button type="button" class="${cls}" data-action="rap-${action}" ${attrs}>${title}</button>`;
const head=(title,more='')=>`<div class="row-heading"><h2>${title}</h2>${more}</div>`;
const note=(name,title,value)=>`<label class="field"><span>${title}</span><textarea rows="3" name="${name}" maxlength="2000">${e(value)}</textarea></label>`;
const meter=(value,label)=>`<progress value="${value}" max="100" aria-label="${label}"></progress>`;
const tag=stage=>`<span class="rp-tag rp-${stage}">${stages[stage]}${stage==='acid'?' opcional':''}</span>`;
const pack=(style,title)=>`<span aria-hidden="true" class="rp-pack rp-${style}"><i>${e(title.split(' ')[0])}</i></span>`;
const submit=label=>`<p class="form-error" role="alert" hidden></p><button class="primary" type="submit">${label}</button>`;
const tabs=[['plan','Plano'],['care','Cuidados'],['quiz','Quiz'],['journal','Evolução']];
function header(tab){
  return subhead('Projeto Rapunzel')+`<div class="rp-tabs">${tabs.map(([id,label])=>b(id,label,'',id===tab?'aria-current="page"':'')).join('')}</div>`;
}
export function shortcut(plan){
  const next=plan?.sessions.find(s=>!s.done);
  return route('Projeto Rapunzel',next?short(next.day)+' · '+productOf(next).name:plan?'Ciclo concluído · Ver evolução':'Cronograma de 30 dias e teste do cabelo','Flower2','pink','rap-plan');
}
const quizCard=()=>route('Teste seu cabelo','6 perguntas para personalizar o próximo ciclo','repeat-2','lav','rap-quiz');
function list(plan,filter,preview=false){
  const groups=new Map();
  for(const s of plan.sessions){
    const product=productOf(s);
    if(filter&&product.stage!==filter)continue;
    const week=[7,14,21,28].filter(n=>s.day>=addDays(plan.start,n)).length+1;
    if(!groups.has(week))groups.set(week,[]);
    const date=`<span class="rp-date"><b>${String(dateOf(s.day).getDate()).padStart(2,'0')}</b>${humanDate(s.day,{month:'short'}).replace('.','')}</span>`;
    const body=date+`<span class="row-body">${tag(product.stage)}<strong>${product.name}</strong><small>${capital(humanDate(s.day,{weekday:'short'}))} · ${product.time}${plan.time?' · '+plan.time:''}</small></span>`;
    const attrs=`data-date="${s.day}"`;
    groups.get(week).push(preview?`<div class="rp-row">${body}</div>`:
      `<div class="rp-row">${b('detail',body,'rp-open',attrs)}${b('toggle',s.done?icon('check'):'','rp-check',`${attrs} aria-label="Concluir ${product.name} em ${short(s.day)}" aria-pressed="${s.done}"`)}</div>`);
  }
  return Array.from(groups,([week,rows])=>`<h3 class="rp-week">${week===5?'Encerramento':week+'ª semana'}</h3>${rows.join('')}`).join('')||'<p class="quiet">Este ciclo não inclui essa etapa.</p>';
}
export function dashboard(plan,filter,day){
  if(!plan)return header('plan')+`<section class="rp-hero">
    <div class="kicker">30 dias de cuidado</div><h2>Seu primeiro ciclo</h2>
    <p>13 tratamentos com os produtos e o passo a passo de cada lavagem.</p>
    ${pack('hydrate','Lola')}${b('standard','Ver plano de 30 dias '+icon('ArrowRight'),'rp-cta')}</section>
    ${quizCard()}<p class="well-hint">Você escolhe quando começar. Os tratamentos aparecem em Hoje e na Agenda depois da confirmação.</p>`;
  const {sessions}=plan,{done,total,percent}=totals(sessions);
  const next=sessions.find(s=>!s.done),p=next&&productOf(next);
  const progress=`<div class="well-line rp-overview"><strong>${range(plan)}</strong><span>${done} de ${total} · ${percent}%</span></div>${meter(percent,'Progresso do ciclo')}`;
  return header('plan')+progress+(next?`<section class="rp-hero">
    <div class="kicker">Próximo tratamento</div>
    <p>${stages[p.stage]} · ${next.day===day?'Hoje':short(next.day)}${plan.time?' · '+plan.time:''}</p>
    <h2>${p.name}</h2><p>${p.shampoo} · ${p.time}</p>
    ${pack(p.stage,p.name)}
    ${b('detail','Passo a passo '+icon('ArrowRight'),'rp-cta',`data-date="${next.day}"`)}
    ${b('toggle','Marcar concluído','rp-done',`data-date="${next.day}"`)}</section>`:
    `<section class="rp-hero"><div class="kicker">100% concluído</div><h2>Ciclo completo!</h2>${b('journal','Ver evolução','rp-cta')}</section>`)+
    quizCard()+head('Seu cronograma',b('standard','Novo ciclo'))+
    `<div class="rp-filters">${[['','Todos'],...Object.entries(stages)].map(([key,label])=>b('filter',label,'',`data-kind="${key}" aria-pressed="${key===filter}"`)).join('')}</div>`+
    list(plan,filter);
}
export function quiz(index,answers){
  const q=questions[index],selected=answers[index],percentage=Math.round((index+1)*100/questions.length);
  return header('quiz')+head('Teste do cabelo')+`<section class="rp-paper">
    <div class="well-line"><small>Pergunta ${index+1} de ${questions.length}</small><strong>${percentage}%</strong></div>
    ${meter(percentage,'Progresso do teste')}<h2>${q.title}</h2>
    <p>${q.multi?'Escolha uma ou mais opções.':'Escolha uma opção.'}</p>
    ${q.options.map((opt,i)=>b('answer',`<i>${selected.includes(i)?icon('check'):''}</i>${opt}`,'rp-option',`data-index="${i}" aria-pressed="${selected.includes(i)}"`)).join('')}
    <div class="rp-actions">${index?b('previous','Voltar','secondary'):''}${b('continue',index===questions.length-1?'Ver plano':'Continuar','primary',selected.length?'':'disabled')}</div>
    </section><p class="quiet">As respostas servem para montar o plano e não ficam salvas.</p>`;
}
export function preview(plan,answers,active,day){
  const {summary,frequency}=suggestion(answers);
  return subhead('Novo ciclo')+`<form class="form rp-form" id="rap-start">
    <div class="rp-paper"><span class="kicker">Prévia · 30 dias</span><h2>${plan.sessions.length} tratamentos</h2>
    <p>${frequency} vezes por semana · <span data-range>${range(plan)}</span></p><p>${summary}</p></div>
    <div class="well-fields"><label class="field"><span>Primeira lavagem</span><input name="start" required type="date" min="${day}" max="9999-12-02" value="${plan.start}"></label>
    <label class="field"><span>Horário opcional</span><input name="time" type="time" value="${plan.time}"></label></div>
    <p class="quiet">${active?'O ciclo atual ficará no histórico. Só o novo plano aparecerá na agenda. ':''}Seus agendamentos manuais continuam como estão.</p>
    ${submit('Iniciar ciclo')}</form><div id="rap-preview">${list(plan,'',true)}</div>`;
}
export function refreshDates(form,plan){
  form.querySelector('[data-range]').textContent=range(plan);
  form.nextElementSibling.innerHTML=list(plan,'',true);
}
export function detail(s){
  if(!s)return subhead('Tratamento')+'<p>Este tratamento não está mais disponível.</p>';
  const p=productOf(s);
  return subhead('Passo a passo')+`<form class="form rp-form" id="rap-session">
    <div class="rp-paper">${tag(p.stage)}<h2>${p.name}</h2><p>${full(s.day)} · ${p.time}</p>
      ${s.product==='amend'?b('swap',s.swap?'Voltar à acidificação':'Trocar por hidratação'):''}</div>
    <h2>Ordem de uso</h2>
    ${stepsFor(p).map(([type,name,instruction,style],i)=>`<div class="rp-step">${pack(style,name)}<div><small>${i+1}. ${type}</small><strong>${name}</strong><p>${instruction}</p></div></div>`).join('')}
    ${note('note','Como ficaram os fios?',s.note)}
    ${submit(s.done?'Salvar anotação':'Salvar e concluir tratamento')}
    ${s.done?b('reopen','Desfazer conclusão'):b('save-note','Só salvar anotação','secondary')}
    </form>`;
}
export function care(){
  const tips=[
    ['Lavagem e máscara','Comece pela raiz com o shampoo. Distribua a máscara no comprimento e enxágue após o tempo indicado. Confira a sequência do produto antes de usar o condicionador.'],
    ['Acidificação opcional','Na etapa Amend, use shampoo, acidificante e condicionador, enxaguando entre os produtos. Se os fios estiverem alinhados, você pode trocar a sessão por hidratação.'],
    ['Finalização','Escolha um leave-in. Se for usar secador, confira a proteção térmica do produto. O óleo nas pontas é opcional.']
  ];
  return header('care')+head('Cuidados rápidos')+tips.map(([title,text],i)=>`<section class="rp-paper"><span class="kicker">0${i+1}</span><h2>${title}</h2><p>${text}</p></section>`).join('')+
    '<p class="well-hint">Confira o modo de uso no rótulo de cada produto. O teste organiza sua rotina e não faz diagnóstico.</p>';
}
function summary(plan){
  const {done,total,percent}=totals(plan.sessions);
  return `<div class="rp-paper"><span class="kicker">${range(plan)}</span><h2>${done} de ${total} concluídos</h2>${meter(percent,'Tratamentos concluídos')}
    ${Object.entries(stages).map(([key,title])=>{
      const value=totals(plan.sessions.filter(s=>productOf(s).stage===key));
      return `<div class="well-line rp-stat"><span>${title}</span><b>${value.done}/${value.total}</b></div>`;
    }).join('')}</div>`;
}
const notesOf=plan=>plan.sessions.filter(s=>s.note).map(s=>`<p class="rp-note"><strong>${short(s.day)} · ${productOf(s).name}</strong>${e(s.note)}</p>`).join('');
export function journal(plans){
  const plan=plans[0];
  if(!plan)return header('journal')+head('Minha evolução')+'<p class="quiet">Inicie um ciclo para acompanhar seus resultados.</p>'+b('standard','Ver plano','primary');
  return header('journal')+head('Minha evolução')+summary(plan)+`<form class="form rp-form" id="rap-journal">
    ${note('initial','Como estavam os fios no início?',plan.initial)}
    ${note('final','O que mudou no fim do ciclo?',plan.final)}
    ${submit('Salvar evolução')}</form>
    <section class="rp-paper"><h2>Compare suas fotos</h2><p>Fotografe em ${short(plan.start)} e ${short(addDays(plan.start,29))}, com a mesma luz e o mesmo ângulo. Compare as imagens na galeria do celular.</p></section>
    ${notesOf(plan)?head('Diário de lavagens')+notesOf(plan):''}
    ${plans.length>1?head('Ciclos anteriores')+plans.slice(1).map(p=>`<details><summary>${full(p.start)}</summary>${summary(p)}
      <p class="rp-note"><strong>Início</strong>${e(p.initial||'Sem anotação')}</p>
      <p class="rp-note"><strong>Fim</strong>${e(p.final||'Sem anotação')}</p>${notesOf(p)}</details>`).join(''):''}
    <p class="quiet">Os registros ficam neste navegador. Ao reiniciar, o ciclo atual passa para o histórico.</p>
    ${b('standard','Reiniciar acompanhamento','secondary')}`;
}
