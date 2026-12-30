import type { ModelConfig, ModelGateway } from './deepseek.ts';
import { createDeepSeek } from './deepseek.ts';

/**
 * 运行期模型网关：每次调用都读取当前生效配置，
 * 这样网页端改完设置就能立即生效，不必重启服务。
 */
export function createLiveGateway(effective: () => ModelConfig): ModelGateway {
  return {
    get configured() { return Boolean(effective().key); },
    get name() { return effective().model; },
    stream(messages, signal) { return createDeepSeek(effective()).stream(messages, signal); },
  };
}
