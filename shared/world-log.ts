/**
 * 世界日志 L2 契约：把已提交的正式事件与已确认的状态事件投影为统一日志。
 * 只展示已正式提交/确认的事件，候选与待确认不进入日志。
 */
import type { StateEventKind } from './character-state.ts';

export type LogCategory = 'world' | 'character';
export type LogOrigin = 'world_event' | 'state_event';

export interface LogEntry {
  /** 投影条目的稳定标识，由来源类型与来源 ID 组成。 */
  id: string;
  category: LogCategory;
  origin: LogOrigin;
  /** 世界大事使用实例 ID，状态事件使用角色 ID。 */
  subjectId: string;
  subjectName: string;
  kind: string;
  kindLabel: string;
  text: string;
  /** 事件在现实时间轴上的发生时间，用于排序与展示。 */
  occurredAt: string;
  /** 世界时间；没有可验证世界时间时为 null。 */
  worldTime: string | null;
  worldTimePrecision: 'instant' | 'hour' | 'day' | 'unknown' | null;
  location: string | null;
  importance: number;
  source: {
    kind: 'message' | 'memory' | 'system' | 'state_event';
    messageId?: string;
    sessionId?: string;
    memoryId?: string;
  };
}

export interface LogFilter {
  worldId?: string;
  branchId?: string;
  /** 按角色实例或角色 ID 过滤。 */
  characterId?: string;
  category?: LogCategory;
  kind?: string;
  from?: string;
  to?: string;
}

export interface WorldLog {
  entries: LogEntry[];
  filter: LogFilter;
}

/** 状态事件类型到中文标签的映射，供日志展示。 */
export const LOG_KIND_LABELS: Record<StateEventKind | 'world_fact' | 'world_event', string> = {
  good_news: '好消息', praise: '肯定', support: '帮助', shared_experience: '共同经历',
  conflict: '争执', apology: '道歉', reconciliation: '和解', appointment_completed: '履约',
  appointment_missed: '失约', attitude: '态度表达', role_event: '角色经历',
  world_fact: '世界事实', world_event: '世界事件',
};

export function logKindLabel(kind: string): string {
  return LOG_KIND_LABELS[kind as keyof typeof LOG_KIND_LABELS] ?? kind;
}

/** 按筛选条件过滤日志，时间比较使用 ISO 字符串的字典序。 */
export function filterLog(entries: LogEntry[], filter: LogFilter): LogEntry[] {
  return entries.filter(entry => {
    if (filter.category && entry.category !== filter.category) return false;
    if (filter.characterId && entry.subjectId !== filter.characterId &&
        !entry.id.includes(filter.characterId)) return false;
    if (filter.kind && entry.kind !== filter.kind) return false;
    if (filter.from && entry.occurredAt < filter.from) return false;
    if (filter.to && entry.occurredAt > filter.to) return false;
    return true;
  });
}
