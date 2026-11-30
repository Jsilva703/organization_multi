// Snapshot of the storage reader shipped before organization features, for mixed-version rollout tests.
import {normalizeLink} from '../../public/src/note-links.mjs';
import {DEFAULT_GROUPS,HAIR,REPEATS,TYPES,validDate,validTime,normalizeWeekdays} from '../../public/src/domain.mjs';
export const KEY='ritmo.organizador.v1';
const fresh=()=>({version:1, groups:DEFAULT_GROUPS.map(g=>({...g})), items:[], completed:{},notes:[],prefs:{name:'',showQuote:true},cycle:{dates:[],reminder:null}});
const record=o=>o&&typeof o==='object'&&!Array.isArray(o);
const bounded=(x,n)=>typeof x==='string'&&x.trim().length>0&&x.length<=n;
const idOkay=x=>typeof x==='string'&&/^[a-z0-9-]{1,80}$/i.test(x)&&!['constructor','prototype','__proto__'].includes(x);
export function normalize(value){
  if(!record(value)||value.version!==1) throw new Error('Versão inválida');
  const initial=fresh();
  const known=new Set(initial.groups.map(g=>g.id));const groups=[...initial.groups];
  for(const g of Array.isArray(value.groups)?value.groups:[]){
    if(groups.length>=60)break;
    if(!record(g)||!idOkay(g.id)||known.has(g.id)||!bounded(g.name,45))continue;
    known.add(g.id);groups.push({id:g.id,name:g.name});
  }
  const items=[];const ids=new Set();
  for(const i of Array.isArray(value.items)?value.items:[]){
    if(items.length>=1000)break;
    if(!record(i)||!idOkay(i.id)||ids.has(i.id)||!bounded(i.title,100)||!validDate(i.date)||!(i.time===''||validTime(i.time))||!Object.hasOwn(REPEATS,i.repeat)||!Object.hasOwn(TYPES,i.type))continue;
    ids.add(i.id);
    items.push({id:i.id,title:i.title,date:i.date,time:i.time,endTime:validTime(i.endTime)&&i.time&&i.endTime>i.time?i.endTime:'',repeat:i.repeat,type:i.type,weekdays:i.repeat==='weekdays'?normalizeWeekdays(i.weekdays):[],
      group:known.has(i.group)?i.group:'pessoal',stage:i.group==='cuidado'&&HAIR.some(s=>s.id===i.stage)?i.stage:''});
  }
  const completed=Object.fromEntries(items.flatMap(i=>{
    const dates=record(value.completed)&&Object.hasOwn(value.completed,i.id)?value.completed[i.id]:null;
    return Array.isArray(dates)?[[i.id,[...new Set(dates.filter(validDate))].slice(-3650)]]:[];
  }));
  const raw=record(value.cycle)?value.cycle:{}; const r=raw.reminder;
  const dates=Array.isArray(raw.dates)?[...new Set(raw.dates.filter(validDate))].sort().slice(-300):[];
  const reminder=record(r)&&validDate(r.date)&&validTime(r.time)?{date:r.date,time:r.time}:null;
  const prefs={name:typeof value.prefs?.name==='string'?value.prefs.name.trim().slice(0,36):'',showQuote:value.prefs?.showQuote!==false};
  const byId=new Map(items.map(i=>[i.id,i]));
  const seenNotes=new Set();
  const notes=[];
  for(const n of Array.isArray(value.notes)?value.notes:[]){
    if(notes.length>=200)break;
    if(!record(n)||!idOkay(n.id)||seenNotes.has(n.id))continue;
    const title=typeof n.title==='string'?n.title.trim().slice(0,100):'';
    const body=typeof n.body==='string'?n.body.slice(0,8000):'';
    const seenChecks=new Set();
    const checks=(Array.isArray(n.checks)?n.checks:[]).slice(0,80).flatMap(c=>{
      if(!record(c)||!idOkay(c.id)||seenChecks.has(c.id)||!bounded(c.text,200))return [];
      seenChecks.add(c.id);return [{id:c.id,text:c.text,done:c.done===true}];
    });
    const tag=typeof n.tag==='string'?n.tag.trim().slice(0,36):'';
    if(!title&&!body.trim()&&!checks.length)continue;
    seenNotes.add(n.id);notes.push({id:n.id,title,body,checks,tag,link:normalizeLink(n.link,byId.get(n.link?.activityId)),pinned:n.pinned===true,updatedAt:Number.isFinite(n.updatedAt)&&n.updatedAt>=0?n.updatedAt:0});
  }
  return {version:1,groups,items,completed,notes,prefs,cycle:{dates,reminder}};
}
export function openStore(storage,locks=globalThis.navigator?.locks) {
  let data=fresh(),readError=false,raw=null,lastError='';
  try{raw=storage.getItem(KEY);if(raw!==null)data=normalize(JSON.parse(raw));}
  catch{readError=true;}
  const api={
    get data(){return data},get readError(){return readError},get lastError(){return lastError},
    refresh(){
      if(readError)return false;
      try{
        const latest=storage.getItem(KEY);
        if(latest!==raw){data=latest===null?fresh():normalize(JSON.parse(latest));raw=latest;}
        return true;
      }catch{lastError='storage';return false;}
    },
    save(next){
      if(readError){lastError='storage';return false;}
      try{
        // A stale tab must never silently replace a record written by another tab.
        if(storage.getItem(KEY)!==raw){lastError='stale';return false;}
        const clean=normalize(next),serialized=JSON.stringify(clean);
        storage.setItem(KEY,serialized);data=clean;raw=serialized;lastError='';return true;
      }catch{lastError='storage';return false;}
    },
    async saveLocked(next){
      try{
        return locks?await locks.request(KEY,{mode:'exclusive'},()=>api.save(next)):api.save(next);
      }catch{lastError='storage';return false;}
    }
  };
  return api;
}

