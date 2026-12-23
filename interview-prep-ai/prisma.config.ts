import "dotenv/config";
import { resolve } from "node:path";
import { defineConfig } from "prisma/config";

// Prisma Migrate uses different CA parameter names from node-postgres.
const migrationUrl = process.env.DIRECT_URL && new URL(process.env.DIRECT_URL);
if (migrationUrl && migrationUrl.searchParams.get("sslmode") === "verify-full") {
  const ca = migrationUrl.searchParams.get("sslrootcert");
  if (!ca) throw new Error("DIRECT_URL requires a trusted root certificate");
  migrationUrl.searchParams.delete("sslrootcert");
  migrationUrl.searchParams.set("sslmode", "require");
  migrationUrl.searchParams.set("sslaccept", "strict");
  migrationUrl.searchParams.set("sslcert", resolve(ca));
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  datasource: {
    url: migrationUrl ? migrationUrl.toString() : undefined,
    shadowDatabaseUrl: process.env.SHADOW_DATABASE_URL,
  },
});
