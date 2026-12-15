/**
 * Applies the SQL migrations in ./drizzle over Neon's HTTP driver
 * (drizzle-kit push needs a websocket, which this setup doesn't use).
 *   npm run db:migrate
 */
import "./neon-local";
import { config } from "dotenv";
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { migrate } from "drizzle-orm/neon-http/migrator";

config({ path: [".env.development.local", ".env.local"] });

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set. See README → Local setup.");

migrate(drizzle(neon(url)), { migrationsFolder: "./drizzle" })
  .then(() => console.log("✓ Database schema is up to date"))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
