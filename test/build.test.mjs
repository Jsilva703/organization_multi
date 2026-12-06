import {mkdtemp,cp,readFile,rm} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {tmpdir} from 'node:os';
import {resolve} from 'node:path';
import {runInNewContext} from 'node:vm';
import assert from 'node:assert/strict';
import test from 'node:test';
test('pacote de instalação inclui ícones e abre a interface a partir do cache offline',async()=>{
 const root=await mkdtemp(resolve(tmpdir(),'ritmo-qa-'));
 try {
  await Promise.all(['public','scripts'].map(d=>cp(fileURLToPath(new URL('../'+d,import.meta.url)),resolve(root,d),{recursive:true})));
  await cp(fileURLToPath(new URL('../node_modules/pdfjs-dist',import.meta.url)),resolve(root,'node_modules','pdfjs-dist'),{recursive:true});
  execFileSync(process.execPath,['scripts/build.mjs'],{cwd:root});
  const get=p=>readFile(resolve(root,'dist',p));
  const manifest=JSON.parse(await get('manifest.webmanifest'));
  assert.equal(manifest.display,'standalone');
  for(const i of manifest.icons){
   const png=await get(i.src);
   assert.equal(png.subarray(1,4).toString(),'PNG');
   assert.equal(png.readUInt32BE(16),Number(i.sizes.split('x')[0]));
  }
  const handlers={},files=new Map();
  const cache={
   async addAll(paths){for(const p of paths) files.set(p,await get(p));},
   async match(p){return files.get(typeof p==='string'?p:'.'+new URL(p.url).pathname);}
  };
  runInNewContext((await get('sw.js')).toString(),{URL,
   self:{location:{origin:'https://ritmo.example'},registration:{scope:'https://ritmo.example/'},addEventListener:(name,fn)=>{handlers[name]=fn;}},
   caches:{open:async()=>cache},fetch:async()=>{throw Error('offline');}
  });
  let pending;handlers.install({waitUntil:p=>{pending=p;}});await pending;
  for(const p of ['./index.html','./assets/app-180.png','./manifest.webmanifest']) assert(files.has(p));
 const html=(await get('index.html')).toString();
 const style=html.match(/href="(\.\/styles\.[a-f0-9]+\.css)"/)?.[1];
 const script=html.match(/src="(\.\/release\/[a-f0-9]+\/src\/app\.mjs)"/)?.[1];
 assert(files.has(style)&&files.has(script));
 const pdfModule=script.replace(/app\.mjs$/,'vendor/pdf.mjs');
 const worker=script.replace(/app\.mjs$/,'vendor/pdf.worker.mjs');
 assert((await get(pdfModule)).byteLength>0&& (await get(worker)).byteLength>0);
 assert(!files.has(pdfModule)&&!files.has(worker));

  handlers.fetch({request:{url:'https://ritmo.example/',method:'GET',mode:'navigate'},respondWith:p=>{pending=p;}});
  assert.match((await pending).toString(),/<title>Ritmo/);
  assert(![...files.keys()].some(s=>s.includes('localStorage')));
 } finally {await rm(root,{recursive:true,force:true});}
});
