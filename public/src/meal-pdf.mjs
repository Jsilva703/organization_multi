import {parseDiet} from './meals.mjs';
const sizeLimit=10*1024*1024;
const pageLimit=30;
export function textLines(items){
 const rows=[], byBaseline=new Map();
 for(const item of items){
  if(typeof item.str!=='string'||!item.str.trim()||!Array.isArray(item.transform))continue;
  const [,,,font,x,y]=item.transform;
  if(!Number.isFinite(x)||!Number.isFinite(y))continue;
  let nearest;
  const bucket=Math.round(y);
  for(const b of [bucket,bucket-1,bucket+1]){
   if(byBaseline.has(b)){nearest=byBaseline.get(b);break;}
  }
  if(!nearest){nearest={y,parts:[]};rows.push(nearest);byBaseline.set(bucket,nearest);}
  nearest.parts.push({x,end:x+(item.width??0),str:item.str.trim(),font:Math.abs(font)||10});
 }
 return rows.sort((a,b)=>b.y-a.y).map(r=>{
  let end=null;
  return r.parts.sort((a,b)=>a.x-b.x).map(p=>{
   const gap=end===null?'':p.x-end>Math.max(p.font*1.1,10)?'   ':' ';
   end=Math.max(end??p.end,p.end);
   return gap+p.str;
  }).join('').trim();
 }).filter(Boolean);
}
export async function readMealPdf(file,{onProgress=()=>{}}={}){
 if(!file||!file.size)throw new Error('Selecione um arquivo PDF.');
 if(file.size>sizeLimit)throw new Error('Use um PDF de até 10 MB.');
 const data=new Uint8Array(await file.arrayBuffer());
 if(!new TextDecoder().decode(data.subarray(0,1024)).includes('%PDF-'))throw new Error('Este arquivo não parece ser um PDF.');
 const lib=await import('./vendor/pdf.mjs');
 lib.GlobalWorkerOptions.workerSrc=new URL('./vendor/pdf.worker.mjs',import.meta.url).href;
 const loading=lib.getDocument({data,isEvalSupported:false,useWasm:false,useSystemFonts:false,disableFontFace:true,isOffscreenCanvasSupported:false});
 let locked=false;
 loading.onPassword=()=>{locked=true;void loading.destroy().catch(()=>{});};
 try{
  const doc=await loading.promise, pages=[];
  if(doc.numPages>pageLimit)throw new Error('Use um PDF de até 30 páginas.');
  let numChars=0;
  for(let i=1;i<=doc.numPages;i++){
   const p=await doc.getPage(i);
   try{const rows=textLines((await p.getTextContent()).items);numChars+=rows.reduce((n,x)=>n+x.length,0);
    if(numChars>180000)throw new Error('Este PDF tem texto demais para esta importação.');
    pages.push(rows);
   }finally{p.cleanup();}
   onProgress(i,doc.numPages);
  }
  if(!numChars)throw new Error('Não encontrei texto selecionável. Se for um PDF escaneado, cadastre as refeições manualmente.');
  const parsed=parseDiet(pages);
  if(!parsed.meals.length)throw new Error('Encontrei texto, mas não reconheci os títulos das refeições. Você pode cadastrar as refeições manualmente.');
  const visibleNotes=parsed.notes.length+parsed.meals.reduce((n,m)=>n+m.notes.length,0);
  if(parsed.meals.length>120||parsed.notes.length>100||parsed.meals.some(m=>m.ingredients.length>80||m.notes.length>30||m.notes.some(n=>n.text.length>16000))||parsed.notes.some(n=>n.text.length>16000))throw new Error('O conteúdo passa do limite de uma importação. Divida o PDF e tente novamente.');
  return {...parsed,pages:pages.length,visibleNotes};
 }catch(e){
  if(locked||e?.name==='PasswordException')throw new Error('O PDF está protegido por senha. Abra e salve uma cópia sem senha para importar.');
  if(e?.name==='InvalidPDFException')throw new Error('Não consegui abrir o PDF. Tente salvar uma nova cópia no iPhone.');
  throw e;
 }finally{if(!locked)await loading.destroy().catch(()=>{});}
}
