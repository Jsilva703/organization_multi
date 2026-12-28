import * as ui from './meal-ui.mjs';
import {readMealPdf} from './meal-pdf.mjs';
import {addDays,validDate,validTime,weekDates} from './domain.mjs';
import {quantity,weekShopping} from './meals.mjs';

const blank=()=>({name:'',amount:null,unit:'',options:[],choice:-1,needsReview:false,source:''});
const empty=()=>({id:'',title:'',time:'',notes:[],ingredients:[]});
const str=(d,n)=>String(d.get(n)??'').trim();
const indexes=(d,n,limit)=>new Set(d.getAll(n).filter(x=>/^\d+$/.test(String(x))).map(Number).filter(i=>i<limit));
export function makeMeals({get,copy,open,close,render,save,notice,error,today,makeId,current}){
 let day='',week='',draft=null,editDraft=null,busy=false;
 function view(panel,s,d){
  if(panel==='meals')return ui.planner(s.food,week||weekDates(d)[0],day||d,d);
  if(panel==='meal-import')return ui.importView();
  if(panel==='meal-review')return draft?ui.importReview(draft):ui.importView();
  if(panel==='meal-edit')return ui.editMeal(editDraft??empty());
  if(panel==='meal-plan')return ui.schedule(s.food,week,day);
  if(panel==='meal-ingredients')return ui.reviewList(s.food,week);
  if(panel==='meal-market')return ui.market(s.food);
  return null;
 }
 function leave(panel){
  if(panel==='meal-review')draft=null;
  if(panel==='meal-edit')editDraft=null;
 }
 function captureEditor(form){
  const d=new FormData(form),base=editDraft??empty();
  const notes=base.notes.filter(n=>n.page!==null), personal=str(d,'note');
  if(personal)notes.push({page:null,text:personal});
  editDraft={...base,title:str(d,'title'),time:str(d,'time'),notes,ingredients:base.ingredients.map((prev,i)=>{
    const name=str(d,'ingredient-'+i),rawAmount=str(d,'amount-'+i),unit=str(d,'unit-'+i);
    const pick=Number(str(d,'selection-'+i)||'-1');
    return {...prev,name,rawAmount,amount:quantity(rawAmount),unit,options:name===prev.name?prev.options:[],choice:name===prev.name?pick:-1,
      needsReview:!quantity(rawAmount)||!unit||/\bou\b|\//iu.test(name)};
  })};
  return editDraft;
 }
 async function action(name,el){
  const {id,date}=el.dataset;
  switch(name){
   case 'meals':day=validDate(date)?date:today();week=weekDates(day)[0];open(name);return;
   case 'meal-add-extra':document.querySelector('#meal-extra-form input')?.focus();return;
   case 'meal-day':day=date;render();return;
   case 'meal-prev':week=addDays(week,-7);day=addDays(day,-7);render(true);return;
   case 'meal-next':week=addDays(week,7);day=addDays(day,7);render(true);return;
   case 'meal-import':case 'meal-plan':case 'meal-ingredients':case 'meal-market':open(name);return;
   case 'meal-new':case 'meal-edit':
    editDraft=structuredClone(name==='meal-new'?{...empty(),ingredients:[blank()]}:get().food.meals.find(x=>x.id===id)??empty());
    open('meal-edit');return;
   case 'meal-food-add':case 'meal-food-remove':{
    const form=el.closest('form');if(!form)return;
    const local=captureEditor(form);
    if(name==='meal-food-add'){
      if(local.ingredients.length>=80)return error(form,'Use até 80 ingredientes por refeição.');
      local.ingredients.push(blank());
    }else local.ingredients.splice(Number(id),1);
    render();
    if(name==='meal-food-add')document.querySelector('[name="ingredient-'+(local.ingredients.length-1)+'"]')?.focus();
    return;
   }
   case 'meal-unplan':{
    const s=copy();s.food.plan=s.food.plan.filter(x=>x.day!==date||x.meal!==id);
    if(await save(s)){render();notice('Refeição retirada deste dia');}
    return;
   }
   case 'meal-delete':{
    const editing=editDraft?.id;
    if(!editing||!confirm('Excluir esta refeição e retirar suas datas do cardápio? A lista já feita não muda.'))return;
    const s=copy();s.food.meals=s.food.meals.filter(x=>x.id!==editing);s.food.plan=s.food.plan.filter(x=>x.meal!==editing);
    if(await save(s)){close();notice('Refeição excluída');}
   }
  }
 }
 async function submit(f,d,s){
  if(f.id==='meal-import-form'){
   if(busy)return;
   const add=f.querySelector('button[type=submit]'), progress=f.querySelector('[data-pdf-progress]');
   busy=true;add.disabled=true;progress.textContent='Lendo PDF no seu aparelho…';
   try{
    const result=await readMealPdf(d.get('pdf'),{onProgress:(p,n)=>{progress.textContent='Lendo página '+p+' de '+n+'…';}});
    if(!f.isConnected||current()!=='meal-import')return;
    draft=result;open('meal-review');
   }catch(e){
    if(f.isConnected)error(f,e instanceof Error?e.message:'Não consegui ler este arquivo.');
   }finally{busy=false;add.disabled=false;progress.textContent='';}
   return;
  }
  if(f.id==='meal-review-form'){
   if(!draft)return;
   const keep=indexes(d,'keep',draft.meals.length);if(!keep.size)return error(f,'Selecione ao menos uma refeição.');
   if(s.food.meals.length+keep.size>120)return error(f,'O cardápio comporta até 120 refeições. Remova receitas antigas antes de importar.');
   const notes=[...new Map([...s.food.notes,...draft.notes].map(n=>[n.page+'|'+n.text,n])).values()];
   if(notes.length>100)return error(f,'O limite de páginas com observações do cardápio foi atingido.');
   const additions=draft.meals.flatMap((m,mi)=>keep.has(mi)?[{...m,id:makeId(),ingredients:m.ingredients.map((x,ii)=>{
    const choice=Number(str(d,'pick-'+mi+'-'+ii)||'-1');
    return {...x,choice:Number.isInteger(choice)&&choice>=0&&choice<x.options.length?choice:-1};
   })}]:[]);
   s.food.meals.push(...additions);s.food.notes=notes;
   if(await save(s,f)){close();close();notice('Refeições e observações salvas');}
   return;
  }
  if(f.id==='meal-edit-form'){
   const meal=captureEditor(f), ingredients=meal.ingredients.filter(i=>i.name||i.rawAmount||i.unit);
   if(!meal.title||meal.title.length>120||meal.time&&!validTime(meal.time))return error(f,'Informe um nome e um horário válido, se usar horário.');
   if(!meal.id&&s.food.meals.length>=120)return error(f,'O limite é de 120 refeições.');
   if(ingredients.some(i=>!i.name||i.name.length>220||i.unit.length>32||i.rawAmount&&!i.amount))return error(f,'Informe o nome de cada ingrediente. Use número positivo na quantidade, ou deixe em branco.');
   if(meal.notes.length>30)return error(f,'Esta refeição já atingiu o limite de observações.');
   const saved={...meal,id:meal.id||makeId(),ingredients};
   s.food.meals=meal.id?s.food.meals.map(m=>m.id===meal.id?saved:m):[...s.food.meals,saved];
   if(await save(s,f)){close();notice('Refeição salva');}return;
  }
  if(f.id==='meal-plan-form'){
   const selected=str(d,'day'), ids=new Set(d.getAll('meal'));
   if(!validDate(selected)||selected<week||selected>addDays(week,6)||!ids.size)return error(f,'Escolha um dia desta semana e pelo menos uma refeição.');
   const add=s.food.meals.filter(m=>ids.has(m.id)&&!s.food.plan.some(x=>x.day===selected&&x.meal===m.id)).map(m=>({day:selected,meal:m.id}));
   if(s.food.plan.length+add.length>700)return error(f,'O cardápio atingiu o limite de refeições planejadas.');
   if(!add.length)return error(f,'As refeições selecionadas já estão nesse dia.');
   s.food.plan.push(...add);
   if(await save(s,f)){day=selected;close();notice('Refeições adicionadas ao dia');}return;
  }
  if(f.id==='meal-shopping-form'){
   const {items,unresolved}=weekShopping(s.food,week);
   if(unresolved.length&&!d.has('acceptPartial'))return error(f,'Confira os ingredientes ou confirme que quer uma lista parcial.');
   const have=indexes(d,'have',items.length),old=s.food.list;
   const selected=items.flatMap((x,i)=>have.has(i)?[]:[{...x,checked:old?.week===week&&old.items.some(o=>o.key===x.key&&o.amount===x.amount&&o.checked)}]);
   if(old?.week===week)selected.push(...old.items.filter(x=>x.key.startsWith('extra:')));
   if(selected.length>220)return error(f,'A lista aceita até 220 itens.');
   if(old?.week!==week&&old?.items.length&&!confirm('Criar lista para esta semana vai substituir a lista anterior do mercado. Continuar?'))return;
   s.food.list={week,items:selected};
   if(await save(s,f)){close();open('meal-market');notice('Lista do mercado pronta');}return;
  }
  if(f.id==='meal-extra-form'){
   const name=str(d,'extra');
   if(!s.food.list||!name||name.length>120)return error(f,'Informe o nome do item.');
   if(s.food.list.items.length>=220)return error(f,'A lista aceita até 220 itens.');
   s.food.list.items.push({key:'extra:'+makeId(),name,amount:null,unit:'',checked:false});
   if(await save(s,f)){render();notice('Item adicionado');}
  }
 }
 async function toggle(input){
  const s=copy(),i=Number(input.dataset.mealCheck);
  if(!s.food.list?.items[i])return;
  s.food.list.items[i].checked=input.checked;
  if(await save(s)){render();document.querySelector('input[data-meal-check="'+i+'"]')?.focus({preventScroll:true});}else input.checked=!input.checked;
 }
 async function complete(input){
  const s=copy();
  const entry=s.food.plan.find(x=>x.day===input.dataset.date&&x.meal===input.dataset.id);
  if(!entry)return;
  entry.done=input.checked;
  if(await save(s))render();else input.checked=!input.checked;
 }
 return {view,action,submit,toggle,leave,complete};
}
