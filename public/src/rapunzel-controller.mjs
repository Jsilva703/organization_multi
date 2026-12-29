import {validDate,validTime,addDays} from './domain.mjs';
import {questions,choose,createPlan} from './rapunzel.mjs';
import * as ui from './rapunzel-ui.mjs';

export const rapEditors=['rap-start','rap-detail','rap-journal','rap-quiz'];
export function makeRapunzel({copy,current,open,replace,render,close,notice,error,save,today,makeId}){
  let filter='',index=0,answers,preview,sessionDay,planId,dirty=false;
  function view(panel,state,day){
    const plans=state.rapunzel;
    switch(panel){
      case 'rap-plan':return ui.dashboard(plans[0],filter,day);
      case 'rap-quiz':return ui.quiz(index,answers);
      case 'rap-care':return ui.care();
      case 'rap-journal':return ui.journal(plans);
      case 'rap-detail':return ui.detail(plans[0]?.sessions.find(s=>s.day===sessionDay));
      case 'rap-start':return ui.preview(preview.plan,preview.answers,plans[0],day);
      default:return null;
    }
  }
  function canLeave(){
    if(!dirty)return true;
    if(!confirm('Sair sem salvar as anotações?'))return false;
    dirty=false;
    return true;
  }
  function edit(el){
    if(['rap-journal','rap-session'].includes(el.form?.id))dirty=true;
  }
  function configure(form){
    const {start,time}=form.elements;
    if(!validDate(start.value)||!validDate(addDays(start.value,29))||!start.validity.valid||!time.validity.valid)return;
    preview.plan=createPlan(start.value,time.value,preview.plan.id,preview.answers);
    ui.refreshDates(form,preview.plan);
  }
  function begin(withQuiz){
    const selected=withQuiz?answers:null;
    preview={answers:selected,plan:createPlan(today(),'',makeId(),selected)};
    open('rap-start');
  }
  async function action(action,el){
    const {date,kind}=el.dataset;
    if(['rap-plan','rap-care','rap-quiz','rap-journal'].includes(action)){
      if(current()===action||!canLeave())return;
      if(action==='rap-quiz'){index=0;answers=questions.map(()=>[]);}
      if(action==='rap-plan')filter='';
      if(current()?.startsWith('rap-'))replace(action);
      else open(action);
      return;
    }
    switch(action){
      case 'rap-standard':if(canLeave())begin(false);return;
      case 'rap-filter':filter=kind;render();return;
      case 'rap-answer':
        answers[index]=choose(questions[index],answers[index],Number(el.dataset.index));render();return;
      case 'rap-previous':if(index>0){index--;render(true);}return;
      case 'rap-continue':
        if(!answers[index].length)return;
        if(index===questions.length-1)begin(true);
        else{index++;render(true);}
        return;
    }
    const next=copy(),plan=next.rapunzel[0];
    if(!plan)return;
    const s=plan.sessions.find(x=>x.day===(date||sessionDay));
    if(!s)return;
    if(action==='rap-detail'){
      sessionDay=date;planId=plan.id;open(action);return;
    }
    if(action==='rap-toggle'){
      s.done=!s.done;
      if(await save(next)){render();notice(s.done?'Tratamento concluído':'Tratamento reaberto');}
      return;
    }
    if(planId!==plan.id||!el.form)return;
    s.note=el.form.elements.note.value;
    if(action==='rap-swap'&&s.product==='amend')s.swap=!s.swap;
    else if(action==='rap-reopen')s.done=false;
    else if(action!=='rap-save-note')return;
    if(await save(next,el.form)){
      dirty=false;
      render();
      notice(action==='rap-swap'?'Etapa atualizada':action==='rap-reopen'?'Tratamento reaberto':'Anotação salva');
    }
  }
  async function submit(form,fd,next){
    const plan=next.rapunzel[0];
    if(form.id==='rap-start'){
      const start=fd.get('start'),time=fd.get('time');
      if(!validDate(start)||start<today()||!validDate(addDays(start,29))||(time&&!validTime(time)))return error(form,'Confira a data e o horário.');
      if(plan&&!confirm('Arquivar o ciclo atual e mostrar o novo plano na agenda? Suas anotações anteriores ficarão em Evolução.'))return;
      next.rapunzel.unshift(createPlan(start,time,preview.plan.id,preview.answers));
      if(await save(next,form)){
        filter='';answers=null;preview=null;
        close('rap-plan');notice('Ciclo adicionado à agenda');
      }
      return;
    }
    if(!plan)return;
    if(form.id==='rap-journal'){
      plan.initial=fd.get('initial');plan.final=fd.get('final');
      if(await save(next,form)){dirty=false;notice('Evolução salva');}
    }else if(form.id==='rap-session'){
      const s=plan.sessions.find(x=>x.day===sessionDay);
      if(!s||planId!==plan.id)return error(form,'Reabra o tratamento para conferir a sessão.');
      s.done=true;s.note=fd.get('note');
      if(await save(next,form)){dirty=false;close();notice('Tratamento salvo');}
    }
  }
  return {view,action,submit,edit,canLeave,configure};
}
