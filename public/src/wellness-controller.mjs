import {validDate,keyOf} from './domain.mjs';
import {adjustGoal,defaultHome,positive,recordDrink,toggleHabit} from './wellness.mjs';
import * as ui from './wellness-ui.mjs';

export const editors=['well-home','well-habit-form','well-goal-form','well-target','well-amount'];

export function makeWellness({copy,open,close,render,save,error,notice,makeId,today,current}){
  let layout,habitId,goalId,expanded=false;
  function view(panel,s,day){
    const w=s.wellness;
    switch(panel){
      case 'well-home':return ui.customize(layout);
      case 'well-habits':return ui.habits(w.habits,day);
      case 'well-goals':return ui.goals(w.goals,day);
      case 'well-detail':return ui.goalDetail(w.goals.find(g=>g.id===goalId));
      case 'well-water':return ui.hydration(w.water,day,expanded);
      case 'well-habit-form':return ui.habitForm(w.habits.find(h=>h.id===habitId));
      case 'well-goal-form':return ui.goalForm(w.goals.find(g=>g.id===goalId),day);
      case 'well-target':case 'well-amount':return ui.waterForm(panel==='well-target',w.water.target);
      default:return null;
    }
  }
  async function action(action,el){
    const {id,key,date}=el.dataset;
    const next=copy(),w=next.wellness,day=today();
    if(date&&date!==day){render();notice('O dia mudou. Confira os dados de hoje.');return;}
    switch(action){
      case 'well-home':layout=structuredClone(w.home);open(action);return;
      case 'well-reset':layout=defaultHome();render();return;
      case 'well-show':case 'well-up':case 'well-down':{
        const i=layout.findIndex(b=>b.key===key);
        if(i<0)return;
        if(action==='well-show')layout[i].show=!layout[i].show;
        else{
          const j=i+(action==='well-up'?-1:1);
          if(!layout[j])return;
          [layout[i],layout[j]]=[layout[j],layout[i]];
        }
        render();
        const btn=document.querySelector(`[data-action="${action}"][data-key="${key}"]`);
        (btn?.disabled?document.querySelector(`[data-action="well-show"][data-key="${key}"]`):btn)?.focus({preventScroll:true});
        return;
      }
      case 'well-save':
        w.home=layout;
        if(await save(next)){close();notice('Tela Hoje atualizada');}
        return;
      case 'well-water':expanded=false;open(action);return;
      case 'well-expand':expanded=!expanded;render();return;
      case 'well-habits':case 'well-goals':case 'well-target':case 'well-amount':open(action);return;
      case 'well-habit-form':habitId=id;open(action);return;
      case 'well-goal-form':case 'well-detail':goalId=id;open(action);return;
      case 'well-check':{
        const habit=w.habits.find(h=>h.id===id);
        if(!habit)return;
        toggleHabit(habit,day);
        break;
      }
      case 'well-add':case 'well-subtract':{
        const goal=w.goals.find(g=>g.id===id);
        if(!goal)return;
        adjustGoal(goal,action==='well-add'?1:-1);
        break;
      }
      case 'well-drink':
        if(!drink(w,Number(el.dataset.ml)))return;
        break;
      case 'well-undo':
        if(!w.water.days[day]?.length)return;
        w.water.days[day].pop();
        break;
      case 'well-delete':{
        const habit=current()==='well-habit-form';
        const list=habit?'habits':'goals';
        const entry=w[list].find(x=>x.id===id);
        if(!entry||!confirm(`Excluir “${entry.name}” e todo o seu progresso?`))return;
        w[list]=w[list].filter(x=>x.id!==id);
        if(await save(next)){
          close();
          if(current()==='well-detail')close();
          notice(habit?'Hábito excluído':'Meta excluída');
        }
        return;
      }
      default:return;
    }
    if(await save(next))render();
  }
  function drink(w,ml){
    const now=new Date();
    return recordDrink(w.water,keyOf(now),now.toTimeString().slice(0,5),ml);
  }
  async function submit(form,fd,next){
    const w=next.wellness,read=k=>String(fd.get(k)??'').trim(),name=read('name');
    const fail=message=>error(form,message);
    let message;
    if(form.id==='well-habit-form'||form.id==='well-goal-form'){
      if(!name||name.length>60)return fail('Informe um nome com até 60 caracteres.');
      const habit=form.id==='well-habit-form',id=habit?habitId:goalId;
      const list=habit?w.habits:w.goals,entry=list.find(x=>x.id===id);
      if(id&&!entry)return fail('Este registro não está mais disponível.');
      const record=entry??{id:makeId()};
      if(habit){
        const frequency=Number(read('frequency'));
        if(!positive(frequency,7))return fail('Escolha entre 1 e 7 dias por semana.');
        Object.assign(record,{name,frequency,days:entry?.days??[]});
        message='Hábito salvo';
      }else{
        const target=Number(read('target')),unit=read('unit'),deadline=read('deadline'),current=Number(read('current'));
        if(!positive(target)||!unit||unit.length>16)return fail('Informe um objetivo de 1 a 9.999 e uma unidade.');
        if(!Number.isInteger(current)||current<0||current>target)return fail('O progresso deve ficar entre zero e o objetivo.');
        if(!validDate(deadline)||(deadline<today()&&deadline!==entry?.deadline))return fail('Escolha um prazo a partir de hoje.');
        Object.assign(record,{name,target,unit,deadline,current});
        message='Meta salva';
      }
      if(!entry)list.push(record);
    }else{
      const ml=Number(read('ml'));
      if(!positive(ml))return fail('Informe de 1 a 9.999 ml.');
      if(form.id==='well-target'){w.water.target=ml;message='Meta de água atualizada';}
      else if(form.id==='well-amount'){drink(w,ml);message='Água registrada';}
      else return;
    }
    if(await save(next,form)){close();notice(message);}
  }
  return {view,action,submit};
}
