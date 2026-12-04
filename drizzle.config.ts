import { existsSync } from "node:fs";
import { defineConfig } from "drizzle-kit";

// Load .env so `npx drizzle-kit migrate` works on any OS without exporting variables first.
if (existsSync(".env")) process.loadEnvFile(".env");

export default defineConfig({
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: { url: process.env.DATABASE_URL! },
});
