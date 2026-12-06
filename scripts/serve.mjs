import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,sep,extname} from 'node:path';
import {fileURLToPath} from 'node:url';
const root = resolve(fileURLToPath(new URL('../'+(process.env.RITMO_SERVE_DIST==='1'?'dist':'public'),import.meta.url)));
const port = Number(process.env.PORT || (process.argv.includes('--port') ? process.argv[process.argv.indexOf('--port')+1] : 4173));
const types = {'.html':'text/html; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.webmanifest':'application/manifest+json','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2'};
const config=JSON.parse(await readFile(new URL('../vercel.json',import.meta.url),'utf8'));
const headers=Object.fromEntries(config.headers[0].headers.map(h=>[h.key,h.value]));
createServer(async (req,res)=>{
  try {
    const path = decodeURIComponent(new URL(req.url,'http://localhost').pathname);
    const file = resolve(root,'.'+(path==='/'?'/index.html':path));
    if(!file.startsWith(root+sep)) {res.writeHead(403).end();return;}
    const pdfAssets=new Set(['/src/vendor/pdf.mjs','/src/vendor/pdf.worker.mjs']);
    const direct=process.env.RITMO_SERVE_DIST!=='1'&&pdfAssets.has(path)
      ?fileURLToPath(new URL('../node_modules/pdfjs-dist/legacy/build/'+path.split('/').at(-1),import.meta.url))
      :file;
    const body=await readFile(direct);
    res.writeHead(200,{...headers,'Content-Type':types[extname(file)]||'application/octet-stream','Cache-Control':'no-cache'}).end(body);
  } catch {res.writeHead(404).end('Não encontrado');}
}).listen(port,'0.0.0.0',()=>console.log('Ritmo em http://localhost:'+port));
