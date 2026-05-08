import type Database from "better-sqlite3";

const APP_SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS auto_lesson_metric (
    id TEXT PRIMARY KEY NOT NULL,
    conversation_id TEXT NOT NULL REFERENCES conversation(id) ON DELETE CASCADE,
    close_reason TEXT NOT NULL,
    inactivity_sec INTEGER,
    semantic_signals TEXT,
    extracted_at INTEGER,
    curator_action TEXT,
    curated_at INTEGER
  )`,
  `CREATE TABLE IF NOT EXISTS skill_suggestion (
    id TEXT PRIMARY KEY NOT NULL,
    description TEXT NOT NULL,
    suggested_name TEXT NOT NULL UNIQUE,
    ghl_endpoint_guess TEXT,
    example_input TEXT,
    user_request_excerpt TEXT NOT NULL,
    source TEXT NOT NULL,
    occurrences INTEGER DEFAULT 1,
    status TEXT DEFAULT 'pending',
    reject_reason TEXT,
    generated_stub_path TEXT,
    location_id TEXT,
    user_id TEXT REFERENCES user(id),
    reviewed_by TEXT REFERENCES user(id),
    created_at INTEGER,
    reviewed_at INTEGER
  )`,
  `CREATE TABLE IF NOT EXISTS security_event (
    id TEXT PRIMARY KEY NOT NULL,
    type TEXT NOT NULL,
    user_id TEXT REFERENCES user(id),
    location_id TEXT,
    ip TEXT,
    user_agent TEXT,
    metadata TEXT,
    created_at INTEGER
  )`,
  `CREATE TABLE IF NOT EXISTS request_metric (
    id TEXT PRIMARY KEY NOT NULL,
    req_id TEXT NOT NULL,
    endpoint TEXT NOT NULL,
    method TEXT NOT NULL,
    status INTEGER NOT NULL,
    duration_ms INTEGER NOT NULL,
    user_id TEXT,
    location_id TEXT,
    error_message TEXT,
    created_at INTEGER
  )`,
  `CREATE TABLE IF NOT EXISTS skill_usage_metric (
    id TEXT PRIMARY KEY NOT NULL,
    skill_name TEXT NOT NULL,
    date TEXT NOT NULL,
    invocations INTEGER DEFAULT 0,
    success_count INTEGER DEFAULT 0,
    error_count INTEGER DEFAULT 0,
    total_duration_ms INTEGER DEFAULT 0,
    reformulations_after INTEGER DEFAULT 0
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS skill_date_idx ON skill_usage_metric (skill_name, date)`,
  `CREATE TABLE IF NOT EXISTS snapshot_draft (
    id TEXT PRIMARY KEY NOT NULL,
    location_id TEXT NOT NULL,
    base_snapshot_id TEXT NOT NULL,
    override_json TEXT NOT NULL,
    updated_at INTEGER
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS loc_snapshot_idx ON snapshot_draft (location_id, base_snapshot_id)`,
  `CREATE TABLE IF NOT EXISTS webhook_event (
    id TEXT PRIMARY KEY NOT NULL,
    type TEXT NOT NULL,
    location_id TEXT NOT NULL,
    payload TEXT NOT NULL,
    signature TEXT,
    status TEXT DEFAULT 'pending',
    attempts INTEGER DEFAULT 0,
    last_error TEXT,
    received_at INTEGER NOT NULL,
    processed_at INTEGER
  )`,
  `CREATE TABLE IF NOT EXISTS prompt_version (
    id TEXT PRIMARY KEY NOT NULL,
    file_name TEXT NOT NULL,
    version INTEGER NOT NULL,
    content TEXT NOT NULL,
    content_hash TEXT NOT NULL,
    created_by TEXT REFERENCES user(id),
    created_at INTEGER,
    is_current INTEGER DEFAULT 0,
    changelog TEXT
  )`,
  `CREATE TABLE IF NOT EXISTS learning_proposal (
    id TEXT PRIMARY KEY NOT NULL,
    type TEXT NOT NULL,
    target_file TEXT,
    diff TEXT NOT NULL,
    rationale TEXT NOT NULL,
    evidence_json TEXT NOT NULL,
    generated_at INTEGER,
    status TEXT DEFAULT 'pending',
    reject_reason TEXT,
    reviewed_by TEXT REFERENCES user(id),
    reviewed_at INTEGER,
    applied_version_id TEXT
  )`,
  // Phase 33 T-33.1B: switch rápido entre cuentas guardadas
  `CREATE TABLE IF NOT EXISTS saved_location (
    id TEXT PRIMARY KEY NOT NULL,
    user_id TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE,
    location_id TEXT NOT NULL,
    label TEXT NOT NULL,
    ghl_access_token TEXT,
    is_active INTEGER DEFAULT 0,
    created_at INTEGER,
    last_used_at INTEGER
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS saved_loc_user_loc_idx ON saved_location (user_id, location_id)`,
];

export function ensureAppSchema(sqlite: Database.Database): void {
  sqlite.exec(APP_SCHEMA_STATEMENTS.join(";\n"));
}

export function isMissingSqliteTableError(error: unknown): boolean {
  return error instanceof Error && /no such table:/i.test(error.message);
}
