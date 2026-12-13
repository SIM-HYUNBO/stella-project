CREATE SCHEMA IF NOT EXISTS wagie_chat_migration;
REVOKE ALL ON SCHEMA wagie_chat_migration FROM PUBLIC;

CREATE TABLE IF NOT EXISTS wagie_chat_migration.snapshots (
  id uuid PRIMARY KEY,
  source_project text NOT NULL,
  read_seconds bigint NOT NULL,
  read_nanos integer NOT NULL CHECK (read_nanos BETWEEN 0 AND 999999999),
  room_count bigint NOT NULL CHECK (room_count >= 0),
  message_count bigint NOT NULL CHECK (message_count >= 0),
  UNIQUE (source_project, read_seconds, read_nanos)
);

CREATE TABLE IF NOT EXISTS wagie_chat_migration.rooms (
  snapshot_id uuid NOT NULL REFERENCES wagie_chat_migration.snapshots (id),
  kind text NOT NULL CHECK (kind IN ('group', 'meeting')),
  firestore_id text NOT NULL,
  members text[] NOT NULL,
  payload jsonb NOT NULL,
  PRIMARY KEY (snapshot_id, kind, firestore_id),
  CHECK (to_jsonb(members) = COALESCE(NULLIF(payload->'members', 'null'::jsonb), '[]'::jsonb))
);

CREATE TABLE IF NOT EXISTS wagie_chat_migration.messages (
  snapshot_id uuid NOT NULL,
  kind text NOT NULL,
  room_id text NOT NULL,
  firestore_id text NOT NULL,
  from_nickname text,
  created_seconds bigint,
  created_nanos integer CHECK (created_nanos BETWEEN 0 AND 999999999),
  read_by text[] NOT NULL,
  payload jsonb NOT NULL,
  PRIMARY KEY (snapshot_id, kind, room_id, firestore_id),
  FOREIGN KEY (snapshot_id, kind, room_id)
    REFERENCES wagie_chat_migration.rooms (snapshot_id, kind, firestore_id),
  CHECK ((created_seconds IS NULL) = (created_nanos IS NULL)),
  CHECK (to_jsonb(read_by) = COALESCE(NULLIF(payload->'readBy', 'null'::jsonb), '[]'::jsonb))
);

CREATE INDEX IF NOT EXISTS wagie_chat_migration_messages_order
  ON wagie_chat_migration.messages
  (snapshot_id, kind, room_id, created_seconds DESC NULLS LAST, created_nanos DESC NULLS LAST, firestore_id DESC);

REVOKE ALL ON ALL TABLES IN SCHEMA wagie_chat_migration FROM PUBLIC;
