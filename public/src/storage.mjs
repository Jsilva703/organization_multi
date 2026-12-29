import {normalizePlans} from './rapunzel.mjs';
import {emptyWellness,normalizeWellness} from './wellness.mjs';
import {BUCKETS,DEFAULT_MODELS} from './organize.mjs';
import {emptyFood,normalizeFood} from './meals.mjs';
import {emptyWorkout,normalizeWorkouts} from './workouts.mjs';
import {normalizeLink} from './note-links.mjs';
import {DEFAULT_GROUPS,HAIR,REPEATS,TYPES,validDate,validTime,normalizeWeekdays,occurs,validCycleEnd} from './domain.mjs';
// Keep the key: the old reader rejects the new schema version and its stale
// write comparison then prevents it from replacing the stored organizer.
export const KEY='ritmo.organizador.v1';
export const VERSION=7;
const LEGACY_VERSIONS=[1,2,3,4,5,6];
const fresh=()=>({version:VERSION, groups:DEFAULT_GROUPS.map(g=>({...g})), items:[], completed:{},inbox:[],priorities:{},rituals:{},models:DEFAULT_MODELS.map(m=>({...m,steps:[...m.steps]})),reviewed:[],notes:[],prefs:{name:'',showQuote:true},cycle:{dates:[],ends:{},reminder:null},food:emptyFood(),workouts:emptyWorkout(),wellness:emptyWellness(),rapunzel:[]});
const record=o=>o&&typeof o==='object'&&!Array.isArray(o);
const bounded=(x,n)=>typeof x==='string'&&x.trim().length>0&&x.length<=n;
const idOkay=x=>typeof x==='string'&&/^[a-z0-9-]{1,80}$/i.test(x)&&!['constructor','prototype','__proto__'].includes(x);
const list=(x,max)=>Array.isArray(x)?x.slice(0,max):[];
const stepsOf=x=>list(x,20).filter(s=>bounded(s,100)).map(s=>s.trim());
export function normalize(value){
  if(!record(value)||![...LEGACY_VERSIONS,VERSION].includes(value.version)) throw new Error('Versão inválida');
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
      group:known.has(i.group)?i.group:'pessoal',stage:i.group==='cuidado'&&HAIR.some(s=>s.id===i.stage)?i.stage:'',
      bucket:i.repeat==='once'&&Object.hasOwn(BUCKETS,i.bucket)?i.bucket:'',
      skips:i.repeat==='once'?[]:[...new Set(list(i.skips,3650).filter(validDate))],
      origin:i.repeat==='once'&&idOkay(i.origin?.id)&&i.origin.id!==i.id&&validDate(i.origin.date)?{id:i.origin.id,date:i.origin.date}:null,
      ...(idOkay(i.workout)?{workout:i.workout}:{}),steps:stepsOf(i.steps)});
  }
  const completed=Object.fromEntries(items.flatMap(i=>{
    const dates=record(value.completed)&&Object.hasOwn(value.completed,i.id)?value.completed[i.id]:null;
    return Array.isArray(dates)?[[i.id,[...new Set(dates.filter(validDate))].slice(-3650)]]:[];
  }));
  const raw=record(value.cycle)?value.cycle:{}; const r=raw.reminder;
  const dates=Array.isArray(raw.dates)?[...new Set(raw.dates.filter(validDate))].sort().slice(-300):[];
  const rawEnds=record(raw.ends)?raw.ends:{};
  const ends=Object.fromEntries(dates.flatMap(date=>{
    const end=Object.hasOwn(rawEnds,date)?rawEnds[date]:null;
    return validCycleEnd(date,end,'9999-12-31')?[[date,end]]:[];
  }));
  const reminder=record(r)&&validDate(r.date)&&validTime(r.time)?{date:r.date,time:r.time}:null;
  const prefs={name:typeof value.prefs?.name==='string'?value.prefs.name.trim().slice(0,36):'',showQuote:value.prefs?.showQuote!==false};
  const byId=new Map(items.map(i=>[i.id,i]));
  for(const i of items)if(i.origin&&byId.get(i.origin.id)?.repeat==='once')i.origin=null;
  for(const i of items)if(i.origin&&!byId.has(i.origin.id))i.origin=null;
  const seenCaptures=new Set(),inbox=list(value.inbox,200).flatMap(i=>{
    if(!record(i)||!idOkay(i.id)||seenCaptures.has(i.id)||!bounded(i.text,100))return [];
    seenCaptures.add(i.id);return [{id:i.id,text:i.text.trim(),createdAt:Number.isFinite(i.createdAt)?i.createdAt:0}];
  });
  const names=new Set(),models=list(value.models??DEFAULT_MODELS,60).flatMap(m=>{
    if(!record(m)||!idOkay(m.id)||names.has(m.id)||!bounded(m.title,100)||!stepsOf(m.steps).length)return [];
    names.add(m.id);return [{id:m.id,title:m.title.trim(),steps:stepsOf(m.steps),group:known.has(m.group)?m.group:'pessoal'}];
  });
  const priorities=Object.fromEntries(Object.entries(record(value.priorities)?value.priorities:{}).slice(-366).flatMap(([day,ids])=>{
    if(!validDate(day))return [];const available=[...new Set(list(ids,3))].filter(id=>byId.has(id)&&occurs(byId.get(id),day));
    return available.length?[[day,available]]:[];
  }));
  const rituals=Object.fromEntries(Object.entries(record(value.rituals)?value.rituals:{}).slice(-3650).flatMap(([key,steps])=>{
    const [id,day,extra]=key.split('@'),item=byId.get(id);
    if(extra!==undefined||!item?.steps.length||!validDate(day)||!(occurs(item,day)||item.bucket&&item.date===day))return [];
    const checked=[...new Set(list(steps,20).filter(n=>Number.isInteger(n)&&n>=0&&n<item.steps.length))];
    return checked.length?[[key,checked]]:[];
  }));
  const reviewed=[...new Set((Array.isArray(value.reviewed)?value.reviewed.slice(-366):[]).filter(validDate))];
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
  return {version:VERSION,groups,items,completed,inbox,priorities,rituals,models,reviewed,notes,prefs,cycle:{dates,ends,reminder},food:normalizeFood(value.food),workouts:normalizeWorkouts(value.workouts),wellness:normalizeWellness(value.wellness),rapunzel:normalizePlans(value.rapunzel)};
}
export function openStore(storage,locks=globalThis.navigator?.locks) {
  let data=fresh(),readError=false,raw=null,lastError='';
  try{raw=storage.getItem(KEY);if(raw!==null)data=normalize(JSON.parse(raw));}
  catch{readError=true;}
  const withLock=async fn=>locks?await locks.request(KEY,{mode:'exclusive'},fn):fn();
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
        const clean=normalize(next);
        // Preserve legacy history verbatim, but reject newly supplied future ends.
        for(const [start,end] of Object.entries(clean.cycle.ends)){
          if(end!==data.cycle.ends[start]&&!validCycleEnd(start,end)){lastError='cycle';return false;}
        }
        const serialized=JSON.stringify(clean);
        storage.setItem(KEY,serialized);data=clean;raw=serialized;lastError='';return true;
      }catch{lastError='storage';return false;}
    },
    async migrateLegacy(){
      try{
        return await withLock(()=>{
          // Re-read inside the lock so opening a tab cannot overwrite a concurrent save.
          if(!api.refresh())return false;
          // V5 and V6 already check for stale writes. Upgrade only on the first successful edit.
          if(raw===null||[5,6,VERSION].includes(JSON.parse(raw).version))return true;
          return api.save(data);
        });
      }catch{lastError='storage';return false;}
    },
    async saveLocked(next){
      try{
        return await withLock(()=>api.save(next));
      }catch{lastError='storage';return false;}
    }
  };
  return api;
}
