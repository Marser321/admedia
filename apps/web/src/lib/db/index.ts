import { drizzle } from "drizzle-orm/better-sqlite3";
import Database from "better-sqlite3";
import { existsSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import * as schema from "./schema";
import { ensureAppSchema } from "./ensure-app-schema";

function resolveSqlitePath(): string {
  if (process.env.SQLITE_PATH) return process.env.SQLITE_PATH;
  if (basename(process.cwd()) === "web") return resolve(process.cwd(), "sqlite.db");

  const workspaceDb = resolve(process.cwd(), "apps/web/sqlite.db");
  if (existsSync(workspaceDb)) return workspaceDb;

  return join(process.cwd(), "sqlite.db");
}

export const sqlite = new Database(resolveSqlitePath());
ensureAppSchema(sqlite);
export const db = drizzle(sqlite, { schema });
