import {cp, readdir, readFile, rm, writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
const here = new URL('../', import.meta.url);
const out = new URL('dist/', here);
await rm(out,{recursive:true,force:true});
await cp(new URL('public/',here),out,{recursive:true});
async function list(base = '') {
  const files = await readdir(new URL(base,out),{withFileTypes:true});
  const nested = await Promise.all(files.map(f => f.isDirectory() ? list(base+f.name+'/') : base+f.name));
  return nested.flat();
}
const files = (await list()).filter(f=>f!=='sw.js'&&!f.endsWith('.txt')).sort();
const hash = createHash('sha256');
for (const name of files) hash.update(name).update(await readFile(new URL(name,out)));
const sw = new URL('sw.js',out);
const source = await readFile(sw,'utf8');
await writeFile(sw,source.replace("'DEV_BUILD'",JSON.stringify(hash.digest('hex').slice(0,14))).replace("['./index.html']",JSON.stringify(files.map(f=>'./'+f))));
console.log('Ritmo: arquivos estáticos gerados em dist/.');
