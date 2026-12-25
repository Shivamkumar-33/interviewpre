import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { createServer } from "node:http";
import { once } from "node:events";
import { setTimeout as delay } from "node:timers/promises";
import test from "node:test";
import { Client } from "pg";
import { Webhook } from "standardwebhooks";

// This exercises the production route and SDK against a local provider fixture.
test("Clerk delivery, reconciliation and retention", { timeout: 20000 }, async t => {
  const connectionString = process.env.TEST_DATABASE_URL;
  assert.ok(connectionString && new URL(connectionString).hostname === "127.0.0.1",
    "Set TEST_DATABASE_URL to a migrated, disposable loopback database");
  const owner = new URL(connectionString);
  assert.match(owner.pathname, /_test$/);
  const runtime = new URL(process.env.TEST_RUNTIME_DATABASE_URL);
  assert.equal(runtime.host, owner.host);
  assert.equal(runtime.pathname, owner.pathname);
  const db = new Client({ connectionString });
  await db.connect();
  const identities = [randomUUID(), randomUUID()].map(id => "user_" + id);
  t.after(async () => {
    try { await db.query("DELETE FROM app_private.users WHERE clerk_id = ANY($1)", [identities]); }
    finally { await db.end(); }
  });
  const email = randomUUID() + "@example.test";
  let version = 10;
  let verified = true;
  const provider = createServer((req, res) => {
    const id = req.url.split("/").pop();
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ object: "user", id, updated_at: version, first_name: "Version " + version,
      primary_email_address_id: "primary", email_addresses: [{ linked_to: [], id: "primary", email_address: email,
        verification: { status: verified ? "verified" : "unverified" } }] }));
  });
  provider.listen(0, "127.0.0.1");
  await once(provider, "listening");
  t.after(() => { provider.closeAllConnections(); provider.close(); });
  const reservation = createServer();
  reservation.listen(0, "127.0.0.1");
  await once(reservation, "listening");
  const port = reservation.address().port;
  await new Promise(resolve => reservation.close(resolve));
  const origin = "http://127.0.0.1:" + port;
  const secret = "whsec_" + randomBytes(32).toString("base64");
  const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(port), "-H", "127.0.0.1"], {
    windowsHide: true, stdio: "inherit", env: { ...process.env, DATABASE_URL: runtime.href,
      APP_ORIGIN: origin, CLERK_TELEMETRY_DISABLED: "1", CLERK_API_URL: "http://127.0.0.1:" + provider.address().port,
      CLERK_SECRET_KEY: "sk_test_" + randomBytes(24).toString("hex"),
      NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: "pk_test_" + Buffer.from("fixture.clerk.accounts.dev$").toString("base64"),
      CLERK_WEBHOOK_SIGNING_SECRET: secret },
  });
  t.after(() => { server.kill(); });
  for (let i = 0; i < 60; i++) {
    if (server.exitCode !== null) throw Error("Test web server exited");
    if (await fetch(origin).then(r => r.ok, () => false)) break;
    await delay(200);
  }
  for (const path of ["/dashboard", "/interviews/new", "/question-bank", "/debugging",
    "/mock-interviews", "/resume-interview", "/history", "/analytics", "/bookmarks",
    "/study-plan", "/settings"]) {
    const session = await fetch(origin + path, { redirect: "manual" });
    assert.ok([303, 307].includes(session.status), path);
    assert.equal(new URL(session.headers.get("location"), origin).pathname, "/login", path);
  }
  assert.equal((await fetch(origin + "/api/private-test")).status, 401);
  assert.equal((await fetch(origin + "/api/interviews", { method: "POST" })).status, 401);
  for (const method of ["GET", "PATCH"]) {
    assert.equal((await fetch(origin + "/api/interviews/" + randomUUID(), { method })).status, 401);
  }
  assert.equal((await fetch(origin + "/api/interviews", { headers: { cookie: "__session=invalid" } })).status, 401);
  assert.equal((await fetch(origin + "/api/question-bank", { method: "POST" })).status, 401);
  const signer = new Webhook(secret);
  async function deliver(type, id, valid = true, now = new Date()) {
    const body = JSON.stringify({ type, data: { id } });
    const message = randomUUID();
    return (await fetch(origin + "/api/webhooks/clerk", { method: "POST", body,
      headers: { "svix-id": message, "svix-timestamp": String(Math.floor(now.getTime()/1000)),
        "svix-signature": valid ? signer.sign(message, now, body) : "invalid" } })).status;
  }
  async function row(id) {
    return (await db.query("SELECT * FROM app_private.users WHERE clerk_id=$1", [id])).rows[0];
  }
  const [first, second] = identities;
  assert.equal(await deliver("user.created", first, false), 400);
  assert.equal(await deliver("user.created", first, true, new Date(Date.now() - 600_000)), 400);
  assert.equal(await deliver("user.updated", 42), 400);
  assert.equal(await deliver("user.deleted", ""), 400);
  verified = false;
  assert.equal(await deliver("user.created", first), 204);
  assert.equal(await row(first), undefined);
  verified = true;
  assert.deepEqual(await Promise.all([deliver("user.created", first), deliver("user.updated", first)]), [204, 204]);
  const original = await row(first);
  assert.equal(original.email, email);
  version++;
  assert.equal(await deliver("user.updated", first), 204);
  version--;
  assert.equal(await deliver("user.created", first), 204);
  assert.equal((await row(first)).name, "Version 11");
  assert.equal(await deliver("user.created", second), 204);
  assert.equal(await row(second), undefined);
  assert.equal(await deliver("user.deleted", second), 204);
  assert.equal(await deliver("user.created", second), 204);
  assert.ok((await row(second)).deleted_at);
  assert.deepEqual(await Promise.all([deliver("user.deleted", first), deliver("user.updated", first)]), [204, 204]);
  assert.equal(await deliver("user.deleted", first), 204);
  const deleted = await row(first);
  assert.equal(deleted.id, original.id);
  assert.ok(deleted.deleted_at);
  assert.equal(deleted.email, null);
  assert.equal(deleted.name, null);
  assert.equal(deleted.image_url, null);
  assert.equal(await deliver("user.updated", first), 204);
  assert.ok((await row(first)).deleted_at);
});
