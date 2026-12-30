import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseInline, parseMarkdown } from '../web/markdown.ts';

test('解析常见行内格式', () => {
  const tokens = parseInline('普通 **加粗** 和 *斜体* 与 `代码`。');
  assert.deepEqual(tokens.map(token => token.type), ['text', 'strong', 'text', 'em', 'text', 'code', 'text']);
  const code = tokens.find(token => token.type === 'code');
  assert.equal(code?.type === 'code' && code.value, '代码');
});

test('只保留安全链接协议', () => {
  const safe = parseInline('见 [文档](https://example.com/a?b=1)');
  const link = safe.find(token => token.type === 'link');
  assert.equal(link?.type === 'link' && link.href, 'https://example.com/a?b=1');

  const unsafe = parseInline('点我 [执行](javascript:alert(1)) 和 [数据](data:text/html,x)');
  assert.equal(unsafe.some(token => token.type === 'link'), false);
  assert.equal(unsafe.some(token => token.type === 'text' && token.value.includes('javascript:')), true);
});

test('解析块级结构与未闭合的代码块', () => {
  const blocks = parseMarkdown('# 标题\n\n- 一\n- 二\n\n> 引用\n\n```js\nconst a = 1;');
  assert.deepEqual(blocks.map(block => block.type), ['heading', 'list', 'quote', 'code']);
  const code = blocks.at(-1);
  assert.equal(code?.type === 'code' && code.language, 'js');
  assert.equal(code?.type === 'code' && code.value, 'const a = 1;');
});

test('纯文本保持原始段落与换行', () => {
  const blocks = parseMarkdown('第一行\n第二行\n\n第三段');
  assert.deepEqual(blocks, [
    { type: 'paragraph', lines: ['第一行', '第二行'] },
    { type: 'paragraph', lines: ['第三段'] },
  ]);
});
