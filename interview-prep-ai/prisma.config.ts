import "dotenv/config";
import { defineConfig } from "prisma/config";
import { databaseUrl } from "./src/lib/database-url";

const { DIRECT_URL, SHADOW_DATABASE_URL } = process.env;

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  datasource: {
    url: DIRECT_URL && databaseUrl("DIRECT_URL", DIRECT_URL),
    shadowDatabaseUrl: SHADOW_DATABASE_URL && databaseUrl("SHADOW_DATABASE_URL", SHADOW_DATABASE_URL),
  },
});
