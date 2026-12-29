import {addDays,validDate,validTime} from './domain.mjs';

export const stages={hydrate:'Hidratação',nourish:'Nutrição',repair:'Reparação',acid:'Acidificação'};
const repair='Elseve Reparação Total 5',nutrition='Braé Stages Nutrition';
export const products={
  banana:{stage:'hydrate',name:'Lola Ghee Banana',shampoo:'Elseve Glycolic Gloss',time:'3–5 min'},
  brae:{stage:'nourish',name:nutrition,shampoo:nutrition,time:'5–10 min',condition:'optional'},
  papaya:{stage:'repair',name:'Lola Ghee Mamão',shampoo:repair,time:'3–5 min'},
  amend:{stage:'acid',name:'Amend Acidificante',shampoo:'TRESemmé Brilho Lamelar',time:'3–5 min',condition:'after'},
  ox:{stage:'nourish',name:'OX Vita Glow',shampoo:nutrition,time:'5 min',condition:'after'},
  lola:{stage:'hydrate',name:'Lola Morte Súbita',shampoo:repair,time:'10 min',condition:'optional'},
  pineapple:{stage:'nourish',name:'Lola Ghee Abacaxi',shampoo:nutrition,time:'3–5 min'},
  collagen:{stage:'repair',name:'Elseve Collagen Lifter',shampoo:repair,time:'5 min',condition:'before'}
};
export const questions=[
  {title:'Como fica sua raiz entre as lavagens?',options:['Oleosa ou pesada','Equilibrada','Seca ou sensível']},
  {title:'O que percebe no comprimento e nas pontas?',multi:true,exclusive:4,options:['Toque seco ou áspero','Frizz','Pouco brilho','Pontas finas','Fios macios, sem esses sinais']},
  {title:'Com que frequência os fios se partem?',options:['Muita quebra e fios curtos','Às vezes, ao pentear','Raramente']},
  {title:'Você percebe fios caindo pela raiz?',options:['Não, percebo apenas quebra','Sim, com frequência','Não tenho certeza']},
  {title:'O que deseja priorizar?',multi:true,options:['Força e resistência','Brilho e maciez','Pontas mais encorpadas','Manutenção']},
  {title:'Quantos tratamentos por semana?',options:['3 vezes por semana','2 vezes por semana']}
];
export function choose(q,selected,i){
  if(!q.multi||i===q.exclusive)return [i];
  const rest=selected.filter(x=>x!==q.exclusive);
  return rest.includes(i)?rest.filter(x=>x!==i):[...rest,i];
}
const standard=['banana','brae','papaya','banana','amend','ox','lola','pineapple','collagen','banana','amend','brae','lola'];
const light=['banana','brae','papaya','banana','amend','ox','lola','pineapple','banana'];
export function suggestion(answers){
  if(!answers)return {sequence:[...standard],frequency:3,summary:'Plano original com 13 tratamentos em 30 dias.'};
  const [root,tips,breakage,shedding,goals,weekly]=answers;
  const frequency=weekly.includes(1)?2:3;
  const sequence=[...(frequency===2?light:standard)];
  const strength=goals.includes(0)||goals.includes(2)||tips.includes(3)||!breakage.includes(2);
  const softness=goals.includes(1)||tips.includes(0)||tips.includes(2);
  const acid=tips.includes(0)&&!root.includes(2);
  for(const [i,key] of sequence.entries()){
    if(key==='amend'&&!acid)sequence[i]=tips.includes(1)&&!softness?'pineapple':'banana';
    if(key==='collagen'&&!strength)sequence[i]='lola';
    if(key==='papaya'&&!strength)sequence[i]='banana';
    if(key==='ox'&&softness&&!tips.includes(1))sequence[i]='lola';
  }
  const summary=[strength?'Inclui etapas de reparação.':'Rotina de manutenção.',softness?'Com foco em maciez.':'',
    acid?'A acidificação é opcional.':'Sem acidificação.',
    root.includes(0)?'A frequência dos tratamentos é independente da lavagem da raiz.':'',
    breakage.includes(0)||shedding.includes(1)?'Em caso de queda frequente ou quebra intensa, procure avaliação dermatológica.':''].filter(Boolean).join(' ');
  return {sequence,frequency,summary};
}
export function createPlan(start,time,id,answers){
  if(!validDate(start)||!validDate(addDays(start,29))||(time!==''&&!validTime(time)))throw Error('Período ou horário inválido');
  const {sequence,frequency}=suggestion(answers);
  const offsets=frequency===2?[0,3]:[0,2,4];
  const sessions=sequence.map((product,i)=>({
    day:addDays(start,Math.floor(i/frequency)*7+offsets[i%frequency]),product,swap:false,done:false,note:''
  }));
  return {id,start,time,sessions,initial:'',final:''};
}
const clean=text=>typeof text==='string'?text.slice(0,2000):'';
export function normalizePlans(raw){
  if(!Array.isArray(raw))return [];
  const plans=[],ids=new Set();
  for(const plan of raw){
    if(!plan||typeof plan.id!=='string'||!/^[a-z0-9-]{1,80}$/i.test(plan.id)||ids.has(plan.id)||
       !validDate(plan.start)||!validDate(addDays(plan.start,29))||!Array.isArray(plan.sessions))continue;
    const sessions=[],days=new Set();
    for(const s of plan.sessions){
      if(!validDate(s?.day)||days.has(s.day)||s.day<plan.start||s.day>addDays(plan.start,29)||
        typeof s.product!=='string'||!Object.hasOwn(products,s.product))continue;
      days.add(s.day);
      sessions.push({day:s.day,product:s.product,swap:s.product==='amend'&&s.swap===true,done:s.done===true,note:clean(s.note)});
    }
    if(!sessions.length)continue;
    ids.add(plan.id);
    plans.push({id:plan.id,start:plan.start,time:typeof plan.time==='string'&&validTime(plan.time)?plan.time:'',
      sessions:sessions.sort((a,b)=>a.day.localeCompare(b.day)),initial:clean(plan.initial),final:clean(plan.final)});
  }
  return plans;
}
export const productOf=s=>products[s.swap?'banana':s.product];
export function totals(sessions){
  const done=sessions.filter(s=>s.done).length,total=sessions.length;
  return {done,total,percent:total?Math.round(done*100/total):0};
}
export function treatmentOn(plans,day){
  const plan=plans?.[0],s=plan?.sessions.find(x=>x.day===day);
  if(!s)return [];
  const product=productOf(s);
  return [{id:'rap-'+plan.id,rap:true,group:'cuidado',date:day,time:plan.time,endTime:'',
    title:stages[product.stage]+' · '+product.name,checked:s.done}];
}
export function stepsFor(product){
  const {condition,shampoo,time,name,stage}=product;
  const steps=[['Shampoo',shampoo,'Lave a raiz, enxágue e retire o excesso de água.','shampoo']];
  const conditioner=['Condicionador',shampoo,'Distribua no comprimento e enxágue.','conditioner'];
  if(condition==='before')steps.push(conditioner);
  const label=stage==='acid'?'Acidificante':condition==='before'?'Máscara de massa':'Máscara';
  steps.push([label,name,(condition==='before'?'Ative o efeito teia nas mãos. ':'')+
    'Aplique do comprimento às pontas. Aguarde '+time+' e enxágue.'+
    (!condition?' Não precisa de condicionador nesta etapa.':''),stage]);
  if(condition==='after')steps.push(conditioner);
  if(condition==='optional')steps.push(['Condicionador opcional',shampoo,'Use se precisar desembaraçar e enxágue.','conditioner']);
  steps.push(['Finalização','Dove Bond Repair + Peptídeo','Use uma pequena quantidade nos fios úmidos, sem enxaguar. Outra opção é o Wepink Leave-in.','finish'],
    ['Óleo opcional','ShineBlue Argan Oil','Se quiser, espalhe uma gota nas pontas.','oil']);
  return steps;
}
