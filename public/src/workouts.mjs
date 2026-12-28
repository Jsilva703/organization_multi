import {validDate} from './domain.mjs';
const clear=(v,n)=>typeof v==='string'?v.trim().slice(0,n):'';
const key=(x)=>typeof x==='string'&&/^[a-z0-9-]{1,80}$/i.test(x)&&!['constructor','__proto__','prototype'].includes(x);
const many=(x,n)=>Array.isArray(x)?x.slice(0,n):[];
const collapse=s=>s.trim().replace(/\s+/gu,' ');
const lo=s=>s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
const PAGE_LIMIT=30;
export const WORKOUT_LIMIT=60;
export const EXERCISE_LIMIT=100;
const when=x=>Number.isInteger(x)&&x>=1&&x<=PAGE_LIMIT?x:null;
export const emptyWorkout=()=>({routine:[],sessions:[]});

export function safeExerciseUrl(raw){
 if(typeof raw!=='string'||raw.length>2048||!/^https:\/\//i.test(raw)||/[\u0000-\u0020\u007f]/u.test(raw))return '';
 try{
  const u=new URL(raw);
  return u.protocol==='https:'&&u.hostname&&!u.username&&!u.password?u.href:'';
 }catch{return '';}
}
function safeLinks(v){
 const byUrl=new Set();
 return many(v,24).flatMap(x=>{
  const url=safeExerciseUrl(x?.url);if(!url||byUrl.has(url))return [];
  byUrl.add(url);return [{url,label:clear(x.label,180)||'Abrir link do exercício'}];
 });
}
function sanitizeSet(x){
 return {reps:clear(x?.reps,55),load:clear(x?.load,100),rest:clear(x?.rest,55)};
}
export function normalizeWorkouts(v){
 const used=new Set();
 const routine=many(v?.routine,WORKOUT_LIMIT).flatMap(r=>{
  const title=clear(r?.title,145);if(!key(r?.id)||!title||used.has(r.id))return [];
  used.add(r.id);
  const ids=new Set();
  const exercises=many(r.exercises,EXERCISE_LIMIT).flatMap(e=>{
   const name=clear(e?.name,200);if(!key(e?.id)||!name||ids.has(e.id))return [];
   ids.add(e.id);return [{id:e.id,name,sets:many(e.sets,30).map(sanitizeSet).filter(s=>s.reps),details:clear(e.details,6000),links:safeLinks(e.links)}];
  });
  if(!exercises.length)return [];
  return [{id:r.id,title,page:when(r.page),notes:clear(r.notes,8000),links:safeLinks(r.links),exercises}];
 });
 const keys=new Set();
 const sessions=many(v?.sessions,600).flatMap(s=>{
  if(!validDate(s?.day))return [];
  const training=routine.find(r=>r.id===s.routine);const k=s.routine+'@'+s.day;
  if(!training||keys.has(k))return [];
  keys.add(k);
  const allowed=new Set(training.exercises.map(e=>e.id));
  const completed=[...new Set(many(s.completed,EXERCISE_LIMIT).filter(id=>allowed.has(id)))];
  const partial={};
  for(const ex of training.exercises){
   const rows=s.partial?.[ex.id];
   if(!Array.isArray(rows)||completed.includes(ex.id))continue;
   const limit=setRows(ex).length;
   const indices=[...new Set(rows.slice(0,limit).filter(i=>Number.isInteger(i)&&i>=0&&i<limit))];
   if(indices.length)partial[ex.id]=indices;
  }
  const hasPartial=Object.keys(partial).length>0;
  return completed.length||hasPartial?[{routine:training.id,day:s.day,completed,...(hasPartial?{partial}:{})}]:[];
 });
 return {routine,sessions};
}

const head=/^(\d{1,2})[.)]\s*(\p{L}.*)$/u;
const setLine=/^\d{1,2}\s*[×x]\s*\d/iu;
const calendarTitle=/^(?:treino\s+[\p{L}\d]|segunda|ter[cç]a|quarta|quinta|sexta|s[aá]bado|domingo)(?:\b|\s|[–—-])/iu;
const printedUrl=/https?:\/\/[^\s<>"]+/giu;
const titleLabel=/^\s*(?:\d+\.\s*)?(?:(?:ver|abrir|assistir|buscar|bi-set)\s+)?v[ií]deo(?:\s*:|\s|$)/iu;
const noteStart=/^(?:observa[cç][aã]o|observa[cç][oõ]es|importante|orienta[cç][aã]o|aviso)\s*:/iu;
const tableHeaders=/^(?:s[eé]ries?\s*[×x]\s*rep|s[eé]ries?\s+rep|cargas?\s*\(kg\))/iu;

function segmentSets(row,left){ 
 const parts=row.parts.filter(x=>x.x<left);
 const first=parts[0];
 if(!first||!setLine.test(first.str))return null;
 const last=parts.at(-1),rest=parts.length>1&&/^\d+\s*(?:s|seg|min)\.?$/iu.test(last.str)?last.str:'';
 const load=parts.slice(1,rest?-1:undefined).map(x=>x.str).join(' ');
 return {reps:first.str,load,rest};
}
function annotateLink(pdfLink,rows){
 const url=safeExerciseUrl(pdfLink.url);
 const rect=pdfLink.rect;
 if(!url||!Array.isArray(rect)||rect.length!==4||!rect.every(Number.isFinite))return null;
 const [x1,y1,x2,y2]=rect,y=(y1+y2)/2;
 const aligned=rows.filter(row=>row.y>=Math.min(y1,y2)-3&&row.y<=Math.max(y1,y2)+3)
  .sort((a,b)=>Math.abs(a.y-y)-Math.abs(b.y-y));
 let label='';
 for(const row of aligned){
   label=collapse(row.parts.filter(p=>p.end>Math.min(x1,x2)+1&&p.x<Math.max(x1,x2)-1).map(z=>z.str).join(' '));
   if(label)break;
 }
 return {url,label:label||'Abrir link do exercício',y};
}
function cleanDetail(row,exercise){
 const raw=row.parts
  .filter(p=>!titleLabel.test(p.str)&&!/^https?:\/\//iu.test(p.str))
  .map(p=>p.str).join('  ').trim();
 if(!raw||tableHeaders.test(raw)||/^\d+\s*\/\s*\d+$/u.test(raw)||raw===exercise.name)return '';
 return raw;
}

export function parseWorkoutPdf(pages,makeId){
 const routine=[],unread=[];
 for(const {page,rows,links,box} of pages){
  const x0=box[0],width=box[2]-x0, left=x0+width*.53;
  let sequence=0;
  const anchors=rows.flatMap((row,index)=>{
   const parts=row.parts.filter(p=>p.x<left);
   if(!parts.length||parts[0].x>x0+width*.34)return [];
   const m=collapse(parts.map(p=>p.str).join(' ')).match(head);
   if(!m||Number(m[1])!==sequence+1)return [];
   sequence=Number(m[1]);return [{row,index,name:m[2]}];
  });
  if(!anchors.length){unread.push(page);continue;}
  const header=rows.slice(0,anchors[0].index).map(r=>collapse(r.text));
  const title=header.find(s=>s.length<=145&&calendarTitle.test(s))||'Treino · página '+page;
  const notes=[],exercises=[], external=links.map(l=>annotateLink(l,rows)).filter(Boolean);
  let footer=false;
  const matched=new Set();
  for(const [idx,anchor] of anchors.entries()){
   const next=anchors[idx+1], bound=next?.row.y??(box[1]-1);
   const owned=external.filter(link=>link.y<=anchor.row.y+5&&link.y>bound+5);
   owned.forEach(link=>matched.add(link));
   const ex={id:makeId(),name:anchor.name,sets:[],details:'',links:[...owned]};
   const body=[];
   for(const row of rows.slice(anchor.index+1,next?.index)){
    for(const p of row.parts)for(const url of p.str.match(printedUrl)??[]){
      const verified=safeExerciseUrl(url.replace(/[),.;]+$/u,''));
      if(verified)ex.links.push({url:verified,label:'Link da ficha'});
    }
    const set=segmentSets(row,left);
    if(set){
     ex.sets.push(set);
     const aside=cleanDetail({parts:row.parts.filter(x=>x.x>=left)},ex);
     if(aside)body.push(aside);
     continue;
    }
    const text=cleanDetail(row,ex);
    if(!text)continue;
    if(!next&&noteStart.test(text))footer=true;
    (footer?notes:body).push(text);
   }
   ex.details=body.join('\n');
   ex.links=safeLinks(ex.links);
   exercises.push(ex);
  }
  const extra=external.filter(link=>!matched.has(link));
  routine.push({id:makeId(),title,page,notes:notes.join('\n'),exercises,links:safeLinks(extra)});
 }
 return {routine,unread};
}

export function setRows(exercise){
 const rows=exercise.sets.flatMap(set=>{
  const m=set.reps.match(/^(\d{1,2})\s*[×x]\s*(.+)$/iu);
  if(!m||Number(m[1])<1||Number(m[1])>30)return [set];
  return Array.from({length:Number(m[1])},()=>({...set,reps:m[2]}));
 });
 return rows.length?rows:[{reps:'—',load:'',rest:''}];
}
export function restSeconds(value){
 const match=value?.trim().match(/^(\d+)\s*(s|seg|min)\.?$/i);
 return match?Number(match[1])*(match[2].toLowerCase()==='min'?60:1):0;
}
export function recordSet(workouts,routine,exercise,day,on,index){
 const count=setRows(exercise).length;
 if(index!==undefined&&(!Number.isInteger(index)||index<0||index>=count))return false;
 let session=workouts.sessions.find(x=>x.routine===routine.id&&x.day===day);
 if(!session){
  session={routine:routine.id,day,completed:[]};
  workouts.sessions.push(session);
 }
 const done=new Set(session.completed),id=exercise.id;
 session.partial??={};
 if(index!==undefined){
  const indices=done.has(id)?Array.from({length:count},(_,i)=>i):session.partial[id]||[];
  const checked=new Set(indices);
  if(on)checked.add(index);else checked.delete(index);
  on=checked.size===count;
  if(checked.size&&!on)session.partial[id]=[...checked];else delete session.partial[id];
 }else delete session.partial[id];
 if(on)done.add(id);else done.delete(id);
 session.completed=[...done];
 workouts.sessions=workouts.sessions.filter(x=>x.completed.length||Object.keys(x.partial||{}).length).slice(-600);
 return true;
}
