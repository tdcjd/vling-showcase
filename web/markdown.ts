/**
 * 轻量 Markdown 解析：只产出结构化 token，由 React 组件渲染，不使用 HTML 注入。
 * 目标是聊天消息的常见格式与流式输出中的不完整片段，不追求完整 CommonMark。
 */

export type InlineToken =
  | { type: 'text'; value: string }
  | { type: 'strong'; children: InlineToken[] }
  | { type: 'em'; children: InlineToken[] }
  | { type: 'del'; children: InlineToken[] }
  | { type: 'code'; value: string }
  | { type: 'link'; href: string; children: InlineToken[] };

export type Block =
  | { type: 'paragraph'; lines: string[] }
  | { type: 'heading'; level: number; children: InlineToken[] }
  | { type: 'list'; ordered: boolean; items: InlineToken[][] }
  | { type: 'code'; language: string; value: string }
  | { type: 'quote'; children: InlineToken[] }
  | { type: 'rule' };

const fence = /^```\s*([\w+-]*)\s*$/;
const fenceEnd = /^```\s*$/;
const heading = /^(#{1,6})\s+(.*)$/;
const rule = /^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/;
const quote = /^>\s?/;
const unordered = /^\s*[-*+]\s+(.*)$/;
const ordered = /^\s*\d+[.)]\s+(.*)$/;

function safeHref(raw: string): string | null {
  const value = raw.trim();
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol === 'http:' || url.protocol === 'https:' || url.protocol === 'mailto:') return url.href;
  } catch {
    // 相对地址和畸形地址都不转成可点击链接。
  }
  return null;
}

export function parseInline(text: string, depth = 0): InlineToken[] {
  if (depth > 6) return [{ type: 'text', value: text }];
  const result: InlineToken[] = [];
  const pattern = /(`[^`\n]+`)|(\[[^\]\n]+\]\([^)\s]+\))|(\*\*[^\n]+?\*\*)|(~~[^\n]+?~~)|(\*[^*\n]+\*)|(_[^_\n]+_)/g;
  let last = 0;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text)) !== null) {
    if (match.index > last) result.push({ type: 'text', value: text.slice(last, match.index) });
    const token = match[0];
    if (token.startsWith('`')) {
      result.push({ type: 'code', value: token.slice(1, -1) });
    } else if (token.startsWith('[')) {
      const link = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(token)!;
      const href = safeHref(link[2]);
      const children = parseInline(link[1], depth + 1);
      if (href) result.push({ type: 'link', href, children });
      else result.push({ type: 'text', value: token });
    } else if (token.startsWith('**')) {
      result.push({ type: 'strong', children: parseInline(token.slice(2, -2), depth + 1) });
    } else if (token.startsWith('~~')) {
      result.push({ type: 'del', children: parseInline(token.slice(2, -2), depth + 1) });
    } else {
      result.push({ type: 'em', children: parseInline(token.slice(1, -1), depth + 1) });
    }
    last = pattern.lastIndex;
  }
  if (last < text.length) result.push({ type: 'text', value: text.slice(last) });
  return result;
}

function isBlockStart(line: string): boolean {
  return fence.test(line) || heading.test(line) || rule.test(line) || quote.test(line) ||
    unordered.test(line) || ordered.test(line);
}

export function parseMarkdown(text: string): Block[] {
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  const blocks: Block[] = [];
  let index = 0;
  while (index < lines.length) {
    const line = lines[index];
    if (!line.trim()) { index++; continue; }

    const codeFence = fence.exec(line);
    if (codeFence) {
      const language = codeFence[1] ?? '';
      const body: string[] = [];
      index++;
      while (index < lines.length && !fenceEnd.test(lines[index])) body.push(lines[index++]);
      if (index < lines.length) index++;
      blocks.push({ type: 'code', language, value: body.join('\n') });
      continue;
    }

    const title = heading.exec(line);
    if (title) {
      blocks.push({ type: 'heading', level: title[1].length, children: parseInline(title[2]) });
      index++;
      continue;
    }

    if (rule.test(line)) {
      blocks.push({ type: 'rule' });
      index++;
      continue;
    }

    if (quote.test(line)) {
      const body: string[] = [];
      while (index < lines.length && quote.test(lines[index])) body.push(lines[index++].replace(quote, ''));
      blocks.push({ type: 'quote', children: parseInline(body.join('\n')) });
      continue;
    }

    if (unordered.test(line) || ordered.test(line)) {
      const isOrdered = ordered.test(line);
      const pattern = isOrdered ? ordered : unordered;
      const items: InlineToken[][] = [];
      while (index < lines.length) {
        const item = pattern.exec(lines[index]);
        if (!item) break;
        items.push(parseInline(item[1]));
        index++;
      }
      blocks.push({ type: 'list', ordered: isOrdered, items });
      continue;
    }

    const paragraph: string[] = [];
    while (index < lines.length && lines[index].trim() && !isBlockStart(lines[index])) paragraph.push(lines[index++]);
    blocks.push({ type: 'paragraph', lines: paragraph });
  }
  return blocks;
}
