-- Migration 030: 持久化运行期长周期状态（冷却时间戳、目标演化计数等），避免服务重启清零。
CREATE TABLE IF NOT EXISTS runtime_kv (
  namespace TEXT NOT NULL,
  key TEXT NOT NULL,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (namespace, key)
) STRICT;

CREATE INDEX IF NOT EXISTS idx_runtime_kv_ns_updated
  ON runtime_kv (namespace, updated_at);
