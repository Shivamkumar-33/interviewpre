import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";
import { databaseUrl } from "./database-url";

type ClientKey = "DATABASE_URL" | "BANK_ADMIN_DATABASE_URL";
const globalForPrisma = globalThis as typeof globalThis & {
  databaseClients?: Partial<Record<ClientKey, PrismaClient>>;
};
const clients: Partial<Record<ClientKey, PrismaClient>> = process.env.NODE_ENV === "production" ? {}
  : (globalForPrisma.databaseClients ??= {});

function client(key: ClientKey) {
  const value = process.env[key];
  if (!value) throw new Error(`${key} is required for database access.`);
  return clients[key] ??= new PrismaClient({ adapter: new PrismaPg({
    connectionString: databaseUrl(key, value), max: key === "DATABASE_URL" ? 2 : 1,
    connectionTimeoutMillis: 10_000, idleTimeoutMillis: 30_000,
  }, { schema: "app_private" }) });
}

export const db = client("DATABASE_URL");
export const bankTable = () => client("BANK_ADMIN_DATABASE_URL").questionBankItem;
