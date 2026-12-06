import {readWorkoutPdf} from './workout-pdf.mjs';
import {safeExerciseUrl,WORKOUT_LIMIT} from './workouts.mjs';
import * as ui from './workout-ui.mjs';

export function makeWorkouts({get,copy,open,close,render,save,notice,error,today,makeId,current}){
 let target='',exerciseId='',draft=null,busy=false;
 function find(s){return s.workouts.routine.find(w=>w.id===target);}
 function view(panel,s,d){
  switch(panel){
   case 'workouts':return ui.home(s.workouts,d);
   case 'work-import':return ui.importer();
   case 'work-review':return draft?ui.review(draft):ui.importer();
   case 'work-detail':return ui.detail(find(s),d,s.workouts.sessions.find(x=>x.routine===target&&x.day===d));
   case 'work-links':{
    const ex=find(s)?.exercises.find(x=>x.id===exerciseId);return ex?ui.editLinks(ex):ui.home(s.workouts,d);
   }
   default:return null;
  }
 }
 function leave(panel){if(panel==='work-review')draft=null;}
 async function action(name,el){
  switch(name){
   case 'workouts':case 'work-import':open(name);return;
   case 'work-open':target=el.dataset.id;open('work-detail');return;
   case 'work-edit-links':exerciseId=el.dataset.id;open('work-links');return;
   case 'work-delete':{
    const s=copy();if(!find(s)||!confirm('Excluir este treino e os registros dele neste aparelho?'))return;
    s.workouts.routine=s.workouts.routine.filter(w=>w.id!==target);
    s.workouts.sessions=s.workouts.sessions.filter(w=>w.routine!==target);
    if(await save(s)){close();notice('Treino excluído');}
   }
  }
 }
 async function submit(form,fd,s){
  if(form.id==='work-import-form'){
   if(busy)return;
   const button=form.querySelector('button[type=submit]'),progress=form.querySelector('[data-work-progress]');
   busy=true;button.disabled=true;progress.textContent='Lendo ficha neste aparelho…';
   try{
    const result=await readWorkoutPdf(fd.get('pdf'),makeId,{onProgress:(p,n)=>{progress.textContent='Lendo página '+p+' de '+n+'…';}});
    if(!form.isConnected||current()!=='work-import')return;
    draft=result;open('work-review');
   }catch(e){
    if(form.isConnected)error(form,e instanceof Error?e.message:'Não foi possível ler a ficha.');
   }finally{busy=false;button.disabled=false;progress.textContent='';}
   return;
  }
  if(form.id==='work-review-form'){
   if(!draft)return;
   const keep=new Set(fd.getAll('keep').filter(x=>/^\d+$/.test(String(x))).map(Number));
   const add=draft.routine.filter((_,i)=>keep.has(i));
   if(!add.length)return error(form,'Selecione ao menos um treino.');
   if(s.workouts.routine.length+add.length>WORKOUT_LIMIT)return error(form,'O limite é de 60 treinos. Exclua uma ficha antiga para abrir espaço.');
   s.workouts.routine.push(...add);
   if(await save(s,form)){close();close();notice('Treinos e links salvos');}
   return;
  }
  if(form.id==='work-links-form'){
   const ex=find(s)?.exercises.find(x=>x.id===exerciseId);if(!ex)return error(form,'Exercício não encontrado.');
   const seen=new Set(),links=[];
   for(let i=0;i<=ex.links.length;i++){
    const raw=String(fd.get('url-'+i)??'').trim();if(!raw)continue;
    const url=safeExerciseUrl(raw);if(!url)return error(form,'Use um endereço HTTPS válido, sem senha.');
    if(seen.has(url))continue;
    seen.add(url);links.push({url,label:String(fd.get('label-'+i)??'').trim().slice(0,180)||'Abrir link do exercício'});
   }
   if(links.length>24)return error(form,'Use até 24 links por exercício.');
   ex.links=links;
   if(await save(s,form)){close();notice('Links atualizados');}
  }
 }
 async function toggle(input){
  const s=copy(),w=find(s),id=input.dataset.workCheck,d=today();if(!w?.exercises.some(x=>x.id===id))return;
  let session=s.workouts.sessions.find(x=>x.routine===target&&x.day===d);
  if(!session){session={routine:target,day:d,completed:[]};s.workouts.sessions.push(session);}
  const checked=new Set(session.completed);
  if(input.checked)checked.add(id);else checked.delete(id);
  session.completed=[...checked];
  s.workouts.sessions=s.workouts.sessions.filter(x=>x.completed.length);
  if(s.workouts.sessions.length>600)s.workouts.sessions.splice(0,s.workouts.sessions.length-600);
  if(await save(s)){render();for(const el of document.querySelectorAll('[data-work-check]'))if(el.dataset.workCheck===id)el.focus({preventScroll:true});}
  else input.checked=!input.checked;
 }
 return {view,action,submit,toggle,leave};
}
