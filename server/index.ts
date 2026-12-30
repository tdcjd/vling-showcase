import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { resolve,extname,sep } from 'node:path';
import { openStore } from './db/store.ts';
import { selectModel } from './demo-gateway.ts';
import { handleChat,json } from './routes/chat-and-sessions.ts';

if (existsSync('.env')) process.loadEnvFile('.env');
const port=Number(process.env.VLING_PORT || '4317');
if (!Number.isInteger(port)||port<1||port>65535) throw new Error('Invalid VLING_PORT');
const model=await selectModel();
const store=openStore(process.env.VLING_DB_PATH || './data/showcase.sqlite');
const base=resolve('dist');
const contentTypes:Record<string,string>={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.webmanifest':'application/manifest+json'};
const server=createServer(async(req,res)=>{
  try {
    // Local-only showcase; block unexpected origins/Host (including DNS rebinding).
    const allowed=new Set(['127.0.0.1:'+port,'localhost:'+port]);
    if(!allowed.has(req.headers.host||'')) { json(res,403,{error:'access'}); return; }
    const origin=req.headers.origin;
    if(origin&&!allowed.has(new URL(origin).host)) { json(res,403,{error:'access'}); return; }
    const url=new URL(req.url||'/','http://127.0.0.1:'+port);
    if(req.method==='GET'&&url.pathname==='/api/health') { json(res,200,{status:'ok',model:model.name});return; }
    if(await handleChat(req,res,url,store,model)) return;
    if(req.method==='GET'&&url.pathname==='/api/push/config') { json(res,200,{enabled:false,reason:'Showcase: transport example only'});return; }
    if(url.pathname.startsWith('/api/')) { json(res,404,{error:'not_found'});return; }
    if(req.method!=='GET') { json(res,405,{error:'invalid_request'});return; }
    const file=resolve(base,'.'+(url.pathname==='/'?'/index.html':decodeURIComponent(url.pathname)));
    if(!file.startsWith(base+sep)||!existsSync(file)||!statSync(file).isFile()) {
      res.writeHead(404,{'Content-Type':'text/plain; charset=utf-8'});res.end('Run npm run build first (or use the API).');return;
    }
    res.writeHead(200,{'Content-Type':contentTypes[extname(file)]||'application/octet-stream','X-Content-Type-Options':'nosniff'});
    res.end(readFileSync(file));
  } catch { if(!res.headersSent) json(res,500,{error:'internal'});else res.end(); }
});
server.listen(port,'127.0.0.1',()=>console.log('Vling showcase: http://127.0.0.1:'+port));
for(const signal of ['SIGINT','SIGTERM'] as const) process.once(signal,()=>server.close(()=>{store.close();process.exit(0);}));
