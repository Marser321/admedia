import { defineConfig } from "drizzle-kit";

const postgresUrl = process.env.DATABASE_URL || process.env.POSTGRES_URL;

export default defineConfig({
  schema: "./src/lib/db/schema.ts",
  out: "./drizzle",
  dialect: postgresUrl ? "postgresql" : "sqlite",
  dbCredentials: {
    url: postgresUrl || "sqlite.db",
  },
});
