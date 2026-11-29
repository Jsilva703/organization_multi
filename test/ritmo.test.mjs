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
