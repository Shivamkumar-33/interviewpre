import test from "node:test";
import assert from "node:assert/strict";
import { assess } from "../../src/features/interviews/evaluation.ts";

test("weights validated descriptive and code scores on the server", () => {
  const base = { id: crypto.randomUUID(), strengths: [], weaknesses: [], missing: [],
    practiceTopics: [], feedback: "Explain the edge cases.", improvedAnswer: "Example" };
  const scores = { correctness: 100, understanding: 80, completeness: 50, clarity: 90, examples: 0 };
  assert.equal(assess({ ...base, scores }, "DESCRIPTIVE").overallScore, 79);
  assert.equal(assess({ ...base, scores: { correctness: 100, edgeCases: 0, completeness: 50, clarity: 90 } }, "CODE_DEBUGGING").overallScore, 69);
  assert.equal(assess({ ...base, scores: { ...scores, examples: 101 } }, "DESCRIPTIVE"), undefined);
  assert.equal(assess({ ...base, scores, overallScore: 100 }, "DESCRIPTIVE"), undefined);
  assert.equal(assess({ ...base, scores, improvedAnswer: "x".repeat(1001) }, "DESCRIPTIVE"), undefined);
  assert.equal(assess({ ...base, scores }, "CODE_COMPLETION"), undefined);
});
