import { memo } from 'react';
import type { DemoMessage } from '../../shared/showcase.ts';
import { MarkdownText } from '../Markdown.tsx';
export const MessageRow = memo(function MessageRow({message}:{message:DemoMessage}){
  return <article className={'message '+message.role}><div className="bubble">
    <div className="message-role">{message.role==='user'?'你':'角色'}</div>
    <MarkdownText text={message.text || (message.status==='pending'?'正在生成…':'')}/>
    {message.status==='failed'&&<small>生成失败</small>}{message.status==='stopped'&&<small>已停止</small>}
  </div></article>;
});
