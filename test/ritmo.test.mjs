import assert from 'node:assert/strict';
import test from 'node:test';
import * as d from '../public/src/domain.mjs';
import {openStore,normalize} from '../public/src/storage.mjs';
import * as ui from '../public/src/ui.mjs';
const memory=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};};
const sample={id:'t1',title:'Hidratação',group:'cuidado',stage:'hidratacao',type:'reminder',date:'2026-01-31',time:'19:00',repeat:'monthly'};
test('datas inválidas e mudança de ano, calendário começa segunda',()=>{
 assert.equal(d.validDate('2026-02-31'),false);assert.equal(d.validDate('2028-02-29'),true);
 assert.equal(d.moveMonth('2026-12',1),'2027-01');assert.equal(d.monthGrid('2026-06')[0],'2026-06-01');
 assert.equal(d.monthGrid('2026-08').length,42);
});
test('repetição mensal volta ao dia original após um mês curto',()=>{
 for(const day of ['2026-01-31','2026-02-28','2026-03-31'])assert.equal(d.occurs(sample,day),true);
 for(const day of ['2026-01-30','2026-02-27','2026-03-28'])assert.equal(d.occurs(sample,day),false);
});
test('repetição semanal atravessa mês sem antecipar a data inicial',()=>{
 const x={...sample,date:'2026-11-29',repeat:'weekly'};
 assert.equal(d.occurs(x,'2026-11-22'),false);assert.equal(d.occurs(x,'2026-12-06'),true);
 assert.equal(d.occurs(x,'2026-12-07'),false);
});
test('completar uma ocorrência não conclui as próximas',()=>{
 const x={...sample,repeat:'daily'};
 assert.equal(d.nextHair([x],{t1:['2026-01-31']},'2026-01-31').occurrence,'2026-02-01');
 assert.equal(d.nextHair([{...x,date:'2027-02-01'}],{},'2026-01-31').occurrence,'2027-02-01');
});
test('persistência local guarda tarefas e histórico após reabrir',()=>{
 const m=memory(),a=openStore(m);
 const state={...a.data,items:[sample],completed:{t1:['2026-01-31']},cycle:{dates:['2026-01-26','2026-01-26'],reminder:{date:'2026-02-28',time:'09:00'}}};
 assert.equal(a.save(state),true);const b=openStore(m).data;
 assert.equal(b.items[0].title,'Hidratação');assert.deepEqual(b.completed.t1,['2026-01-31']);assert.deepEqual(b.cycle.dates,['2026-01-26']);
});
test('falha de armazenamento não salva por engano nem apaga dados',()=>{
 const corrupt={getItem:()=>'{',setItem:()=>assert.fail('não sobrescrever')};
 const a=openStore(corrupt);assert.equal(a.readError,true);assert.equal(a.save(a.data),false);
 const store=openStore({getItem:()=>null,setItem:()=>{throw Error('quota');}});
 assert.equal(store.save({...store.data,items:[sample]}),false);assert.equal(store.data.items.length,0);
 assert.equal(normalize({...store.data,items:[{...sample,id:'__proto__'}]}).items.length,0);
});
test('aviso do ciclo só aparece depois da hora e sem detalhes nas vistas gerais',()=>{
 const day='2026-02-28',s=openStore(memory()).data;
 s.cycle={dates:['2026-01-26'],reminder:{date:day,time:'09:00'}};
 const early=new Date(2026,1,28,8,59), late=new Date(2026,1,28,9,0);
 assert.equal(d.cycleDue(s.cycle,early),false);
 assert.equal(d.cycleDue(s.cycle,late),true);
 assert.doesNotMatch(ui.today(s,day,early),/Ver seu lembrete pessoal/);
 assert.match(ui.today(s,day,late),/Ver seu lembrete pessoal/);
 assert.doesNotMatch(ui.today(s,day,late),/26 de janeiro|Ciclo menstrual/);
 assert.equal(ui.calendar(s,day,'2026-02',day,late),ui.calendar({...s,cycle:{dates:[],reminder:null}},day,'2026-02',day,late));
});
test('conteúdo digitado no formulário é tratado como texto',()=>{
 const s=openStore(memory()).data;
 s.items=[{...sample,title:'<img src=x onerror="alert(1)">'}];
 assert.doesNotMatch(ui.today(s,sample.date,new Date(2026,0,31)),/<img src=x/);
 assert.match(ui.itemForm(s,s.items[0]),/&lt;img src=x onerror=&quot;alert\(1\)&quot;&gt;/);
});
test('instalação tem instruções específicas para iPhone',()=>{
 assert.match(ui.install(true),/Safari.*Adicionar à Tela de Início/s);
 assert.match(ui.install(false),/Instalar app/);
});

test('aba antiga não apaga data do ciclo gravada por outra aba',async()=>{
 const m=memory(),a=openStore(m),b=openStore(m);
 assert.equal(await a.saveLocked({...a.data,cycle:{dates:['2026-11-10'],reminder:null}}),true);
 assert.equal(await b.saveLocked({...b.data,items:[sample]}),false);
 assert.equal(b.lastError,'stale');
 assert.deepEqual(openStore(m).data.cycle.dates,['2026-11-10']);
 assert.equal(b.refresh(),true);
 assert.equal(await b.saveLocked({...b.data,items:[sample]}),true);
 assert.deepEqual(openStore(m).data.cycle.dates,['2026-11-10']);
});
test('Web Locks serializa duas gravações e a segunda recebe conflito',async()=>{
 let queue=Promise.resolve();const locks={request(_k,_o,fn){const next=queue.then(fn);queue=next;return next;}};
 const m=memory(),a=openStore(m,locks),b=openStore(m,locks);
 const results=await Promise.all([a.saveLocked({...a.data,items:[sample]}),b.saveLocked({...b.data,prefs:{name:'Marina',showQuote:false}})]);
 assert.deepEqual(results,[true,false]);assert.equal(openStore(m).data.items[0].id,'t1');
});
test('V1 continua legível e não ganha fim de horário fantasma',()=>{
 const v1={version:1,items:[sample],groups:[],completed:{},cycle:{dates:['2026-01-30']}};
 const normalized=normalize(v1);
 assert.equal(normalized.items[0].endTime,'');assert.deepEqual(normalized.cycle.dates,['2026-01-30']);assert.equal(normalized.prefs.showQuote,true);
 const timed={...normalized,items:[{...sample,endTime:'20:15'}]};assert.equal(normalize(timed).items[0].endTime,'20:15');
 assert.equal(normalize({...timed,items:[{...sample,endTime:'18:00'}]}).items[0].endTime,'');
});
test('saudação usa hora local e nome, e pode ocultar frase sem ocultar tarefas',()=>{
 const s=openStore(memory()).data;s.prefs={name:'Marina',showQuote:true};const now=new Date(2026,1,28,18);
 assert.equal(d.welcome(now,'Marina').greeting,'Boa noite, Marina!');
 assert.equal(d.welcome(new Date(2026,1,28,12)).greeting,'Boa tarde!');
 assert.match(ui.today(s,d.keyOf(now),now),/Descansar também é parte/);
 const without=ui.today(s,d.keyOf(now),now,true);
 assert.doesNotMatch(without,/Descansar também é parte/);assert.match(without,/Tarefas do dia/);
});
test('agenda posiciona colisões lado a lado e sugere horários livres',()=>{
 const day='2026-11-29',a={...sample,date:day,time:'12:00',endTime:'13:00',repeat:'once'},b={...a,id:'t2',time:'12:30',endTime:'13:15'};
 assert.deepEqual(d.timeline([a,b]).map(s=>[s.lane,s.lanes]),[[0,2],[1,2]]);
 assert(d.hasOverlap([a],day,b));assert(!d.hasOverlap([a],day,{...b,time:'13:00',endTime:'14:00'}));
 assert(!d.freeSuggestions([a],day,{now:new Date(2026,10,28,8),preferred:'12:30'}).includes('12:30'));
 assert.equal(d.weekDates(day).at(-1),day);
});

test('dias específicos respeitam o começo e atravessam meses',()=>{
 const activity={...sample,date:'2026-11-30',repeat:'weekdays',weekdays:[1,3,5]};
 assert.equal(d.occurs(activity,'2026-11-27'),false);
 assert.equal(d.occurs(activity,'2026-11-30'),true);
 assert.equal(d.occurs(activity,'2026-12-01'),false);
 assert.equal(d.occurs(activity,'2026-12-02'),true);
 assert.equal(d.occurs(activity,'2026-12-04'),true);
 assert.equal(d.repeatLabel(activity),'Seg, Qua, Sex');
 assert.deepEqual(d.normalizeWeekdays([5,1,3,3,'2',7,0]),[1,3,5,0]);
});
test('cópias não herdam recorrência nem substituem a atividade original',()=>{
 const base={...sample,date:'2026-11-30',repeat:'weekdays',weekdays:[1,3,5],endTime:'20:00'};
 const plan=d.copyPlan(base,['2026-12-03','2026-12-02','2026-12-01','2026-12-03'],[base]);
 assert.deepEqual(plan,{dates:['2026-12-01','2026-12-03'],skipped:['2026-12-02']});
 let count=0;const copies=d.copiesFor(base,plan.dates,()=>String(++count));
 assert.deepEqual(copies.map(i=>[i.id,i.date,i.repeat,i.weekdays,i.endTime]),[['1','2026-12-01','once',[],'20:00'],['2','2026-12-03','once',[],'20:00']]);
 assert.equal(base.repeat,'weekdays');
 assert.deepEqual(d.copyPlan(base,plan.dates,[base,...copies]).dates,[]);
});
test('notas preservam checklist separado e aparecem na busca por acentos ou etiqueta',async()=>{
 const {findNotes,noteEditor}=await import('../public/src/notes.mjs');
 const storage=memory(),a=openStore(storage);
 const n={id:'a',title:'Manhã',body:'Ideias para o verão',checks:[{id:'c1',text:'Seção de livros',done:true}],tag:'Férias',pinned:true,updatedAt:2};
 const m={...n,id:'b',title:'Casa',tag:'Compras',pinned:false,updatedAt:3};
 assert(a.save({...a.data,notes:[n,m]}));
 const list=openStore(storage).data.notes;
 assert.deepEqual(findNotes(list,{query:'manha secao',pinned:true}).map(x=>x.id),['a']);
 assert.deepEqual(findNotes(list,{tag:'Compras'}).map(x=>x.id),['b']);
 assert.equal(list[0].checks[0].done,true);
 assert.doesNotMatch(noteEditor({...n,body:'</textarea><img src=x>'}),/<img src=x/);
});

test('notas avulsas, da atividade e de uma ocorrência usam o mesmo caderno',async()=>{
 const {notesForActivity}=await import('../public/src/note-links.mjs');
 const {findNotes,activityNotes}=await import('../public/src/notes.mjs');
 const m=memory(),store=openStore(m);
 const n=(id,link)=>({id,title:id,body:'',checks:[],link});
 const link={activityId:'t1'};
 const original=[n('avulsa'),n('série',{...link,scope:'series'}),n('só-dia',{...link,scope:'day',date:'2026-02-28'})].map((a,j)=>({...a,id:'n-'+j}));
 assert.ok(store.save({...store.data,items:[sample],notes:original}));
 const s=openStore(m).data;
 assert.deepEqual(notesForActivity(s.notes,'t1','2026-02-28').map(n=>n.id),['n-1','n-2']);
 assert.deepEqual(notesForActivity(s.notes,'t1','2026-03-31').map(n=>n.id),['n-1']);
 assert.match(activityNotes(s,sample,'2026-02-28'),/Só em/);
 assert.deepEqual(findNotes(s.notes,{scope:'linked',query:'hidratacao',items:s.items}).map(n=>n.id),['n-1','n-2']);
 assert.deepEqual(findNotes(s.notes,{scope:'loose'}).map(n=>n.id),['n-0']);
 assert.ok(store.save({...s,items:[]}));
 assert.equal(store.data.notes.length,3);
 assert.ok(store.data.notes.every(n=>n.link===null));
});
test('cópias não herdam notas e uma mudança incompatível preserva a nota avulsa',()=>{
 const store=openStore(memory()),link={activityId:'t1',scope:'day',date:'2026-02-28'};
 const copied=d.copiesFor(sample,['2026-04-01'],()=> 't2')[0];
 const note={id:'n-1',title:'Receita',body:'Uma nota',link};
 assert.ok(store.save({...store.data,items:[sample,copied],notes:[note]}));
 assert.equal(store.data.notes[0].link.activityId,'t1');
 assert.ok(store.save({...store.data,items:[{...sample,repeat:'weekly'},copied]}));
 assert.ok(store.data.notes[0].link); // 28 de fevereiro cai no mesmo dia da semana
 assert.ok(store.save({...store.data,items:[{...sample,date:'2026-02-01',repeat:'weekly'},copied]}));
 assert.equal(store.data.notes[0].link,null);
 assert.equal(store.data.notes[0].body,'Uma nota');
});

test('editor explica avulsas e só exige data se o vínculo for de um dia',async()=>{
 const {noteEditor,scopePicker,activityChoices}=await import('../public/src/notes.mjs');
 const n={title:'',body:'',checks:[],tag:''};
 assert.match(noteEditor(n),/Não há tarefas ou lembretes neste aparelho/);
 assert.match(noteEditor(n,{items:[sample]}),/Vincular a uma atividade/);
 assert.match(scopePicker(sample,'',''),/type="date"[^>]* disabled/);
 assert.match(scopePicker(sample,'2026-02-28',''),/value="day" checked/);
 assert.doesNotMatch(scopePicker(sample,'2026-02-28',''),/type="date"[^>]* disabled/);
 assert.match(activityChoices({items:[sample],groups:[{id:'cuidado',name:'Cuidados'}]},'cuidados'),/Hidratação/);
});

test('fim do ciclo é opcional, inclusivo e nunca pode vir antes do início ou depois de hoje',()=>{
 const start='2026-11-29',today='2026-12-06';
 assert(d.validCycleEnd(start,start,today));
 assert(d.validCycleEnd(start,'2026-12-01',today));
 assert(!d.validCycleEnd(start,'2026-11-28',today));
 assert(!d.validCycleEnd(start,'2026-12-07',today));
 assert(!d.validCycleEnd(start,'2026-11-31',today));
});

test('migração do v2 conserva inícios antigos e só normaliza fins associados a um registro válido',async()=>{
 const m=memory(),store=openStore(m);
 m.setItem('ritmo.organizador.v1',JSON.stringify({...store.data,version:2,cycle:{dates:['2026-11-04','2026-11-29'],reminder:{date:'2026-12-20',time:'09:00'}}}));
 const updated=openStore(m);
 assert(await updated.migrateLegacy());
 assert.deepEqual(updated.data.cycle,{dates:['2026-11-04','2026-11-29'],ends:{},reminder:{date:'2026-12-20',time:'09:00'}});
 const next=structuredClone(updated.data);
 next.cycle.ends={'2026-11-04':'2026-11-03','2026-11-29':'2026-12-02','2026-11-30':'2026-12-09'};
 assert(await updated.saveLocked(next));
 assert.deepEqual(openStore(m).data.cycle.ends,{'2026-11-29':'2026-12-02'});
});

test('fim aparece no histórico privado e fica fora da agenda e da página Hoje',()=>{
 const s=openStore(memory()).data;
 s.cycle={dates:['2026-11-29','2026-11-04'],ends:{'2026-11-29':'2026-12-02'},reminder:null};
 assert.match(ui.cycle(s),/Fim: 2 de dezembro/);
 assert.match(ui.cycle(s),/Registrar fim/);
 assert.match(ui.cycleForm(s,'2026-12-06',false,'2026-11-29'),/name="end" type="date" value="2026-12-02".*min="2026-11-29"/);
 assert.doesNotMatch(ui.cycleForm(s,'2026-12-06',true),/name="end"/);
 const day='2026-12-06',now=new Date(2026,11,6,9);
 const other={...s,cycle:{...s.cycle,ends:{}}};
 assert.equal(ui.calendar(s,day,'2026-12',day,now),ui.calendar(other,day,'2026-12',day,now));
 assert.equal(ui.today(s,day,now),ui.today(other,day,now));
});
