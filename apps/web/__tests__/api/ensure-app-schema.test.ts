import Database from "better-sqlite3";
import { describe, expect, it } from "vitest";
import { ensureAppSchema, isMissingSqliteTableError } from "@/lib/db/ensure-app-schema";

describe("ensureAppSchema", () => {
  it("creates late-phase tables idempotently", () => {
    const sqlite = new Database(":memory:");
    sqlite.exec(`
      CREATE TABLE user (id TEXT PRIMARY KEY NOT NULL);
      CREATE TABLE conversation (id TEXT PRIMARY KEY NOT NULL);
    `);

    ensureAppSchema(sqlite);
    ensureAppSchema(sqlite);

    const tableNames = sqlite
      .prepare(
        "select name from sqlite_master where type = 'table' and name in ('auto_lesson_metric', 'skill_suggestion', 'security_event', 'request_metric') order by name",
      )
      .all()
      .map((row) => (row as { name: string }).name);

    expect(tableNames).toEqual([
      "auto_lesson_metric",
      "request_metric",
      "security_event",
      "skill_suggestion",
    ]);

    sqlite.close();
  });

  it("detects sqlite missing-table errors", () => {
    expect(isMissingSqliteTableError(new Error("SqliteError: no such table: security_event"))).toBe(
      true,
    );
    expect(isMissingSqliteTableError(new Error("different failure"))).toBe(false);
  });
});

