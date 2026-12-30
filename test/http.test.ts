import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync,rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'node:net';
import { once } from 'node:events';

test('HTTP workspace, SSE, persistence and isolation',async()=>{
  const port=await new Promise<number>((resolve,reject)=>{
    const server=createServer();server.on('error',reject);
    server.listen(0,'127.0.0.1',()=>{const address=server.address();if(!address||typeof address==='string'){server.close();reject(new Error('No port'));return;}server.close(()=>resolve(address.port));});
  });
  const folder=mkdtempSync(join(tmpdir(),'vling-showcase-'));
  const child=spawn(process.execPath,['server/index.ts'],{env:{...process.env,VLING_PORT:String(port),VLING_DB_PATH:join(folder,'test.sqlite'),VLING_MODEL_MODE:'mock'},stdio:'ignore'});
  const base='http://127.0.0.1:'+port;
  const json=async(path:string)=>{const r=await fetch(base+path);assert.equal(r.status,200);return r.json();};
  try{
    let ready=false;
    for(let i=0;i<60;i++){try{if((await json('/api/health')).status==='ok'){ready=true;break;}}catch{}await new Promise(r=>setTimeout(r,50));}
    assert.ok(ready,'service started');
    const {roles}=await json('/api/workspace') as {roles:{id:string}[]};
    const [a,b]=roles;assert.ok(a&&b);
    const response=await fetch(base+'/api/turn',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({characterId:a.id,text:'Synthetic integration message'})});
    assert.equal(response.status,200);assert.match(response.headers.get('content-type')||'',/text\/event-stream/);
    const events=(await response.text()).split('\n').filter(x=>x.startsWith('data: ')).map(x=>JSON.parse(x.slice(6)));
    assert.equal(events[0].type,'start');assert.equal(events.at(-1).type,'finish');assert.ok(events.filter(e=>e.type==='delta').length>=3);
    assert.equal((await json('/api/session?characterId='+a.id)).messages.length,2);
    assert.equal((await json('/api/session?characterId='+b.id)).messages.length,0);
    assert.equal((await json('/api/push/config')).enabled,false);
    assert.equal((await fetch(base+'/api/workspace',{headers:{Origin:'https://example.com'}})).status,403);
  }finally{
    if(child.exitCode===null){const exited=once(child,'exit');child.kill();await exited;}
    rmSync(folder,{recursive:true,force:true});
  }
});
