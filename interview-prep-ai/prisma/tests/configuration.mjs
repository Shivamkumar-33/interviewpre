import test from "node:test";
import assert from "node:assert/strict";
import { configuration, sessionFields } from "../../src/features/interviews/config.ts";

const config = {
  source: "CURATED", mode: "TECHNICAL", sessionMode: "PRACTICE", topic: "JavaScript",
  format: "MCQ", difficulty: "EASY", questionCount: 5,
};

test("validates interview mode, format, count, timing, and unexpected input", () => {
  assert.deepEqual(sessionFields(configuration.parse(config)).formats, ["MCQ"]);
  for (const invalid of [
    { mode: "DEBUGGING" }, { questionCount: 6 }, { duration: 30 },
    { sessionMode: "MOCK_INTERVIEW" }, { userId: "unexpected" },
  ]) {
    assert.equal(configuration.safeParse({ ...config, ...invalid }).success, false);
  }
  assert.equal(configuration.safeParse({ ...config, sessionMode: "MOCK_INTERVIEW", duration: 30 }).success, true);
});
