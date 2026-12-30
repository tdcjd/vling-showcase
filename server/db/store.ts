import { DatabaseSync } from 'node:sqlite';
import { readFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { randomUUID } from 'node:crypto';
import { roles } from '../demo-roles.ts';
import type { DemoMessage, DemoSession } from '../../shared/showcase.ts';
import { createRuntimeKvStore } from './runtime-kv-store.ts';

const now = () => new Date().toISOString();
export function openStore(file: string) {
  if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec('PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL;');
  db.exec('CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY) STRICT;');
  for (const [version, filename] of [[1,'001_initial.sql'],[30,'030_runtime_kv.sql']] as const) {
    if (!db.prepare('SELECT version FROM schema_migrations WHERE version=?').get(version)) {
      db.exec('BEGIN');
      try {
        db.exec(readFileSync(new URL('./migrations/'+filename, import.meta.url), 'utf8'));
        db.prepare('INSERT INTO schema_migrations VALUES (?)').run(version);
        db.exec('COMMIT');
      } catch (e) { db.exec('ROLLBACK'); throw e; }
    }
  }
  const kv = createRuntimeKvStore(db, now);
  for (const role of roles) {
    db.prepare('INSERT OR IGNORE INTO characters VALUES (?,?,?,?,?,?,?,?)')
      .run(role.id,role.name,role.description,'Demo character','','Neutral',now(),now());
    db.prepare('INSERT OR IGNORE INTO sessions VALUES (?,?,?)').run('session-'+role.id,role.id,now());
  }
  // Repair interrupted turns on restart.
  db.prepare("UPDATE messages SET status='stopped',updated_at=? WHERE status='pending'").run(now());

  function getSession(roleId: string): DemoSession | null {
    const role = roles.find(r => r.id === roleId);
    if (!role) return null;
    const sessionId = 'session-'+role.id;
    const messages = db.prepare('SELECT id,role,text,status FROM messages WHERE session_id=? AND character_id=? ORDER BY rowid').all(sessionId,roleId) as unknown as DemoMessage[];
    return { scope:{ worldId:role.worldId,characterId:role.id,sessionId,branchId:'main-'+role.worldId },role,messages };
  }
  function startTurn(session: DemoSession, text: string) {
    const t = now(), userId = randomUUID(), assistantId = randomUUID();
    db.exec('BEGIN IMMEDIATE');
    try {
      const insert = db.prepare('INSERT INTO messages VALUES (?,?,?,?,?,?,?,?,?,?)');
      insert.run(userId,session.scope.sessionId,session.scope.characterId,'user',text,'complete',null,null,t,t);
      insert.run(assistantId,session.scope.sessionId,session.scope.characterId,'assistant','','pending',userId,null,t,t);
      db.exec('COMMIT');
    } catch(e) { db.exec('ROLLBACK'); throw e; }
    return assistantId;
  }
  function finish(id: string, text: string, status: 'complete'|'stopped'|'failed', error?: string) {
    db.prepare("UPDATE messages SET text=?,status=?,error_code=?,updated_at=? WHERE id=? AND status='pending'")
      .run(text,status,status==='failed' ? error || 'internal' : null,now(),id);
  }
  function update(id: string, text: string) {
    db.prepare("UPDATE messages SET text=?,updated_at=? WHERE id=? AND status='pending'").run(text,now(),id);
  }
  return { getSession,startTurn,finish,update,kv,close:()=>db.close() };
}
export type Store = ReturnType<typeof openStore>;
