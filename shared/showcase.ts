import type { ContextScope } from './persona.ts';
import type { WorldClock } from './world-clock.ts';
import type { ProfileVersion } from './profiles.ts';
import type { LogEntry } from './world-log.ts';
import type { WorldTimeline } from './timeline.ts';

export interface DemoRole { id: string; name: string; worldId: string; worldName: string; description: string; profile: ProfileVersion }
export interface DemoMessage { id: string; role: 'user' | 'assistant'; text: string; status: 'pending' | 'complete' | 'failed' | 'stopped' }
export interface DemoSession { scope: ContextScope; role: DemoRole; messages: DemoMessage[] }
export type TurnEvent = { type: 'start'; messageId: string } | { type: 'delta'; text: string } | { type: 'finish'; status: 'complete' | 'stopped' } | { type: 'error'; code: string };
/** Contracts retain the original feature boundaries; not runnable private algorithms. */
export interface WorldServices {
  clock(worldId: string): WorldClock;
  timeline(worldId: string): WorldTimeline;
  log(scope: ContextScope): LogEntry[];
}
export interface MemoryService {
  recall(scope: ContextScope, query: string): Promise<readonly { text: string; sourceMessageId: string }[]>;
}
