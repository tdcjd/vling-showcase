import type { DemoRole, DemoSession, TurnEvent } from '../shared/showcase.ts';
export async function workspace(): Promise<{roles:Omit<DemoRole,'profile'>[];model:string}> {
  const response=await fetch('/api/workspace'); if(!response.ok) throw new Error('无法读取角色');return response.json();
}
export async function session(characterId:string):Promise<DemoSession> {
  const response=await fetch('/api/session?characterId='+encodeURIComponent(characterId));
  if(!response.ok) throw new Error('无法读取会话');return response.json();
}
export async function streamTurn(characterId:string,text:string,signal:AbortSignal,onEvent:(event:TurnEvent)=>void){
  const response=await fetch('/api/turn',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({characterId,text}),signal});
  if(!response.ok||!response.body) throw new Error('请求失败');
  const reader=response.body.getReader(),decoder=new TextDecoder();
  let buffer='',finished=false;
  try{
    for(;;){
      const {done,value}=await reader.read();buffer+=done?decoder.decode():decoder.decode(value,{stream:true});
      let end:number;
      while((end=buffer.indexOf('\n\n'))>=0){
        const block=buffer.slice(0,end);buffer=buffer.slice(end+2);
        if(block.startsWith('data: ')){
          const event=JSON.parse(block.slice(6)) as TurnEvent;
          onEvent(event);if(event.type==='finish'||event.type==='error') finished=true;
          if(event.type==='error') throw new Error(event.code);
        }
      }
      if(done) break;
    }
    if(!finished) throw new Error('回复流提前结束');
  }finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
}
