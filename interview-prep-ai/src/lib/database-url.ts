import { resolve } from "node:path";

type Connection = "DATABASE_URL" | "BANK_ADMIN_DATABASE_URL" | "DIRECT_URL" | "SHADOW_DATABASE_URL";

export function databaseUrl(key: Connection, value: string) {
  const invalid = () => new Error(`Invalid ${key} database connection settings.`);
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    throw invalid();
  }
  const migration = key === "DIRECT_URL" || key === "SHADOW_DATABASE_URL";
  const role = url.username.split(".")[0];
  if (!["postgres:", "postgresql:"].includes(url.protocol) || !url.hostname || !role) throw invalid();
  if ((key === "DATABASE_URL" && role !== "interview_runtime") ||
      (key === "BANK_ADMIN_DATABASE_URL" && role !== "interview_bank_admin") ||
      (migration && ["interview_runtime", "interview_bank_admin"].includes(role))) throw invalid();

  const params = url.searchParams;
  for (const name of params.keys()) {
    if (!["schema", "sslmode", "sslrootcert"].includes(name) || params.getAll(name).length !== 1) throw invalid();
  }
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (local && !params.has("sslmode") && !params.has("sslrootcert")) return url.href;
  const ca = params.get("sslrootcert");
  if (params.get("sslmode") !== "verify-full" || !ca) throw invalid();
  if (migration) {
    // Prisma Migrate uses different CA and verification options than node-postgres.
    params.delete("sslrootcert");
    params.set("sslmode", "require");
    params.set("sslaccept", "strict");
    params.set("sslcert", resolve(ca));
  }
  return url.href;
}
