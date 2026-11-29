import {DEFAULT_GROUPS,HAIR,REPEATS,TYPES,validDate,validTime} from './domain.mjs';
const KEY='ritmo.organizador.v1';
const fresh=()=>({version:1, groups:DEFAULT_GROUPS.map(g=>({...g})), items:[], completed:{},cycle:{dates:[],reminder:null}});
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
    items.push({id:i.id,title:i.title,date:i.date,time:i.time,repeat:i.repeat,type:i.type,
      group:known.has(i.group)?i.group:'pessoal',stage:i.group==='cuidado'&&HAIR.some(s=>s.id===i.stage)?i.stage:''});
  }
  const completed=Object.fromEntries(items.flatMap(i=>{
    const dates=record(value.completed)&&Object.hasOwn(value.completed,i.id)?value.completed[i.id]:null;
    return Array.isArray(dates)?[[i.id,[...new Set(dates.filter(validDate))].slice(-3650)]]:[];
  }));
  const raw=record(value.cycle)?value.cycle:{}; const r=raw.reminder;
  const dates=Array.isArray(raw.dates)?[...new Set(raw.dates.filter(validDate))].sort().slice(-300):[];
  const reminder=record(r)&&validDate(r.date)&&validTime(r.time)?{date:r.date,time:r.time}:null;
  return {version:1,groups,items,completed,cycle:{dates,reminder}};
}
export function openStore(storage) {
  let data=fresh(),readError=false;
  try{const json=storage.getItem(KEY);if(json!==null)data=normalize(JSON.parse(json));}
  catch{readError=true;}
  return {
    get data(){return data},get readError(){return readError},
    // Once a read fails, never silently overwrite the user's saved data.
    save(next){
      if(readError)return false;
      try{const clean=normalize(next);storage.setItem(KEY,JSON.stringify(clean));data=clean;return true;}
      catch{return false;}
    }
  };
}
