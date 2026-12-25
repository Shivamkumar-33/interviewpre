import test from "node:test";
import assert from "node:assert/strict";
import { readBody, RequestBodyError } from "../../src/lib/request-body.ts";

test("bounds streamed bytes without trusting Content-Length", async () => {
  const request = new Request("http://localhost", { method: "POST", body: "\u00e9\u00e9" });
  await assert.rejects(readBody(request, 3), error => error instanceof RequestBodyError && error.status === 413);
});

test("preserves UTF-8 and rejects missing bodies", async () => {
  assert.equal(await readBody(new Request("http://localhost", { method: "POST", body: "\u00e9" }), 2), "\u00e9");
  await assert.rejects(readBody(new Request("http://localhost")), error => error instanceof RequestBodyError && error.status === 400);
});
