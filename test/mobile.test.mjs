import test from 'node:test';
import assert from 'node:assert/strict';
import {openStore,KEY,VERSION} from '../public/src/storage.mjs';
import {keyOf,addDays} from '../public/src/domain.mjs';
import {recordSet,restSeconds,setRows} from '../public/src/workouts.mjs';
import {cycleForm,cycle,calendar,today} from '../public/src/ui.mjs';
import {schedule,quick} from '../public/src/mobile.mjs';

const now=new Date(),day=keyOf(now),start=addDays(day,-3),future=addDays(day,1);
function memory(value){
 return {
  raw:value?JSON.stringify(value):null,
  getItem(k){assert.equal(k,KEY);return this.raw;},
  setItem(k,v){assert.equal(k,KEY);this.raw=v;}
 };
}

test('os dois formulários de fim limitam a data a hoje e o lembrete aceita datas futuras',()=>{
 const s=openStore(memory()).data;
 for(const date of ['',start]){
  const form=cycleForm(s,day,false,date);
  assert.match(form,new RegExp('name="end"[^>]+min="'+(date||day)+'" max="'+day+'"'));
 }
 assert.match(cycleForm(s,day,true),/max="9999-12-31"/);
});

test('a persistência bloqueia novo fim futuro e edição futura sem alterar o registro salvo',async()=>{
 const db=memory(),store=openStore(db);
 const next=structuredClone(store.data);
 next.cycle={dates:[start],ends:{[start]:future},reminder:{date:future,time:'12:00'}};
 assert.equal(await store.saveLocked(next),false);
 assert.equal(db.raw,null);
 next.cycle.ends[start]=day;
 assert.ok(await store.saveLocked(next));
 const before=db.raw;
 next.cycle.ends[start]=future;
 assert.equal(await store.saveLocked(next),false);
 assert.equal(db.raw,before);
 assert.equal(openStore(db).data.cycle.reminder.date,future);
});

test('fim futuro legado fica disponível para correção, sem exclusão em gravações independentes',async()=>{
 const db=memory({version:VERSION,cycle:{dates:[start],ends:{[start]:future}}});
 const store=openStore(db),initial=db.raw;
 await store.migrateLegacy();
 assert.equal(db.raw,initial);
 assert.match(cycle(store.data,day),/Confira a data/);
 assert.ok(store.save({...store.data,prefs:{name:'Ana'}}));
 assert.equal(openStore(db).data.cycle.ends[start],future);
 const copy=structuredClone(store.data);
 delete copy.cycle.ends[start];
 assert.ok(store.save(copy));
 assert.deepEqual(openStore(db).data.cycle.ends,{});
});

test('dia reúne cardápio e treino sem duplicar atividades ou alterar as outras datas',()=>{
 const db=memory(),store=openStore(db),s=structuredClone(store.data);
 s.items=[{id:'t',title:'Treinar',workout:'w',type:'task',date:day,group:'pessoal',time:'10:00',repeat:'once'}];
 s.workouts.routine=[{id:'w',title:'Treino A',exercises:[{id:'x',name:'Agachamento'}]}];
 s.food.meals=[{id:'m',title:'Almoço <teste>',time:'12:30'}];
 s.food.plan=[{day,meal:'m',done:true},{day:future,meal:'m'}];
 assert.ok(store.save(s));
 const data=openStore(db).data,all=schedule(data,day);
 assert.equal(data.items.length,1);
 assert.equal(all.length,2);
 assert.equal(all[0].training.id,'w');
 assert.equal(all[1].checked,true);
 assert.equal(schedule(data,future)[0].checked,false);
 assert.match(today(data,day,now),/Almoço &lt;teste&gt;/);
 assert.match(calendar(data,day,day.slice(0,7),day,now,'day'),/Grade de horários/);
 assert.match(quick(),/capture-form/);
});

test('séries preservam marcações e links ao reabrir, completar e desfazer',()=>{
 const db=memory(),store=openStore(db),s=structuredClone(store.data);
 const x={id:'ex',name:'Agachamento',sets:[{reps:'3 × 12',rest:'1 min'}],links:[{url:'https://example.com/'}]};
 const w={id:'treino',title:'Treino A',exercises:[x]};
 s.workouts.routine=[w];
 assert.equal(setRows(x).length,3);
 assert.equal(restSeconds('1 min'),60);
 assert.equal(restSeconds('45 seg'),45);
 assert.equal(restSeconds('não informado'),0);
 recordSet(s.workouts,w,x,day,true,0);
 assert.ok(store.save(s));
 const copy=structuredClone(openStore(db).data);
 assert.deepEqual(copy.workouts.sessions[0].partial.ex,[0]);
 assert.equal(copy.workouts.routine[0].exercises[0].links[0].url,'https://example.com/');
 for(const index of [1,2])recordSet(copy.workouts,w,x,day,true,index);
 assert.deepEqual(copy.workouts.sessions[0].completed,['ex']);
 recordSet(copy.workouts,w,x,day,false,1);
 assert.deepEqual(copy.workouts.sessions[0].partial.ex,[0,2]);
 recordSet(copy.workouts,w,x,day,false);
 assert.equal(copy.workouts.sessions.length,0);
});
