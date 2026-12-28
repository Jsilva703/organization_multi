import {addDays,validDate} from './domain.mjs';

const clean=(x,n)=>typeof x==='string'?x.trim().slice(0,n):'';
const arr=(x,n)=>Array.isArray(x)?x.slice(0,n):[];
const norm=(x)=>x.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
const id=(x)=>typeof x==='string'&&/^[a-z0-9-]{1,80}$/i.test(x)&&!['constructor','prototype','__proto__'].includes(x);
const page=(x)=>Number.isInteger(x)&&x>0&&x<=100?x:null;
export const emptyFood=()=>({meals:[],notes:[],plan:[],list:null});

export function quantity(x){
 const s=clean(String(x??''),24).replace(',','.');
 return /^\d{1,6}(?:\.\d{1,3})?$/.test(s)&&Number(s)>0?Number(s):null;
}
const foodName=(x)=>clean(x,220);
const item=(x)=>({name:foodName(x?.name),amount:quantity(x?.amount),unit:clean(x?.unit,32)});
const note=(x)=>({text:clean(x?.text,16000),page:page(x?.page)});
export function normalizeFood(v){
 const seen=new Set();
 const meals=arr(v?.meals,120).flatMap(m=>{
  const title=clean(m?.title,120);
  if(!title||!id(m.id)||seen.has(m.id))return [];
  seen.add(m.id);
  const ingredients=arr(m.ingredients,80).flatMap(i=>{
   const main=item(i);
   if(!main.name)return [];
   const options=arr(i.options,24).map(item).filter(o=>o.name);
   return [{...main, options, choice:Number.isInteger(i.choice)&&i.choice>=-1&&i.choice<options.length?i.choice:-1,
    needsReview:i.needsReview===true, source:clean(i.source,1500)}];
  });
  return [{id:m.id,title,time:/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(m.time??'')?m.time:'',page:page(m.page),ingredients,
   notes:arr(m.notes,30).map(note).filter(x=>x.text)}];
 });
 const used=new Set();
 const plan=arr(v?.plan,700).flatMap(x=>{
  const key=x?.day+'@'+x?.meal;
  if(!validDate(x?.day)||!seen.has(x?.meal)||used.has(key))return [];
  used.add(key);return [{day:x.day,meal:x.meal,...(x.done===true?{done:true}:{})}];
 });
 const listItems=new Set();
 const list=validDate(v?.list?.week)?{week:v.list.week,items:arr(v.list.items,220).flatMap(x=>{
  const name=foodName(x?.name),key=clean(x?.key,320);
  if(!key||!name||listItems.has(key))return [];
  listItems.add(key);return [{key,name,amount:quantity(x.amount),unit:clean(x.unit,32),checked:x.checked===true}];
 })}:null;
 return {meals,notes:arr(v?.notes,100).map(note).filter(x=>x.text),plan,list};
}

const HEADING=/^((?:[01]?\d|2[0-3]):[0-5]\d)\s*[-–—]\s*(.+)$/u;
const MEAL=/^(?:cafe da manha|desjejum|colacao|almoco|jantar|ceia|lanche(?: da manha| da tarde| da noite)?|pre[- ]treino|pos[- ]treino)$/u;
const SECTION=/^(?:orientac(?:oes|ao)|recomendacoes|observac(?:oes|ao) gerais|lista (?:de )?compras|lista de alimentos|receitas?(?:\s|$)|instrucoes|sugestoes|guia (?:alimentar|de ))/u;
const OBS=/^(?:observac(?:oes|ao)|nota(?:s)?|dica(?:s)?)(?:\s*[:.!-]\s*.*|\s*)$/u;
const SUBSTITUTE=/^(?:opcoes? (?:de )?)?substituicao\b\s*(?:para|de)?\s*(.*?)\s*:?$/u;
const UNIT='kg|mg|g|ml|l|unidades?|un|fatias?|colheres?|xícaras?|copos?|porç(?:ão|ões)';
const MEASURE=new RegExp('^(\\d+(?:[.,]\\d+)?)\\s*('+UNIT+')\\b','iu');
const TAIL=new RegExp('\\(\\s*(\\d+(?:[.,]\\d+)?)\\s*('+UNIT+')\\s*\\)\\s*$','iu');
const SIMPLE=new RegExp('^(.*?)\\s+(\\d+(?:[.,]\\d+)?)\\s*('+UNIT+')\\s*$','iu');
const canonicalUnit=(u)=>/^un(?:idade)?s?$/.test(norm(u))?'un':u.toLowerCase();
const ambiguous=(s)=>/(?:\bou\b|\/)/iu.test(s);
function foodLine(line,allowInline=false){
 const columns=line.split(/\s{2,}|\t+/u).map(t=>t.trim()).filter(Boolean);
 let name='',measure='';
 if(columns.length>=2&&/^[\d½¼¾]/u.test(columns.at(-1))){
  name=columns.slice(0,-1).join(' ');measure=columns.at(-1);
 }else if(allowInline){
  const parts=line.split(/\s+[-–—]\s+/u);
  if(parts.length>=2&&/^\d/u.test(parts.at(-1))){name=parts.slice(0,-1).join(' - ');measure=parts.at(-1);}
  else {
   const m=line.match(SIMPLE);
   if(m){name=m[1];measure=m[2]+' '+m[3];}
  }
 }
 if(!name||name.length>220)return null;
 const q=measure.match(TAIL)??measure.match(MEASURE);
 const amount=q?quantity(q[1]):null,unit=q?canonicalUnit(q[2]):'';
 return {name,amount,unit,source:line,options:[],choice:-1,needsReview:!amount||ambiguous(name)};
}

export function parseDiet(pages){
 const meals=[],notes=[];
 let meal=null, mode='intro',sub=null,activeNote=null;
 const addNote=(target,p,line)=>{
  if(!activeNote||activeNote.target!==target||activeNote.page!==p){
   const n={page:p,text:''};target.push(n);activeNote={...n,target,n};
  }
  activeNote.n.text+=(activeNote.n.text?'\n':'')+line;
 };
 const finishSub=()=>{
  if(!sub)return;
  const source=sub.lines.join(' ');
  const options=source.split(/\s+[-–—]\s+ou\s+[-–—]\s+/iu).map(s=>foodLine(s.trim(),true));
  if(sub.target&&options.length){
   const recognized=options.filter(x=>x?.amount&&!x.needsReview);
   for(const o of recognized)if(!sub.target.options.some(x=>x.name===o.name&&x.unit===o.unit&&x.amount===o.amount))sub.target.options.push(item(o));
   if(sub.target.options.length>24)sub.target.options.length=24;
   sub.target.choice=-1;
  }
  if(source)addNote(sub.meal.notes,sub.page,sub.label+'\n'+source);
  sub=null;activeNote=null;
 };
 for(const [i,lines] of pages.entries()){
  const p=i+1;
  // A trailing prose-only page is kept for review, never scanned as groceries.
  if(meals.length&&!lines.some(line=>HEADING.test(line.trim()))&&
    !lines.some(line=>foodLine(line.trim())||SUBSTITUTE.test(norm(line.trim().replace(/^[•▪]\s*/u,''))))){
    finishSub();activeNote=null;meal=null;mode='general';
  }
  for(const original of lines){
   const line=original.trim().replace(/^[•▪]\s*/u,''); if(!line)continue;
   const low=norm(line);
   if(/^(?:pagina\s+)?\d+\s*(?:de|\/)\s*\d+$/u.test(low))continue;
   const h=line.match(HEADING);
   if(h||MEAL.test(low)&&mode!=='general'){
    finishSub();activeNote=null;
    meal={title:h?h[2].trim():line,time:h?h[1].padStart(5,'0'):'',page:p,ingredients:[],notes:[]};meals.push(meal);mode='food';continue;
   }
   if(SECTION.test(low)&&line.length<140&&!foodLine(line)){
    finishSub();activeNote=null;meal=null;mode='general';addNote(notes,p,line);continue;
   }
   if(OBS.test(low)){
    finishSub();activeNote=null;mode=meal?'meal-note':'general';
    addNote(meal?.notes??notes,p,line);continue;
   }
   const a=low.match(SUBSTITUTE);
   if(meal&&a){
    finishSub();activeNote=null;
    const target=meal.ingredients.find(x=>norm(x.name)===a[1].trim().replace(/:$/u,''));
    sub={target,label:line,lines:[],meal,page:p};mode='sub';continue;
   }
   if(mode==='sub'&&sub){sub.lines.push(line);continue;}
   if(mode==='food'&&meal){
    const x=foodLine(line,true);
    if(x)meal.ingredients.push(x);
    else addNote(meal.notes,p,line);
   }else if(mode==='meal-note'&&meal)addNote(meal.notes,p,line);
   else if(mode==='general')addNote(notes,p,line);
  }
 }
 finishSub();
 return {meals,notes};
}

export function weekShopping(food,week){
 const map=new Map(),unresolved=[];
 const last=addDays(week,6);
 for(const x of food.plan){
  if(x.day<week||x.day>last)continue;
  const meal=food.meals.find(m=>m.id===x.meal);if(!meal)continue;
  for(const [index,main] of meal.ingredients.entries()){
   const chosen=main.choice>=0?main.options[main.choice]:main;
   if(!chosen?.name||!chosen.amount||!chosen.unit||(main.choice<0&&main.needsReview)){
    unresolved.push({meal:meal.title,index,name:main.name,day:x.day});continue;
   }
   const key=norm(chosen.name).replace(/\s+/gu,' ').trim()+'|'+norm(chosen.unit);
   const existing=map.get(key);
   if(existing)existing.amount=Math.round((existing.amount+chosen.amount)*1000)/1000;
   else map.set(key,{key,name:chosen.name,amount:chosen.amount,unit:chosen.unit,checked:false});
  }
 }
 return {items:[...map.values()].sort((a,b)=>a.name.localeCompare(b.name,'pt-BR')),unresolved};
}
