import type { ModelGateway } from './deepseek.ts';

export async function selectModel(env: NodeJS.ProcessEnv = process.env): Promise<ModelGateway> {
  if (env.VLING_MODEL_MODE === 'live') {
    const key = env.DEEPSEEK_API_KEY?.trim();
    const model = env.DEEPSEEK_MODEL?.trim();
    if (!key || !model) throw new Error('Live mode requires explicit model credentials.');
    const url = new URL(env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com');
    if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash) throw new Error('Use a trusted HTTPS model endpoint.');
    const timeoutMs = Number(env.DEEPSEEK_TIMEOUT_MS || 45000);
    if (!Number.isInteger(timeoutMs) || timeoutMs < 250 || timeoutMs > 180000) throw new Error('Invalid model timeout.');
    const { createDeepSeek } = await import('./deepseek.ts');
    return createDeepSeek({ key,model,baseUrl:url.href,timeoutMs });
  }
  // Deterministic demonstration, no network calls or paid model usage.
  return { configured:true, name:'Local demo (mock)', async *stream(messages, signal) {
    const input = messages.at(-1)?.content || '';
    for (const part of ['[本地模拟回复] ', '已收到你的消息：', input.slice(0,120), '。']) {
      signal.throwIfAborted();
      await new Promise(resolve=>setTimeout(resolve,40));
      signal.throwIfAborted(); yield part;
    }
  } };
}
