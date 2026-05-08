import { drizzle as drizzleSqlite } from "drizzle-orm/better-sqlite3";
import { drizzle as drizzlePg } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import { existsSync } from "node:fs";
import { createRequire } from "node:module";
import { basename, join, resolve } from "node:path";
import { PostgresJsDatabase } from "drizzle-orm/postgres-js";
import * as schema from "./schema";
import { ensureAppSchema } from "./ensure-app-schema";

const require = createRequire(import.meta.url);

function resolveSqlitePath(): string {
  if (process.env.SQLITE_PATH) return process.env.SQLITE_PATH;
  if (basename(process.cwd()) === "web") return resolve(process.cwd(), "sqlite.db");

  const workspaceDb = resolve(process.cwd(), "apps/web/sqlite.db");
  if (existsSync(workspaceDb)) return workspaceDb;

  return join(process.cwd(), "sqlite.db");
}

const postgresUrl = process.env.DATABASE_URL || process.env.POSTGRES_URL;
const forcedDriver = process.env.APP_DATABASE_DRIVER;
const isPg =
  forcedDriver === "postgres" ||
  (!!postgresUrl && (postgresUrl.startsWith("postgres://") || postgresUrl.startsWith("postgresql://")));

if (forcedDriver === "postgres" && !postgresUrl) {
  throw new Error("APP_DATABASE_DRIVER=postgres requires DATABASE_URL or POSTGRES_URL.");
}

// Exportamos sqlite solo si no estamos en modo Postgres para evitar errores de inicialización
export const sqlite = !isPg
  ? new (require("better-sqlite3") as typeof import("better-sqlite3"))(resolveSqlitePath())
  : null;

if (sqlite) {
  ensureAppSchema(sqlite);
}

export type AppDb = PostgresJsDatabase<typeof schema> | ReturnType<typeof drizzleSqlite>;

export const db = (isPg 
  ? drizzlePg(postgres(postgresUrl!), { schema })
  : drizzleSqlite(sqlite!, { schema })) as any;
