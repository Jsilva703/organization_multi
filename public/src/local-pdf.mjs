// Read bytes locally; only same-origin worker assets are loaded.
const sizeLimit=10*1024*1024,pageLimit=30;
export function textRows(items){
 const rows=[], byBaseline=new Map();
 for(const item of items){
  if(typeof item.str!=='string'||!item.str.trim()||!Array.isArray(item.transform))continue;
  const [,,,font,x,y]=item.transform;
  if(!Number.isFinite(x)||!Number.isFinite(y))continue;
  let row;
  const bucket=Math.round(y);
  for(const i of [bucket,bucket-1,bucket+1]){
   if(byBaseline.has(i)){row=byBaseline.get(i);break;}
  }
  if(!row){row={y,parts:[]};rows.push(row);byBaseline.set(bucket,row);}
  row.parts.push({x,end:x+(item.width??0),str:item.str.trim(),font:Math.abs(font)||10});
 }
 return rows.sort((a,b)=>b.y-a.y).map(r=>{
  let end=null; r.parts.sort((a,b)=>a.x-b.x);
  r.text=r.parts.map(p=>{
   const gap=end===null?'':p.x-end>Math.max(p.font*1.1,10)?'   ':' ';
   end=Math.max(end??p.end,p.end);
   return gap+p.str;
  }).join('').trim();
  return r;
 }).filter(r=>r.text);
}

export async function readLocalPdf(file,{onProgress=()=>{},readLinks=false}={}){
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
  const doc=await loading.promise,pages=[];
  if(doc.numPages>pageLimit)throw new Error('Use um PDF de até 30 páginas.');
  let numChars=0;
  for(let i=1;i<=doc.numPages;i++){
   const p=await doc.getPage(i);
   try{
    const rows=textRows((await p.getTextContent()).items);numChars+=rows.reduce((n,x)=>n+x.text.length,0);
    if(numChars>180000)throw new Error('Este PDF tem texto demais para esta importação.');
    const links=readLinks?(await p.getAnnotations({intent:'display'})).filter(a=>a.subtype==='Link'&&a.url)
      .map(a=>({url:a.url,rect:a.rect})):[];
    if(links.length>220)throw new Error('O PDF tem links demais em uma página para esta importação.');
    pages.push({rows,links,box:p.view,page:i});
   }finally{p.cleanup();}
   onProgress(i,doc.numPages);
  }
  if(!numChars)throw new Error('Não encontrei texto selecionável. PDFs escaneados não são suportados nesta versão.');
  return pages;
 }catch(e){
  if(locked||e?.name==='PasswordException')throw new Error('O PDF está protegido por senha. Abra e salve uma cópia sem senha para importar.');
  if(e?.name==='InvalidPDFException')throw new Error('Não consegui abrir o PDF. Tente salvar uma nova cópia no iPhone.');
  throw e;
 }finally{if(!locked)await loading.destroy().catch(()=>{});}
}
