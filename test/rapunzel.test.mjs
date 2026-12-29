import test from 'node:test';
import assert from 'node:assert/strict';
import {openStore,KEY,VERSION} from '../public/src/storage.mjs';
import {addDays} from '../public/src/domain.mjs';
import {schedule} from '../public/src/mobile.mjs';
import {today,calendar} from '../public/src/ui.mjs';
import {createPlan,normalizePlans,productOf,stepsFor,choose,questions,totals} from '../public/src/rapunzel.mjs';
import {journal,detail} from '../public/src/rapunzel-ui.mjs';

const start='2026-12-29',plan=()=>createPlan(start,'18:30','cycle-1');
const memory=initial=>({
  raw:JSON.stringify(initial),
  getItem(k){assert.equal(k,KEY);return this.raw;},
  setItem(k,v){assert.equal(k,KEY);this.raw=v;}
});
test('o plano original cobre 30 dias na virada de ano e mantém a sequência das 13 sessões',()=>{
  const {sessions}=plan();
  assert.deepEqual(sessions.map(s=>s.day),[0,2,4,7,9,11,14,16,18,21,23,25,28].map(n=>addDays(start,n)));
  assert.deepEqual(sessions.map(s=>s.product),['banana','brae','papaya','banana','amend','ox','lola','pineapple','collagen','banana','amend','brae','lola']);
  assert.deepEqual(totals(sessions),{total:13,done:0,percent:0});
  assert.deepEqual(stepsFor(productOf(sessions[8])).slice(0,3).map(s=>s[0]),['Shampoo','Condicionador','Máscara de massa']);
  const optional=sessions[4];
  assert.equal(productOf(optional).stage,'acid');optional.swap=true;
  assert.equal(productOf(optional).stage,'hydrate');
  optional.swap=false;assert.equal(productOf(optional).stage,'acid');
});
test('quiz permite múltiplas respostas, respeita exclusões e gera planos de duas ou três sessões semanais',()=>{
  const q=questions[1];
  assert.deepEqual(choose(q,[0,1],4),[4]);
  assert.deepEqual(choose(q,[4],1),[1]);
  assert.deepEqual(choose(q,[1],2),[1,2]);
  const options=[[2],[4],[2],[0],[3],[1]];
  const a=createPlan(start,'','a',options);
  assert.equal(a.sessions.length,9);
  assert.ok(a.sessions.every(s=>['hydrate','nourish'].includes(productOf(s).stage)));
  const b=createPlan(start,'','b',[[1],[0],[1],[0],[0],[0]]);
  assert.equal(b.sessions.length,13);
  assert.ok(b.sessions.some(s=>productOf(s).stage==='repair'));
  assert.equal(JSON.stringify(b).includes('answers'),false);
});
test('somente o ciclo ativo entra na agenda e os itens manuais continuam independentes',()=>{
  const manual={id:'manual',date:start,time:'09:00',repeat:'once',group:'cuidado',type:'task',title:'Etapa manual',stage:'hidratacao'};
  const store=openStore(memory({version:6,items:[manual]}));
  const state=structuredClone(store.data),now=new Date(2026,11,29,12);
  state.rapunzel=[plan(),createPlan(start,'','previous')];
  const items=schedule(state,start);
  assert.equal(items.length,2);
  assert.equal(items[0].id,'manual');assert.equal(items[1].time,'18:30');
  assert.match(today(state,start,now),/rap-detail/);
  for(const mode of ['day','month','week'])assert.match(calendar(state,start,'2026-12',start,now,mode),/Lola Ghee Banana/);
  state.rapunzel[0].sessions[0].done=true;
  assert.equal(schedule(state,start)[1].checked,true);
  assert.equal(schedule(state,start)[0].checked,false);
  assert.equal(state.rapunzel[1].sessions[0].done,false);
});
test('a versão anterior abre sem gravação e preserva hábitos, hidratação, notas e tratamentos entre abas',async()=>{
  const storage=memory({version:6,wellness:{habits:[{id:'h',name:'Ler',frequency:3,days:[start]}],
    water:{target:1500,days:{[start]:[{ml:200,time:'08:00'}]}}},notes:[{id:'n',title:'Nota anterior'}]});
  const store=openStore(storage),other=openStore(storage),raw=storage.raw;
  assert.ok(await store.migrateLegacy());assert.equal(storage.raw,raw);
  const copy=structuredClone(store.data),p=plan();
  p.initial='Registro inicial';p.final='Fim';p.sessions[0].note='Fios macios';p.sessions[0].done=true;
  copy.rapunzel=[p];
  assert.ok(await store.saveLocked(copy));assert.equal(await other.saveLocked(other.data),false);
  assert.equal(JSON.parse(storage.raw).version,VERSION);
  const after=openStore(storage).data;
  assert.deepEqual(after,copy);
  const prev=storage.raw;storage.setItem=()=>{throw Error('quota');};
  assert.equal(await store.saveLocked({...copy,rapunzel:[]}),false);assert.equal(storage.raw,prev);
});
test('datas, identificadores, anotações e produtos inválidos não geram HTML nem sessões duplicadas',()=>{
  const p=plan();p.initial='<img src=x>';p.sessions[0].note='</textarea><script>x</script>';
  p.sessions.push({...p.sessions[0]},{product:'constructor',day:'2026-12-30'},{day:'2026-12-01',product:'ox'});
  const clean=normalizePlans([null,p,p,{...p,id:'<bad>'}]);
  assert.equal(clean.length,1);assert.equal(clean[0].sessions.length,13);
  assert.doesNotMatch(journal(clean),/<img src=x>|<script>/);
  assert.doesNotMatch(detail(p.sessions[0]),/<script>/);
  assert.throws(()=>createPlan('9999-12-31','','id'));
});
