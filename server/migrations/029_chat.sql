-- Chat per server dengan penjaga audit. Satu sesi aktif per server; sesi yang dihentikan penjaga (halted) terkunci permanen.
ALTER TABLE roles DROP CONSTRAINT IF EXISTS roles_role_check;
ALTER TABLE roles ADD CONSTRAINT roles_role_check CHECK (role IN ('setup','monitor','chat','audit'));

CREATE TABLE chat_sessions (
  id text PRIMARY KEY, server_id bigint NOT NULL REFERENCES servers(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'idle' CHECK (status IN ('idle','running','waiting_approval','halted','closed')),
  halt_reason text NOT NULL DEFAULT '', halted_at bigint, denies integer NOT NULL DEFAULT 0, tokens integer NOT NULL DEFAULT 0,
  token_budget integer NOT NULL DEFAULT 300000, created bigint NOT NULL, updated bigint NOT NULL
);
CREATE INDEX chat_sessions_server ON chat_sessions(server_id, created DESC);

CREATE TABLE chat_messages (
  id bigserial PRIMARY KEY, session_id text NOT NULL REFERENCES chat_sessions(id) ON DELETE CASCADE, ts bigint NOT NULL,
  role text NOT NULL CHECK (role IN ('user','assistant')), content text NOT NULL,
  hidden boolean NOT NULL DEFAULT false   -- true: pesan internal (hasil perintah, penolakan) yang dikirim ke model tetapi bukan ucapan pengguna
);
CREATE INDEX chat_messages_session ON chat_messages(session_id, id);

CREATE TABLE chat_commands (
  id bigserial PRIMARY KEY, session_id text NOT NULL REFERENCES chat_sessions(id) ON DELETE CASCADE, ts bigint NOT NULL, command text NOT NULL, purpose text NOT NULL DEFAULT '',
  class text NOT NULL CHECK (class IN ('read','change','blocked')),
  status text NOT NULL CHECK (status IN ('approved','pending_approval','rejected','running','done','failed','blocked','denied','halted')),
  audit_verdict text NOT NULL DEFAULT '' CHECK (audit_verdict IN ('','allow','deny','halt')), audit_reason text NOT NULL DEFAULT '',
  exit_code integer, stdout text NOT NULL DEFAULT '', stderr text NOT NULL DEFAULT '', started bigint, finished bigint, decided_by text
);
CREATE INDEX chat_commands_session ON chat_commands(session_id, id);
CREATE INDEX chat_commands_pending ON chat_commands(status) WHERE status = 'pending_approval';
