import test from 'node:test';
import assert from 'node:assert/strict';
import {openStore,KEY,VERSION} from '../public/src/storage.mjs';
import {adjustGoal,defaultHome,habitWeek,normalizeWellness,percent,recordDrink,toggleHabit,waterToday} from '../public/src/wellness.mjs';
import {today,routines} from '../public/src/ui.mjs';
import {goalDetail,habits,tiles} from '../public/src/wellness-ui.mjs';

const day='2026-12-28',now=new Date(2026,11,28,9,0);
const habit=()=>({id:'h',name:'Ler',frequency:3,days:[]});
const goal=()=>({id:'g',name:'Leitura',current:8,target:12,unit:'livros',deadline:'2026-12-31'});
function db(value){
  return {
    raw:value?JSON.stringify(value):null,
    getItem(key){assert.equal(key,KEY);return this.raw;},
    setItem(key,raw){assert.equal(key,KEY);this.raw=raw;}
  };
}
test('v5 permanece intacta até a primeira edição e uma aba desatualizada não substitui os novos dados',async()=>{
  const original={
    version:5,prefs:{name:'Ana',showQuote:false},cycle:{dates:['2026-10-01'],ends:{'2026-10-01':'2026-10-03'}},
    notes:[{id:'n',title:'Nota',pinned:true}],inbox:[{id:'c',text:'Lembrete'}],
    items:[{id:'t',title:'Treinar',date:day,time:'10:00',type:'task',repeat:'once',workout:'w'}],
    workouts:{routine:[{id:'w',title:'Treino A',exercises:[{id:'x',name:'Agachamento'}]}]},
    food:{meals:[{id:'m',title:'Almoço'}],plan:[{meal:'m',day,done:true}]},
    completed:{t:[day]},priorities:{[day]:['t']}
  };
  const storage=db(original),store=openStore(storage),other=openStore(storage);
  assert.ok(await store.migrateLegacy());
  assert.equal(storage.raw,JSON.stringify(original));
  const copy=structuredClone(store.data);
  copy.wellness.habits.push(habit());
  copy.wellness.goals.push(goal());
  copy.wellness.home.reverse();
  copy.wellness.home[0].show=false;
  recordDrink(copy.wellness.water,day,'09:40',300);
  assert.ok(await store.saveLocked(copy));
  assert.equal(await other.saveLocked(other.data),false);
  assert.equal(other.lastError,'stale');
  const reopened=openStore(storage);
  assert.equal(reopened.data.version,VERSION);
  assert.deepEqual(reopened.data,copy);
  assert.equal(reopened.data.workouts.routine[0].title,'Treino A');
  assert.equal(reopened.data.food.plan[0].done,true);
  assert.equal(reopened.data.notes[0].pinned,true);
  assert.deepEqual(reopened.data.completed.t,[day]);
  assert.ok(reopened.save({...copy,prefs:{name:'Lia'}}));
  assert.deepEqual(openStore(storage).data.wellness,copy.wellness);
});
test('falha de gravação não altera a base v5 nem o progresso em memória',async()=>{
  const storage=db({version:5,notes:[{id:'a',title:'Nota antiga'}]});
  const store=openStore(storage),raw=storage.raw,copy=structuredClone(store.data);
  storage.setItem=()=>{throw Error('quota');};
  copy.wellness.goals.push(goal());
  assert.equal(await store.saveLocked(copy),false);
  assert.equal(storage.raw,raw);
  assert.equal(store.data.wellness.goals.length,0);
  assert.equal(store.data.notes[0].title,'Nota antiga');
});
test('hábitos contam uma vez por dia e respeitam a semana local inclusive na virada do ano',()=>{
  const h=habit();
  for(const d of ['2026-12-27',day,'2027-01-01'])toggleHabit(h,d);
  assert.deepEqual(habitWeek([h],'2027-01-01').map(d=>d.count),[1,0,0,0,1,null,null]);
  toggleHabit(h,day);
  assert.deepEqual(h.days,['2026-12-27','2027-01-01']);
  assert.deepEqual(habitWeek([h],'2027-01-04').map(d=>d.count),[0,null,null,null,null,null,null]);
});
test('hidratação separa dias, aceita repetir quantidades e desfaz somente o último registro',()=>{
  const {water}=normalizeWellness();
  for(const ml of [0,-1,1.2,10000])assert.equal(recordDrink(water,day,'20:20',ml),false);
  for(const ml of [500,500,250])assert.equal(recordDrink(water,day,'20:20',ml),true);
  assert.equal(waterToday(water,day).percent,63);
  assert.equal(waterToday(water,'2026-12-29').total,0);
  water.days[day].pop();
  assert.equal(waterToday(water,day).total,1000);
  water.target=1000;
  assert.equal(waterToday(water,day).percent,100);
});
test('progresso fica entre zero e o alvo sem concluir por arredondamento',()=>{
  const g=goal();
  adjustGoal(g,20);assert.equal(g.current,12);assert.equal(percent(g),100);
  adjustGoal(g,-1);assert.equal(g.current,11);
  adjustGoal(g,-20);assert.equal(g.current,0);
  assert.equal(percent({...g,current:999,target:1000}),99);
});
test('blocos ocultos continuam em Rotinas e um treino sem destaque fica na agenda',()=>{
  const s=openStore(db({version:5,items:[
    {id:'a',title:'Primeiro treino',workout:'w',time:'10:00',date:day,type:'task',repeat:'once'},
    {id:'b',title:'Tarefa',time:'14:00',date:day,type:'task',repeat:'once'}],
    workouts:{routine:[{id:'w',title:'Treino A',exercises:[{id:'x',name:'Agachamento'}]}]},
    notes:[{id:'n',title:'Fixada',pinned:true},{id:'n2',title:'Privada'}]})).data;
  s.wellness.home=defaultHome().map(b=>({...b,show:['agenda','notes'].includes(b.key)}));
  const home=today(s,day,now);
  assert.match(home,/Primeiro treino/);assert.match(home,/Fixada/);
  assert.doesNotMatch(home,/Privada|well-tiles|focus-card|well-habits/);
  for(const key of ['well-water','well-habits','well-goals'])assert.ok(routines(s,day,true).includes(key));
});
test('valores inválidos são isolados e textos livres não viram HTML',()=>{
  const name='<img src=x>';
  const w=normalizeWellness({home:[{key:'unknown',show:true},{key:'notes',show:true},{key:'notes',show:false}],
    habits:[{...habit(),name,days:[day,day,'erro']},habit(),{...habit(),id:'y',frequency:8}],
    goals:[{...goal(),name,unit:name},{...goal(),id:'x',target:0}],water:{target:-3,days:{[day]:[{ml:-5,time:'18:00'}]}}});
  assert.deepEqual(w.home[0],{key:'notes',show:true});
  assert.equal(w.home.length,defaultHome().length);
  assert.equal(w.habits.length,1);assert.deepEqual(w.habits[0].days,[day]);
  assert.equal(w.goals.length,1);assert.equal(w.water.target,2000);assert.deepEqual(w.water.days,{});
  for(const view of [tiles(w,day),goalDetail(w.goals[0]),habits(w.habits,day)]){
    assert.doesNotMatch(view,/<img src=x>/);assert.match(view,/&lt;img src=x&gt;/);
  }
});
