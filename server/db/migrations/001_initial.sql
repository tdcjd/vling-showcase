CREATE TABLE characters (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  identity TEXT NOT NULL,
  personality TEXT NOT NULL,
  background TEXT NOT NULL,
  voice TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
) STRICT;

CREATE TABLE sessions (
  id TEXT PRIMARY KEY NOT NULL,
  character_id TEXT NOT NULL REFERENCES characters(id) ON DELETE RESTRICT,
  created_at TEXT NOT NULL,
  UNIQUE(id, character_id)
) STRICT;

CREATE TABLE messages (
  id TEXT PRIMARY KEY NOT NULL,
  session_id TEXT NOT NULL,
  character_id TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
  text TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pending', 'complete', 'stopped', 'failed')),
  reply_to TEXT UNIQUE,
  error_code TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE(id, session_id),
  FOREIGN KEY (session_id, character_id) REFERENCES sessions(id, character_id) ON DELETE RESTRICT,
  FOREIGN KEY (reply_to, session_id) REFERENCES messages(id, session_id) ON DELETE RESTRICT,
  CHECK ((role = 'user' AND reply_to IS NULL AND status = 'complete') OR
         (role = 'assistant' AND reply_to IS NOT NULL)),
  CHECK ((status = 'failed') = (error_code IS NOT NULL))
) STRICT;

CREATE INDEX messages_session ON messages(session_id);
CREATE UNIQUE INDEX one_pending_message_per_session ON messages(session_id) WHERE status = 'pending';
