import "dotenv/config";
import { Client } from "pg";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";

async function check(key, expectedRole, inspect) {
  const client = new Client({ connectionString: process.env[key], connectionTimeoutMillis: 10000 });
  try {
    await client.connect();
    assert.equal(client.connection.stream.authorized, true);
    await client.query(key === "DIRECT_URL" ? "BEGIN READ ONLY" : "BEGIN");
    try {
      const result = await client.query("SELECT current_user");
      assert.equal(result.rows[0].current_user, expectedRole);
      await inspect(client);
    } finally {
      await client.query("ROLLBACK");
    }
    console.log(key, "passed");
  } finally {
    await client.end();
  }
}

async function main() {
  const runtime = check("DATABASE_URL", "interview_runtime", client =>
    client.query(readFileSync(new URL("./constraints.sql", import.meta.url), "utf8")));
  const owner = check("DIRECT_URL", "postgres", async client => {
    const { rows } = await client.query(`
      SELECT c.relname, c.relrowsecurity AND EXISTS (
        SELECT FROM pg_policies p WHERE p.schemaname='app_private' AND p.tablename=c.relname
          AND p.roles=ARRAY['interview_runtime']::name[] AND p.cmd=CASE WHEN c.relname='question_bank_items' THEN 'SELECT' ELSE 'ALL' END
      ) AS secured,
      pg_has_role('interview_runtime', c.relowner, 'MEMBER') AS runtime_owner
      FROM pg_class c WHERE c.relnamespace='app_private'::regnamespace AND c.relkind='r'
      ORDER BY c.relname`);
    assert.deepEqual(rows.map(r => r.relname), ["ai_cache","ai_operations","ai_usage","answers","bookmarks","evaluations","interviews","question_bank_items","questions","users"]);
    assert.ok(rows.every(r => r.secured && !r.runtime_owner), "RLS or table ownership");
    const bank = await client.query(`SELECT
      has_table_privilege('interview_runtime','app_private.question_bank_items','SELECT') AS readable,
      has_table_privilege('interview_runtime','app_private.question_bank_items','INSERT,UPDATE,DELETE,TRUNCATE') AS writable`);
    assert.deepEqual(bank.rows[0], {readable:true, writable:false});
    const result = await client.query(`
      SELECT has_table_privilege('interview_runtime','public._prisma_migrations',
        'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER') AS ledger,
        has_schema_privilege('interview_runtime','app_private','CREATE') AS ddl,
        (SELECT bool_or(has_schema_privilege(role,'app_private','USAGE'))
         FROM unnest(ARRAY['anon','authenticated','service_role']) role) AS api_access,
        (SELECT count(DISTINCT migration_name) = 5 FROM public._prisma_migrations WHERE migration_name IN ('20261224000100_init', '20261224000200_clerk_identity','20261224000300_session_status','20261224000400_interview_configuration','20261225000500_ai')
          AND finished_at IS NOT NULL AND rolled_back_at IS NULL) AS applied`);
    assert.deepEqual(result.rows[0], {ledger:false, ddl:false, api_access:false, applied:true});
  });
  for (const [index, result] of (await Promise.allSettled([runtime, owner])).entries()) {
    if (result.status === "rejected") {
      const error = result.reason;
      console.error(["DATABASE_URL", "DIRECT_URL"][index], error.code || error.name);
      process.exitCode = 1;
    }
  }
}
main().catch(error => {
  console.error("Database verification failed:", error.code || error.name, error.code === "ERR_ASSERTION" ? error.message : "");
  process.exitCode = 1;
});
