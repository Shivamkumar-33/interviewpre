import assert from "node:assert/strict";
import test from "node:test";
import { databaseUrl } from "../../src/lib/database-url.ts";

const hosted = "postgresql://interview_runtime@db.example.test/app";
const tls = "sslmode=verify-full&sslrootcert=prisma/supabase-ca.crt";

test("runtime and bank admin require their respective login and verified TLS", () => {
  assert.equal(databaseUrl("DATABASE_URL", hosted + "?" + tls), hosted + "?" + tls);
  assert.throws(() => databaseUrl("BANK_ADMIN_DATABASE_URL", hosted + "?" + tls));
  for (const options of ["", "sslmode=require", "sslmode=verify-full", tls + "&sslmode=disable", tls + "&ssl=false"]) {
    assert.throws(() => databaseUrl("DATABASE_URL", hosted + "?" + options));
  }
  assert.throws(() => databaseUrl("DATABASE_URL", "postgresql://interview_runtime@localhost/app?host=remote.example"));
});

test("migration and shadow connections use strict Prisma certificate settings", () => {
  for (const key of ["DIRECT_URL", "SHADOW_DATABASE_URL"]) {
    const owner = hosted.replace("interview_runtime", "postgres");
    const params = new URL(databaseUrl(key, owner + "?" + tls)).searchParams;
    assert.equal(params.get("sslaccept"), "strict");
    assert.equal(params.get("sslmode"), "require");
    assert.ok(params.get("sslcert")?.endsWith("supabase-ca.crt"));
    assert.throws(() => databaseUrl(key, owner));
    assert.throws(() => databaseUrl(key, hosted + "?" + tls));
    assert.doesNotThrow(() => databaseUrl(key, "postgresql://postgres@127.0.0.1/test"));
  }
});
