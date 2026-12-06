import {test} from 'node:test';
import assert from 'node:assert/strict';
import {normalizeWorkouts,parseWorkoutPdf,safeExerciseUrl} from '../public/src/workouts.mjs';
import {textRows} from '../public/src/local-pdf.mjs';
import {detail,review} from '../public/src/workout-ui.mjs';
import {openStore,KEY,VERSION} from '../public/src/storage.mjs';

const part=(str,x,y,width=40)=>({str,width,transform:[10,0,0,10,x,y]});
const sameShape={
 page:1,box:[0,0,595,842],
 rows:textRows([
  part('Segunda - Força',31,780),part('1. Agachamento',61,630,150),
  part('Séries × Reps.',68,616),part('Carga',163,616),part('Pausa',294,616),
  part('3 × 10–12',68,598),part('Moderada',163,598),part('60 s',301,598),
  part('1. Ver vídeo: execução',339,601,150),part('2. Ver vídeo: variação',339,584,150),
  part('2. Remada',61,553,150),part('Ver vídeo',339,535),
  part('Observações: material de teste.',61,50,200),
 ]),
 links:[
  {url:'https://example.org/execution',rect:[339,595,550,606]},
  {url:'https://example.org/variation',rect:[339,578,550,590]},
  {url:'https://example.org/row',rect:[339,528,550,540]},
  {url:'javascript:alert(1)',rect:[339,528,550,540]},
  {url:'https://example.org/intro',rect:[335,701,550,725]},
 ],
};
const parse=pages=>{let n=0;return parseWorkoutPdf(pages,()=>String(++n));};

test('lê blocos, séries e dois links da mesma linha sem confundir números da coluna de vídeos',()=>{
 const {routine,unread}=parse([sameShape]);
 assert.deepEqual(unread,[]);
 const w=routine[0];
 assert.equal(w.title,'Segunda - Força');
 assert.equal(w.exercises.length,2);
 assert.deepEqual(w.exercises[0].sets,[{reps:'3 × 10–12',load:'Moderada',rest:'60 s'}]);
 assert.deepEqual(w.exercises[0].links.map(x=>x.url),['https://example.org/execution','https://example.org/variation']);
 assert.equal(w.exercises[1].links[0].url,'https://example.org/row');
 assert.equal(w.links[0].url,'https://example.org/intro');
 assert.match(w.notes,/material de teste/);
});

test('não inventa exercícios de páginas fora do padrão e sinaliza as não reconhecidas',()=>{
 const result=parse([{...sameShape,rows:textRows([part('Orientações gerais',40,400)]),page:2},sameShape]);
 assert.deepEqual(result.unread,[2]);
 assert.equal(result.routine.length,1);
});
test('rejeita esquemas ativos, credenciais e espaços em links; escapa rótulos na tela',()=>{
 for(const x of ['javascript:alert(1)','data:text/html,n','http://example.org','https://user:pass@example.org','https://example.org /x','//example.org'])assert.equal(safeExerciseUrl(x),'');
 const {routine}=parse([sameShape]);const w=routine[0];
 w.exercises[0].links[0].label='<img src=x onerror=alert(1)>';
 const rendered=detail(w,'2026-12-06');
 assert.match(rendered,/rel="noopener noreferrer"/);
 assert.match(rendered,/&lt;img src=/);
 assert.doesNotMatch(rendered,/<img src=/);
 assert.doesNotMatch(review({routine,unread:[]}),/javascript:/);
});
test('migra da v4 sem perder cardápio, e reabre treinos, links e marcações do dia',async()=>{
 const raw=new Map(), mem={getItem:k=>raw.get(k)??null,setItem:(k,v)=>raw.set(k,v)};
 const state=openStore(mem).data;
 state.food.notes=[{page:1,text:'Observação fictícia'}];
 raw.set(KEY,JSON.stringify({...state,version:4,workouts:undefined}));
 const next=openStore(mem);
 assert.ok(await next.migrateLegacy());
 assert.equal(JSON.parse(raw.get(KEY)).version,VERSION);
 assert.equal(next.data.food.notes[0].text,'Observação fictícia');
 const safe=structuredClone(next.data),{routine}=parse([sameShape]), w=routine[0];
 safe.workouts={routine,sessions:[{routine:w.id,day:'2026-12-06',completed:[w.exercises[0].id,'foreign']}]};
 assert.ok(await next.saveLocked(safe));
 const reloaded=openStore(mem).data.workouts;
 assert.deepEqual(reloaded,normalizeWorkouts(safe.workouts));
 assert.deepEqual(reloaded.sessions[0].completed,[w.exercises[0].id]);
 assert.equal(reloaded.routine[0].exercises[0].links.length,2);
});
