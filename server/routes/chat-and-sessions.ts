import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Store } from '../db/store.ts';
import type { ModelGateway } from '../deepseek.ts';
import { buildModelMessages } from '../../shared/persona.ts';
import { MESSAGE_LIMIT } from '../../shared/chat.ts';
import type { TurnEvent } from '../../shared/showcase.ts';
import { roles } from '../demo-roles.ts';

export function json(res: ServerResponse, status: number, value: unknown) {
  res.writeHead(status, {'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'});
  res.end(JSON.stringify(value));
}
async function readJson(req: IncomingMessage): Promise<unknown> {
  let size = 0; const chunks: Buffer[] = [];
  for await (const chunk of req) {
    const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += buf.length; if (size > 32768) throw new Error('Request too large');
    chunks.push(buf);
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'));
}
const busy = new Set<string>();

export async function handleChat(req: IncomingMessage,res: ServerResponse,url: URL,store: Store,model: ModelGateway): Promise<boolean> {
  if (req.method === 'GET' && url.pathname === '/api/workspace') {
    json(res,200,{ roles:roles.map(({profile,...role})=>role),model:model.name }); return true;
  }
  if (req.method === 'GET' && url.pathname === '/api/session') {
    const session = store.getSession(url.searchParams.get('characterId') || '');
    json(res,session?200:404,session || {error:'not_found'}); return true;
  }
  if (req.method !== 'POST' || url.pathname !== '/api/turn') return false;
  let body: unknown;
  try { body=await readJson(req); } catch { json(res,400,{error:'invalid_request'}); return true; }
  if (!body || typeof body !== 'object') { json(res,400,{error:'invalid_request'}); return true; }
  const { characterId,text } = body as {characterId?:unknown;text?:unknown};
  const session = typeof characterId==='string' ? store.getSession(characterId) : null;
  if (!session || typeof text!=='string' || !text.trim() || text.length>MESSAGE_LIMIT) { json(res,400,{error:'invalid_request'}); return true; }
  const scope = session.scope.sessionId;
  if (busy.has(scope)) { json(res,409,{error:'busy'}); return true; }
  busy.add(scope);
  let id: string | undefined, output='';
  const controller=new AbortController();
  res.on('close',()=>controller.abort());
  const event=(data:TurnEvent)=>{ if (!res.destroyed) res.write('data: '+JSON.stringify(data)+'\n\n'); };
  try {
    id=store.startTurn(session,text.trim());
    res.writeHead(200,{'Content-Type':'text/event-stream; charset=utf-8','Cache-Control':'no-cache, no-store','X-Accel-Buffering':'no'});
    event({type:'start',messageId:id});
    const messages=buildModelMessages(session.role.profile,session.role.worldName,session.messages,text.trim());
    for await (const part of model.stream(messages,controller.signal)) {
      if (output.length+part.length>16000) throw new Error('Output limit');
      output+=part; store.update(id,output); event({type:'delta',text:part});
    }
    store.finish(id,output,'complete'); event({type:'finish',status:'complete'});
  } catch {
    if(id) store.finish(id,output,controller.signal.aborted?'stopped':'failed','upstream_error');
    if(!res.headersSent) json(res,500,{error:'internal'});
    else if(!controller.signal.aborted) event({type:'error',code:'upstream_error'});
  } finally {
    busy.delete(scope); if(!res.destroyed&&!res.writableEnded) res.end();
  }
  return true;
}
