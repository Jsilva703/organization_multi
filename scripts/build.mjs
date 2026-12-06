import {cp,mkdir,readdir,readFile,rename,rm,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const here=new URL('../',import.meta.url),out=new URL('dist/',here);
await rm(out,{recursive:true,force:true});
await cp(new URL('public/',here),out,{recursive:true});
const pdfAssets=['pdf.mjs','pdf.worker.mjs'];
const pdfDir=new URL('src/vendor/',out);
await mkdir(pdfDir,{recursive:true});
for(const name of pdfAssets)await cp(new URL('node_modules/pdfjs-dist/legacy/build/'+name,here),new URL(name,pdfDir));
await cp(new URL('node_modules/pdfjs-dist/LICENSE',here),new URL('PDFJS-LICENSE.txt',pdfDir));

async function list(base=''){
 const files=await readdir(new URL(base,out),{withFileTypes:true});
 return (await Promise.all(files.map(f=>f.isDirectory()?list(base+f.name+'/'):base+f.name))).flat();
}
const hash=createHash('sha256');
for(const name of (await list()).sort())hash.update(name).update(await readFile(new URL(name,out)));
const version=hash.digest('hex').slice(0,14),staticDir='release/'+version+'/';
await mkdir(new URL(staticDir,out),{recursive:true});
await rename(new URL('src/',out),new URL('src/',new URL(staticDir,out)));
await rename(new URL('styles.css',out),new URL('styles.'+version+'.css',out));
const index=new URL('index.html',out);
await writeFile(index,(await readFile(index,'utf8')).replace('./src/app.mjs','./'+staticDir+'src/app.mjs').replace('./styles.css','./styles.'+version+'.css'));
const files=(await list()).filter(f=>f!=='sw.js'&&!f.endsWith('.txt')&&!f.includes('/vendor/')).sort();
const sw=new URL('sw.js',out);
await writeFile(sw,(await readFile(sw,'utf8')).replace("'DEV_BUILD'",JSON.stringify(version)).replace("['./index.html']",JSON.stringify(files.map(f=>'./'+f))));
console.log('Ritmo: arquivos estáticos gerados em dist/.');
