import test from 'node:test';
import assert from 'node:assert/strict';
import { openStore } from '../server/db/store.ts';
import { roles } from '../server/demo-roles.ts';
import { buildModelMessages } from '../shared/persona.ts';
import { selectModel } from '../server/demo-gateway.ts';
import { computeWorldTime } from '../shared/world-clock.ts';

test('independent character and world contexts with SQLite persistence',()=>{
  const store=openStore(':memory:');
  try {
    const a=store.getSession(roles[0]!.id)!,b=store.getSession(roles[1]!.id)!;
    assert.notEqual(a.scope.worldId,b.scope.worldId);assert.notEqual(a.scope.sessionId,b.scope.sessionId);
    const id=store.startTurn(a,'A synthetic message'); store.update(id,'Partial');store.finish(id,'Done','complete');
    assert.equal(store.getSession(a.role.id)!.messages.length,2);
    assert.equal(store.getSession(b.role.id)!.messages.length,0);
    store.kv.setNumber('demo','count',3);assert.equal(store.kv.getNumber('demo','count'),3);
  }finally{store.close();}
});
test('demo prompt assembly respects selected profile and bounded complete history',()=>{
  const a=roles[0]!,b=roles[1]!;
  const m=buildModelMessages(a.profile,a.worldName,[{role:'assistant',text:'unfinished',status:'pending'}],'Hello');
  assert.match(m[0]!.content,/Demo Character Prompt/);assert.match(m[0]!.content,/Studio/);assert.ok(!m[0]!.content.includes(b.name));assert.equal(m.length,2);
});
test('mock adapter streams without external credentials',async()=>{
  const g=await selectModel({VLING_MODEL_MODE:'mock'});let result='';
  for await(const part of g.stream([{role:'user',content:'Hello'}],new AbortController().signal))result+=part;
  assert.match(result,/Hello/);assert.match(result,/本地模拟/);
});
test('world clock scales elapsed time',()=>{
  const t='2026-01-01T00:00:00.000Z';
  assert.equal(computeWorldTime({anchorWorldTime:t,anchorReal:t,rate:60,paused:false,nowMs:Date.parse(t)+1000}),'2026-01-01T00:01:00.000Z');
});
