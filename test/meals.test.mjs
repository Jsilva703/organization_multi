import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseDiet,normalizeFood,weekShopping} from '../public/src/meals.mjs';
import {textLines} from '../public/src/meal-pdf.mjs';
import {importReview,planner} from '../public/src/meal-ui.mjs';
import {openStore,KEY} from '../public/src/storage.mjs';

const synthetic=[
 ['Plano demonstrativo','07:30 - Café da manhã','Banana      1 unidade (90g)','• Opções de substituição para Banana:','Maçã - 100g - ou -','Pera - 110g','Observações:','Alternativa somente quando necessário.'],
 ['12:00 - Almoço','Arroz cozido     100g','Feijão        90g','Observações: Ajustar o preparo conforme orientação original.'],
 ['Texto complementar do plano.'],
 ['Lista de compras','Material de referência, não adicionar automaticamente.'],
 ['Receita de exemplo','Ingredientes:','Água - 100ml','Modo de preparo:','Misturar.'],
];

test('separa refeições, opções e observações de um PDF de texto sem assumir receitas como compras',()=>{
 const r=parseDiet(synthetic);
 assert.equal(r.meals.length,2);
 assert.deepEqual(r.meals[0].ingredients.map(x=>x.name),['Banana']);
 assert.deepEqual(r.meals[0].ingredients[0].options.map(x=>x.name),['Maçã','Pera']);
 assert.match(r.meals[0].notes.map(x=>x.text).join(),/Alternativa somente/);
 assert.match(r.meals[1].notes[0].text,/Ajustar o preparo/);
 assert.ok(r.notes.some(n=>n.page===3&&n.text.includes('Texto complementar')));
 assert.ok(r.notes.some(n=>n.page===4&&n.text.includes('referência')));
 assert.ok(r.notes.some(n=>n.page===5&&n.text.includes('Misturar.')));
});

test('substituição ambígua continua como observação e nunca vira ingrediente principal',()=>{
 const {meals}=parseDiet([['18:00 - Jantar','Carne     100g','• Opções de substituição para Carne:','Frango ou peixe - 150g','Observações:','Preparar conforme a orientação.']]);
 assert.deepEqual(meals[0].ingredients.map(x=>x.name),['Carne']);
 assert.equal(meals[0].ingredients[0].options.length,0);
 assert.match(meals[0].notes.map(x=>x.text).join(),/Frango ou peixe/);
});
test('faz a lista somente dos dias escolhidos, com uma alternativa e quantidades compatíveis',()=>{
 const r=parseDiet(synthetic);
 const meals=r.meals.map((m,i)=>({...m,id:'m-'+i}));
 meals[0].ingredients[0].choice=0;
 meals[1].ingredients.push({name:'Arroz cru',amount:40,unit:'g'},{name:'Salada',amount:null,unit:'',needsReview:true});
 const f=normalizeFood({meals,plan:[{meal:'m-0',day:'2026-12-07'},{meal:'m-0',day:'2026-12-09'},{meal:'m-1',day:'2026-12-08'},{meal:'m-0',day:'2026-12-14'}]});
 const list=weekShopping(f,'2026-12-07');
 assert.equal(list.items.find(x=>x.name==='Maçã').amount,200);
 assert.equal(list.items.some(x=>/Banana|Pera|Água/.test(x.name)),false);
 assert.equal(list.items.find(x=>x.name==='Arroz cozido').amount,100);
 assert.equal(list.items.find(x=>x.name==='Arroz cru').amount,40);
 assert.equal(list.unresolved[0].name,'Salada');
});
test('não adivinha ao encontrar duas escolhas na mesma linha e não joga notas na lista',()=>{
 const r=parseDiet([['08:00 - Café da manhã','Café ou chá     100ml','Observações:','Fruta de exemplo - 20g']]);
 const f=normalizeFood({meals:[{...r.meals[0],id:'a'}],plan:[{meal:'a',day:'2026-12-07'}]});
 assert.equal(weekShopping(f,'2026-12-07').items.length,0);
 assert.equal(weekShopping(f,'2026-12-07').unresolved.length,1);
});
test('junta trechos de uma linha sem perder a coluna de quantidade',()=>{
 const m=(str,x,y,width=20)=>({str,width,transform:[10,0,0,10,x,y]});
 assert.deepEqual(textLines([m('100g',145,90),m('Arroz',12,90,30),m('12:00 - Almoço',12,120)]),['12:00 - Almoço','Arroz   100g']);
});
test('observações são escapadas no HTML e são preservadas no armazenamento local v4',async()=>{
 const mem=new Map(),storage={getItem:k=>mem.get(k)??null,setItem:(k,v)=>mem.set(k,v)};
 const base=openStore(storage).data;storage.setItem(KEY,JSON.stringify({...base,version:3,food:undefined}));
 const updated=openStore(storage);assert(await updated.migrateLegacy());
 const next=structuredClone(updated.data); const notes=[{page:1,text:'Atenção: <script>fictício</script>'}];
 next.food={meals:[{id:'a',title:'Lanche',ingredients:[],notes}],notes,plan:[],list:null};
 assert(await updated.saveLocked(next));
 const saved=openStore(storage).data.food;
 assert.equal(saved.meals[0].notes[0].text,notes[0].text);
 assert.match(planner(saved,'2026-12-07'),/&lt;script&gt;/);
 assert.doesNotMatch(importReview({...saved,pages:1}),/<script>/);
});
