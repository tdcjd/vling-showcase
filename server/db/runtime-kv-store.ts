/**
 * 运行期长周期状态键值存储（SQLite 持久化）：
 * 用于保存「自然惦记」冷却时间戳、词条冷却轮次、角色目标演化进度、NPC 偶遇间隔等，
 * 避免云端重启或发版后状态归零。
 */
import type { DatabaseSync } from 'node:sqlite';

export function createRuntimeKvStore(db: DatabaseSync, now: () => string) {
  const selectOne = db.prepare(`SELECT value, updated_at AS updatedAt FROM runtime_kv WHERE namespace = ? AND key = ?`);
  const upsertOne = db.prepare(`
    INSERT INTO runtime_kv (namespace, key, value, updated_at)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(namespace, key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
  `);
  const deleteOne = db.prepare(`DELETE FROM runtime_kv WHERE namespace = ? AND key = ?`);
  const pruneBefore = db.prepare(`DELETE FROM runtime_kv WHERE namespace = ? AND updated_at < ?`);

  function get(namespace: string, key: string): string | null {
    const row = selectOne.get(namespace, key) as { value?: string } | undefined;
    return typeof row?.value === 'string' ? row.value : null;
  }

  function getNumber(namespace: string, key: string, fallback = 0): number {
    const raw = get(namespace, key);
    if (raw === null) return fallback;
    const n = Number(raw);
    return Number.isFinite(n) ? n : fallback;
  }

  function getJson<T>(namespace: string, key: string, fallback: T): T {
    const raw = get(namespace, key);
    if (raw === null) return fallback;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return fallback;
    }
  }

  function set(namespace: string, key: string, value: string): void {
    upsertOne.run(namespace, key, value, now());
  }

  function setNumber(namespace: string, key: string, value: number): void {
    upsertOne.run(namespace, key, String(value), now());
  }

  function setJson(namespace: string, key: string, value: unknown): void {
    upsertOne.run(namespace, key, JSON.stringify(value), now());
  }

  function remove(namespace: string, key: string): void {
    deleteOne.run(namespace, key);
  }

  function pruneOlderThan(namespace: string, cutoffIso: string): number {
    const res = pruneBefore.run(namespace, cutoffIso);
    return Number(res.changes ?? 0);
  }

  return {
    get,
    getNumber,
    getJson,
    set,
    setNumber,
    setJson,
    remove,
    pruneOlderThan,
  };
}
