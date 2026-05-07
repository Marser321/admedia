import { drizzle as drizzleSqlite } from "drizzle-orm/better-sqlite3";
import { drizzle as drizzlePg } from "drizzle-orm/postgres-js";
import Database from "better-sqlite3";
import postgres from "postgres";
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

const postgresUrl = process.env.DATABASE_URL || process.env.POSTGRES_URL;
const isPg = !!postgresUrl && (postgresUrl.startsWith("postgres://") || postgresUrl.startsWith("postgresql://"));

// Exportamos sqlite solo si no estamos en modo Postgres para evitar errores de inicialización
export const sqlite = !isPg ? new Database(resolveSqlitePath()) : null;

if (sqlite) {
  ensureAppSchema(sqlite);
}

import { PostgresJsDatabase } from "drizzle-orm/postgres-js";

export type AppDb = PostgresJsDatabase<typeof schema> | ReturnType<typeof drizzleSqlite>;

export const db = (isPg 
  ? drizzlePg(postgres(postgresUrl!), { schema })
  : drizzleSqlite(sqlite!, { schema })) as any;
