/**
 * 时间线基础 L4 契约：世界分支、父子关系、活动与归档状态。
 * 分支切换只改变活动指针，不回溯历史，也不迁移既有数据。
 */
import type { LogEntry } from './world-log.ts';
export interface WorldBranch {
  id: string;
  worldId: string;
  name: string;
  parentId: string | null;
  forkedAt: string | null;
  status: 'active' | 'archived';
  archivedAt: string | null;
  createdAt: string;
}

export interface WorldTimeline {
  worldId: string;
  activeBranchId: string;
  branches: WorldBranch[];
}

export interface TimelineBookmark {
  id: string;
  worldId: string;
  branchId: string;
  entryId: string;
  text: string;
  label: string | null;
  createdAt: string;
}

export interface BranchImpact {
  branchId: string;
  name: string;
  active: boolean;
  archived: boolean;
  hasChildren: boolean;
  sessions: number;
  messages: number;
  memories: number;
  events: number;
  snapshots: number;
  bookmarks: number;
}

export interface TimelineComparison {
  leftBranchId: string;
  rightBranchId: string;
  leftOnly: LogEntry[];
  rightOnly: LogEntry[];
  sharedCount: number;
}
