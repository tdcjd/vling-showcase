import { useEffect,useState,useRef } from 'react';
import type { FormEvent } from 'react';
import type { DemoRole,DemoSession,DemoMessage } from '../shared/showcase.ts';
import { workspace,session,streamTurn } from './chat-api.ts';
import { MessageRow } from './components/MessageRow.tsx';
import { MESSAGE_LIMIT } from '../shared/chat.ts';
export function App(){
  const [roles,setRoles]=useState<Omit<DemoRole,'profile'>[]>([]),[model,setModel]=useState('');
  const [active,setActive]=useState<DemoSession|null>(null),[draft,setDraft]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const abort=useRef<AbortController|null>(null);const request=useRef(0);
  async function choose(id:string){
    const current=++request.current;setError('');
    try{const value=await session(id);if(current===request.current)setActive(value);}
    catch(e){if(current===request.current)setError(String(e));}
  }
  useEffect(()=>{let live=true;void workspace().then(w=>{if(!live)return;setRoles(w.roles);setModel(w.model);if(w.roles[0])void choose(w.roles[0].id);}).catch(e=>{if(live)setError(String(e));});return()=>{live=false;abort.current?.abort();};},[]);
  async function send(event:FormEvent){
    event.preventDefault();if(!active||busy||!draft.trim())return;
    const roleId=active.role.id,text=draft.trim(),controller=new AbortController();abort.current=controller;
    setBusy(true);setDraft('');setError('');
    const user:DemoMessage={id:crypto.randomUUID(),role:'user',text,status:'complete'};
    const placeholder:DemoMessage={id:crypto.randomUUID(),role:'assistant',text:'',status:'pending'};
    setActive(s=>s?{...s,messages:[...s.messages,user,placeholder]}:s);
    try{await streamTurn(roleId,text,controller.signal,ev=>{if(ev.type==='delta')setActive(s=>s?{...s,messages:s.messages.map(m=>m.id===placeholder.id?{...m,text:m.text+ev.text}:m)}:s);});}
    catch(e){if(!controller.signal.aborted)setError(String(e));}
    finally{abort.current=null;try{setActive(await session(roleId));}catch{setError('无法重新读取消息');}setBusy(false);}
  }
  return <main className="layout"><aside className="sidebar"><h1>Vling</h1><p className="subtle">技术展示版</p><nav aria-label="演示角色">
    {roles.map(r=><button key={r.id} className={'role '+(active?.role.id===r.id?'active':'')} disabled={busy} onClick={()=>void choose(r.id)}><span className="avatar">{r.name[0]}</span><span><strong>{r.name}</strong><small>{r.worldName}</small></span></button>)}
  </nav><div className="subtle note">本地模拟模式无需 API Key，角色与会话均为虚构示例。</div></aside>
  <section className="conversation"><header><div><h2>{active?.role.name||'选择角色'}</h2><p>{active?.role.description||'Loading…'}</p></div><span className="model">{model}</span></header>
  <div className="messages" role="log" aria-live="polite">{active?.messages.length?active.messages.map(m=><MessageRow key={m.id} message={m}/>):<div className="empty">开始一段演示对话。切换角色可验证独立会话。</div>}</div>
  {error&&<p className="error" role="alert">{error}</p>}
  <form className="composer" onSubmit={send}><textarea value={draft} maxLength={MESSAGE_LIMIT} onChange={e=>setDraft(e.target.value)} placeholder="输入演示消息…" aria-label="消息输入"/><div className="actions"><small>{draft.length}/{MESSAGE_LIMIT}</small>{busy?<button type="button" onClick={()=>abort.current?.abort()}>停止</button>:<button type="submit" disabled={!active||!draft.trim()}>发送</button>}</div></form>
  </section></main>;
}
