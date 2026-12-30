import type { ProfileVersion } from './profiles.ts';
import type { Message } from './chat.ts';

export interface ModelMessage { role: 'system' | 'user' | 'assistant'; content: string }
export interface ContextScope { worldId: string; characterId: string; sessionId: string; branchId: string }
export type ReplyStyle = 'concise' | 'immersive';

/** Showcase-only policy. Private role prompts and tuning are not distributed. */
export function personaPrompt(profile: ProfileVersion, worldName: string): string {
  const settings = profile.settings.filter(s => s.status === 'confirmed');
  return ['Demo Character Prompt: You are a fictional demo conversation partner.',
    'Use only the supplied character and world context. Do not assume unconfirmed facts.',
    'World: ' + worldName, 'Profile version: ' + profile.version,
    ...settings.map(s => s.key + ': ' + s.text)].join('\n');
}

/** Bounded complete history; this deliberately does not reproduce the private memory ranking algorithm. */
export function buildModelMessages(profile: ProfileVersion, worldName: string, history: Pick<Message, 'role' | 'text' | 'status'>[], userText: string): ModelMessage[] {
  const previous = history.filter(m => m.status === 'complete').slice(-12);
  const selected: ModelMessage[] = [];
  let budget = 8000;
  for (const m of previous.reverse()) {
    if (m.text.length > budget) break;
    budget -= m.text.length;
    selected.unshift({ role: m.role, content: m.text });
  }
  return [{ role: 'system', content: personaPrompt(profile, worldName) }, ...selected, { role: 'user', content: userText }];
}
