import { createParser } from 'eventsource-parser';
import type { ModelMessage } from '../shared/persona.ts';
import { AppError } from './errors.ts';

export interface ModelConfig {
  key: string;
  baseUrl: string;
  model: string;
  timeoutMs: number;
  backgroundModel?: string;
}

export interface ApiTokenUsage {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
}

export interface ModelGateway {
  configured: boolean;
  name: string;
  backgroundName?: string;
  stream(messages: ModelMessage[], signal: AbortSignal, imageDataUrl?: string): AsyncIterable<string>;
  streamBackground?(messages: ModelMessage[], signal: AbortSignal): AsyncIterable<string>;
  analyzeImage?(dataUrl: string, fallbackLabel?: string): Promise<{ label: string; tags: string }>;
  getLastUsage?(): ApiTokenUsage | null;
}

function upstreamCode(status: number) {
  if (status === 401 || status === 403) return 'upstream_auth';
  if (status === 402) return 'upstream_balance';
  if (status === 429) return 'upstream_rate';
  return 'upstream_error';
}

/** 仅在接入 DeepSeek 家族模型或官方端点时附加 thinking 字段，避免第三方 OpenAI 兼容网关报 400。 */
function supportsDeepSeekThinking(baseUrl: string, modelName: string): boolean {
  const url = baseUrl.toLowerCase();
  const model = modelName.toLowerCase();
  return url.includes('deepseek') || model.includes('deepseek');
}

export function createDeepSeek(config: ModelConfig): ModelGateway {
  const endpoint = config.baseUrl.replace(/\/+$/, '') + '/chat/completions';
  const bgModel = (config.backgroundModel || process.env.VLING_BG_MODEL || '').trim() || config.model;
  let lastUsage: ApiTokenUsage | null = null;

  async function* runStream(
    modelName: string,
    messages: ModelMessage[],
    abort: AbortSignal,
    imageDataUrl?: string,
  ): AsyncIterable<string> {
    if (!config.key) throw new AppError('key_missing', 503);
    const sendThinking = supportsDeepSeekThinking(config.baseUrl, modelName);
    const deadline = AbortSignal.timeout(config.timeoutMs);
    const signal = AbortSignal.any([abort, deadline]);
    try {
      const buildMessages = (withImage: boolean) => {
        if (!withImage || !imageDataUrl || !imageDataUrl.startsWith('data:image/')) return messages;
        const lastUserIdx = [...messages].map(m => m.role).lastIndexOf('user');
        if (lastUserIdx < 0) return messages;
        return messages.map((m, idx) => idx !== lastUserIdx ? m : {
          role: m.role,
          content: [
            { type: 'text', text: m.content },
            { type: 'image_url', image_url: { url: imageDataUrl } },
          ],
        });
      };

      lastUsage = null;
      const sendReq = (withImage: boolean, includeUsage: boolean) => {
        const body: Record<string, unknown> = {
          model: modelName,
          stream: true,
          max_tokens: 2048,
          messages: buildMessages(withImage),
        };
        if (includeUsage) body.stream_options = { include_usage: true };
        if (sendThinking) body.thinking = { type: 'disabled' };
        return fetch(endpoint, {
          method: 'POST',
          redirect: 'error',
          signal,
          headers: { Authorization: 'Bearer ' + config.key, 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });
      };

      let response = await sendReq(Boolean(imageDataUrl), true);
      // 若当前模型不支持多模态或 stream_options（常见 400/422），自动降级重试
      if (imageDataUrl && (response.status === 400 || response.status === 422)) {
        void response.body?.cancel().catch(() => {});
        response = await sendReq(false, true);
      }
      if (response.status === 400 || response.status === 422) {
        void response.body?.cancel().catch(() => {});
        response = await sendReq(false, false);
      }

      if (!response.ok || !response.body || !response.headers.get('content-type')?.includes('text/event-stream')) {
        void response.body?.cancel().catch(() => {});
        throw new AppError(upstreamCode(response.status), 502);
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder('utf-8', { fatal: true });
      let doneMarker = false;
      let finishReason: string | undefined;
      let invalidEvent = false;
      let pendingText: string[] = [];
      const parser = createParser({
        onEvent({ data }) {
          if (doneMarker) return;
          if (data === '[DONE]') {
            doneMarker = true;
            return;
          }
          try {
            const payload = JSON.parse(data);
            if (!payload || payload.error) {
              invalidEvent = true;
              return;
            }
            if (payload.usage && typeof payload.usage === 'object') {
              const pt = Number(payload.usage.prompt_tokens ?? 0);
              const ct = Number(payload.usage.completion_tokens ?? 0);
              const tt = Number(payload.usage.total_tokens ?? (pt + ct));
              if (Number.isFinite(pt) && Number.isFinite(ct) && (pt > 0 || ct > 0 || tt > 0)) {
                lastUsage = { promptTokens: pt, completionTokens: ct, totalTokens: tt };
              }
            }
            const choice = payload.choices?.[0];
            if (typeof choice?.finish_reason === 'string') finishReason = choice.finish_reason;
            if (typeof choice?.delta?.content === 'string' && choice.delta.content) pendingText.push(choice.delta.content);
          } catch {
            invalidEvent = true;
          }
        },
      });

      try {
        while (!doneMarker && !invalidEvent) {
          const { done, value } = await reader.read();
          parser.feed(done ? decoder.decode() : decoder.decode(value, { stream: true }));
          for (const text of pendingText) {
            signal.throwIfAborted();
            yield text;
          }
          pendingText = [];
          if (done) break;
        }
        signal.throwIfAborted();
        if (finishReason === 'length') throw new AppError('output_limit', 502);
        if (invalidEvent || !doneMarker || finishReason !== 'stop') throw new AppError('stream_interrupted', 502);
      } finally {
        void reader.cancel().catch(() => {});
        reader.releaseLock();
      }
    } catch (error) {
      if (abort.aborted || error instanceof AppError) throw error;
      if (deadline.aborted) throw new AppError('timeout', 504);
      throw new AppError('network', 502);
    }
  }

  return {
    configured: Boolean(config.key),
    name: config.model,
    backgroundName: bgModel,
    getLastUsage() {
      return lastUsage;
    },
    stream(messages, abort, imageDataUrl) {
      return runStream(config.model, messages, abort, imageDataUrl);
    },
    streamBackground(messages, abort) {
      return runStream(bgModel, messages, abort);
    },
  };
}
