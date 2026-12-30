import { useMemo } from 'react';
import type { ReactNode } from 'react';
import { parseInline, parseMarkdown } from './markdown.ts';
import type { Block, InlineToken } from './markdown.ts';

const ACTION_PATTERN = /([（(][^）)\n]{1,64}[）)])/g;

function renderTextWithActions(value: string, keyPrefix: string): ReactNode {
  if (!value.includes('（') && !value.includes('(')) return value;
  const parts = value.split(ACTION_PATTERN);
  if (parts.length === 1) return value;
  return parts.map((part, i) => {
    if (!part) return null;
    if ((part.startsWith('（') && part.endsWith('）')) || (part.startsWith('(') && part.endsWith(')'))) {
      return <span key={`${keyPrefix}-act-${i}`} className="md-action">{part}</span>;
    }
    return part;
  });
}

function renderInline(tokens: InlineToken[], keyPrefix: string): ReactNode[] {
  return tokens.map((token, index) => {
    const key = `${keyPrefix}-${index}`;
    switch (token.type) {
      case 'text': return <span key={key}>{renderTextWithActions(token.value, key)}</span>;
      case 'strong': return <strong key={key}>{renderInline(token.children, key)}</strong>;
      case 'em': return <em key={key}>{renderInline(token.children, key)}</em>;
      case 'del': return <del key={key}>{renderInline(token.children, key)}</del>;
      case 'code': return <code className="md-inline-code" key={key}>{token.value}</code>;
      case 'link': return <a key={key} href={token.href} target="_blank" rel="noopener noreferrer">
        {renderInline(token.children, key)}
      </a>;
    }
  });
}

function renderBlock(block: Block, index: number): ReactNode {
  const key = `block-${index}`;
  switch (block.type) {
    case 'paragraph':
      return <p key={key}>{renderInline(parseInline(block.lines.join('\n')), key)}</p>;
    case 'heading': {
      const level = Math.min(Math.max(block.level, 3), 5);
      const Tag = `h${level}` as 'h3' | 'h4' | 'h5';
      return <Tag key={key} className="md-heading">{renderInline(block.children, key)}</Tag>;
    }
    case 'list': {
      const items = block.items.map((item, itemIndex) =>
        <li key={itemIndex}>{renderInline(item, `${key}-${itemIndex}`)}</li>);
      return block.ordered ? <ol key={key}>{items}</ol> : <ul key={key}>{items}</ul>;
    }
    case 'code':
      return <pre key={key}><code className={block.language ? `language-${block.language}` : undefined}>{block.value}</code></pre>;
    case 'quote':
      return <blockquote key={key}>{renderInline(block.children, key)}</blockquote>;
    case 'rule':
      return <hr key={key} />;
  }
}

/** 把消息正文渲染为安全的 React 元素；不执行任何 HTML 或脚本。 */
export function MarkdownText({ text }: { text: string }) {
  const blocks = useMemo(() => parseMarkdown(text), [text]);
  return <>{blocks.map(renderBlock)}</>;
}
