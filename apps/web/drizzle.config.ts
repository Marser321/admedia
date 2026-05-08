import { defineConfig } from "drizzle-kit";

const postgresUrl = process.env.DATABASE_URL || process.env.POSTGRES_URL;
const forcedDriver = process.env.APP_DATABASE_DRIVER;
const isPg =
  forcedDriver === "postgres" ||
  (!!postgresUrl && (postgresUrl.startsWith("postgres://") || postgresUrl.startsWith("postgresql://")));

export default defineConfig({
  schema: "./src/lib/db/schema.ts",
  out: "./drizzle",
  dialect: isPg ? "postgresql" : "sqlite",
  dbCredentials: {
    url: postgresUrl || "sqlite.db",
  },
});
