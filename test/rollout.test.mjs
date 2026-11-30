import test from 'node:test';
import assert from 'node:assert/strict';
import {openStore,KEY,VERSION} from '../public/src/storage.mjs';
import {openStore as preOrganizer} from '../scripts/test-fixtures/pre-organizer-storage.mjs';
const date='2026-11-30';
const legacy={version:1,groups:[],items:[{id:'rotina',title:'Rotina de teste',type:'ritual',group:'pessoal',date,time:'',repeat:'daily',steps:['Passo 1','Passo 2']}],inbox:[{id:'captura',text:'Ideia',createdAt:1}],priorities:{[date]:['rotina']},rituals:{['rotina@'+date]:[0]},cycle:{dates:[]},prefs:{name:'Nome'},notes:[]};
const mem=(v=null)=>({v,getItem(key){assert.equal(key,KEY);return this.v;},setItem(key,text){assert.equal(key,KEY);this.v=text;}});
test('a migração conserva os dados novos salvos em v1 e bloqueia a aba antiga após refresh',async()=>{
 const storage=mem(JSON.stringify(legacy)),old=preOrganizer(storage),current=openStore(storage);
 assert.equal(old.data.inbox,undefined);
 assert.equal(await current.migrateLegacy(),true);
 assert.equal(JSON.parse(storage.v).version,VERSION);
 assert.equal(old.refresh(),false);
 assert.equal(await old.saveLocked({...old.data,prefs:{name:'Outro nome'}}),false);
 const lateOld=preOrganizer(storage);assert.equal(lateOld.readError,true);
 assert.equal(lateOld.save(lateOld.data),false);
 const reread=openStore(storage);assert.equal(reread.data.inbox[0].id,'captura');
 assert.deepEqual(reread.data.items[0].steps,['Passo 1','Passo 2']);assert.deepEqual(reread.data.rituals['rotina@'+date],[0]);
 assert.deepEqual(reread.data.priorities[date],['rotina']);assert.equal(reread.data.prefs.name,'Nome');
});
test('dois leitores atuais preservam edição feita antes de migração e não tocam em dados inválidos',async()=>{
 const storage=mem(JSON.stringify(legacy)),a=openStore(storage),b=openStore(storage);
 assert.ok(await b.saveLocked({...b.data,prefs:{name:'Nome editado'}}));
 const newerRaw=storage.v;assert.ok(await a.migrateLegacy());assert.equal(storage.v,newerRaw);
 assert.equal(a.data.prefs.name,'Nome editado');
 const invalid=mem('{"version":99}'),bad=openStore(invalid);
 assert.equal(await bad.migrateLegacy(),false);assert.equal(invalid.v,'{"version":99}');
 const empty=mem();assert.equal(await openStore(empty).migrateLegacy(),true);assert.equal(empty.v,null);
});
test('falha ao gravar migração preserva os dados legados e permite tentar novamente',async()=>{
 const raw=JSON.stringify(legacy),storage=mem(raw);const set=storage.setItem;storage.setItem=()=>{throw Error('quota')};
 const current=openStore(storage);assert.equal(await current.migrateLegacy(),false);
 assert.equal(storage.v,raw);assert.equal(current.data.inbox.length,1);
 storage.setItem=set;assert.equal(await current.migrateLegacy(),true);assert.equal(JSON.parse(storage.v).version,VERSION);
});
