import test from 'node:test';
import assert from 'node:assert/strict';
import {openStore,normalize} from '../public/src/storage.mjs';
import {occurs,entriesFor,copiesFor} from '../public/src/domain.mjs';
import * as q from '../public/src/organize.mjs';
import * as ui from '../public/src/organize-ui.mjs';
const day='2026-11-30',previous='2026-11-29',next='2026-12-01';
const memory=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};};
const blank=()=>structuredClone(openStore(memory()).data);
const item=(id='repeat-1',more={})=>({id,title:'Rotina',group:'pessoal',type:'ritual',stage:'',date:previous,time:'19:00',endTime:'19:20',repeat:'daily',steps:['Preparar','Finalizar'],...more});
test('mover uma data recorrente mantém a série, horário, nota e progresso',()=>{
 const s=blank();s.items=[item()];
 s.notes=[{id:'n1',title:'Nota de domingo',link:{activityId:'repeat-1',scope:'day',date:previous}},{id:'n2',title:'Nota da série',link:{activityId:'repeat-1',scope:'series'}}];
 q.setStep(s,'repeat-1',previous,0,true);
 assert.equal(q.overdue(s,day)[0]?.day,previous);
 const moved=q.moveOccurrence(s,'repeat-1',previous,next,()=> 'moved-1');
 assert.equal(moved.time,'19:00');
 const out=normalize(s);
 assert.deepEqual(entriesFor(out.items,next).map(i=>i.id),['repeat-1','moved-1']);
 assert.equal(occurs(out.items[0],previous),false);
 assert.equal(occurs(out.items[0],day),true);
 assert.deepEqual(out.notes.map(n=>n.link.activityId),['moved-1','repeat-1']);
 assert.deepEqual(out.rituals['moved-1@'+next],[0]);
 assert.deepEqual(q.overdue(out,day),[]);
 const copied=copiesFor(out.items[0],['2026-12-04'],()=> 'copy-1')[0];assert.deepEqual(copied.skips,[]);assert.deepEqual(copied.steps,['Preparar','Finalizar']);
});
test('caixa vira tarefa sem data; os destinos não entram na agenda antes do encaixe',()=>{
 const s=blank();s.inbox.push({id:'i1',text:'Comprar shampoo'});
 const t=q.convertCapture(s,'i1','task',day,()=> 'a1');
 assert.equal(s.inbox.length,0);assert.equal(t.bucket,'soon');assert.equal(entriesFor(s.items,day).length,0);
 assert.ok(q.moveOccurrence(s,'a1',day,'someday',()=> 'x'));assert.equal(q.overdue(s,next).length,0);
 assert.ok(q.moveOccurrence(s,'a1',day,next,()=> 'x'));assert.equal(q.weekPlan(s,day)[1].items[0].id,'a1');
});
test('caixa converte em nota avulsa preservando texto e falha sem perder captura',()=>{
 const s=blank();s.inbox.push({id:'i1',text:'Ideia para a varanda'});
 assert.equal(q.convertCapture(s,'i1','appointment',day,()=> 'x'),null);assert.equal(s.inbox.length,1);
 assert.equal(q.convertCapture(s,'i1','note',day,()=> 'n1').title,'Ideia para a varanda');assert.equal(s.inbox.length,0);
 assert.equal(s.notes[0].link,null);
});
test('cada ocorrência tem seu próprio checklist, incluindo reabertura',()=>{
 const s=blank();s.items=[item()];
 assert.ok(q.setStep(s,'repeat-1',previous,0,true));
 assert.ok(!q.did(s,'repeat-1',previous));
 q.setStep(s,'repeat-1',previous,1,true);
 assert.ok(q.did(s,'repeat-1',previous));assert.ok(!q.did(s,'repeat-1',day));
 assert.match(ui.ritualView(s,s.items[0],day),/0 de 2 passos/);
 q.setStep(s,'repeat-1',previous,0,false);
 assert.ok(!q.did(s,'repeat-1',previous));assert.deepEqual(s.rituals['repeat-1@'+previous],[1]);
 assert.equal(q.moveOccurrence(s,'repeat-1',previous,previous,()=> 'x'),null);
});
test('até três prioridades, revisão não move automaticamente, modelos reutilizáveis',()=>{
 const s=blank();s.items=['a','b','c','d'].map(id=>item(id,{repeat:'once',date:day}));
 assert.equal(q.setPriorities(s,day,['a','b','c','d']),false);assert.ok(q.setPriorities(s,day,['b','a','c']));
 assert.deepEqual(q.dayPriorities(normalize(s),day).map(i=>i.id),['b','a','c']);
 assert.match(ui.reviewView(s,day),/Nada é movido até você salvar/);
 assert.match(ui.modelsView(s),/Lavagem do cabelo/);assert.equal(s.items.length,4);
});
test('abertura v1 conserva notas e histórico, normaliza dados de organização sem reiniciar',()=>{
 const m=memory(),s=blank();s.items=[item()];s.completed={'repeat-1':[previous]};s.priorities[day]=['repeat-1'];s.inbox=[{id:'inbox-1',text:'teste'}];s.reviewed=[previous];
 const state=openStore(m);assert.ok(state.save(s));
 const loaded=openStore(m).data;assert.ok(q.did(loaded,'repeat-1',previous));assert.equal(loaded.inbox[0].text,'teste');assert.deepEqual(loaded.reviewed,[previous]);
 assert.ok(loaded.models.length>=2);assert.deepEqual(loaded.priorities[day],['repeat-1']);
});
