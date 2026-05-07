import { vi } from "vitest";

// Mock next/server
vi.mock("next/server", () => ({
  NextResponse: {
    json: (data: any, init?: any) => {
      const res = new Response(JSON.stringify(data), init);
      (res as any).json = async () => data;
      return res;
    },
  },
}));

// Mocking auth-guard to control the session
vi.mock("@/lib/auth-guard", async (importOriginal) => {
  const actual = await importOriginal<any>();
  return {
    ...actual,
    getAuthedSession: vi.fn(),
  };
});

// Mocking the database to use an in-memory instance
vi.mock("@/lib/db", async () => {
  const { drizzle } = await import("drizzle-orm/better-sqlite3");
  const DatabaseModule = await import("better-sqlite3");
  // @ts-ignore
  const Database = DatabaseModule.default || DatabaseModule;
  const schema = await import("@/lib/db/schema");
  const { ensureAppSchema } = await import("@/lib/db/ensure-app-schema");
  const sqlite = new Database(":memory:");
  const db = drizzle(sqlite, { schema });
  
  // Create tables in-memory - Very permissive for tests
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS user (
      id TEXT PRIMARY KEY,
      email TEXT,
      name TEXT,
      role TEXT,
      location_id TEXT,
      hashed_password TEXT,
      ghl_access_token TEXT,
      ghl_refresh_token TEXT,
      ghl_expires_at INTEGER,
      ghl_scopes TEXT,
      emailVerified INTEGER,
      image TEXT
    );
    CREATE TABLE IF NOT EXISTS request_metric (
      id TEXT PRIMARY KEY,
      req_id TEXT NOT NULL,
      endpoint TEXT NOT NULL,
      method TEXT NOT NULL,
      status INTEGER NOT NULL,
      duration_ms INTEGER NOT NULL,
      user_id TEXT,
      location_id TEXT,
      error_message TEXT,
      created_at INTEGER
    );
    CREATE TABLE IF NOT EXISTS conversation (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      location_id TEXT,
      title TEXT,
      created_at INTEGER,
      last_message_at INTEGER,
      closed_at INTEGER,
      close_reason TEXT,
      lesson_extracted_at INTEGER
    );
    CREATE TABLE IF NOT EXISTS message (
      id TEXT PRIMARY KEY,
      conversation_id TEXT,
      role TEXT,
      content TEXT,
      tool_calls TEXT,
      created_at INTEGER
    );
    CREATE TABLE IF NOT EXISTS lesson (
      id TEXT PRIMARY KEY,
      title TEXT,
      problem TEXT,
      context TEXT,
      steps_applied TEXT,
      skills_used TEXT,
      outcome TEXT,
      risks TEXT,
      tags TEXT,
      visibility TEXT,
      confidence INTEGER,
      status TEXT,
      location_id TEXT,
      source_conversation_id TEXT,
      approved_by TEXT,
      created_at INTEGER,
      approved_at INTEGER
    );
    CREATE TABLE IF NOT EXISTS custom_snapshot (
      id TEXT PRIMARY KEY,
      base_snapshot_id TEXT,
      base_version INTEGER,
      name TEXT,
      description TEXT,
      schema_json TEXT,
      location_id TEXT,
      created_by TEXT,
      created_at INTEGER,
      updated_at INTEGER
    );
    CREATE TABLE IF NOT EXISTS action_log (
      id TEXT PRIMARY KEY,
      conversation_id TEXT,
      location_id TEXT,
      type TEXT,
      status TEXT,
      method TEXT,
      endpoint TEXT,
      params TEXT,
      result TEXT,
      duration INTEGER,
      created_at INTEGER
    );
    CREATE TABLE IF NOT EXISTS snapshot_deployment (
      id TEXT PRIMARY KEY,
      location_id TEXT,
      snapshot_id TEXT,
      version INTEGER,
      status TEXT,
      deployed_at INTEGER,
      deployed_by TEXT,
      manifest TEXT
    );
    CREATE TABLE IF NOT EXISTS auto_lesson_metric (
      id TEXT PRIMARY KEY,
      conversation_id TEXT,
      close_reason TEXT,
      inactivity_sec INTEGER,
      semantic_signals TEXT,
      extracted_at INTEGER,
      curator_action TEXT,
      curated_at INTEGER
    );
  `);
  ensureAppSchema(sqlite);
  return { db };
});
