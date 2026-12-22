import assert from "node:assert/strict";
import { test } from "node:test";

import {
  findingsMatch,
  mergePanelReviews,
  parseModelList,
} from "../scripts/lib/panel.mjs";
import {
  mergeShardReviews,
  splitFilesIntoShards,
} from "../scripts/lib/shard.mjs";

const finding = (overrides = {}) => ({
  severity: "high",
  title: "Null deref",
  file: "a.js",
  line_start: 10,
  line_end: 12,
  body: "b",
  recommendation: "r",
  ...overrides,
});

test("parseModelList splits on whitespace/commas and dedupes", () => {
  assert.deepEqual(parseModelList("m1, m2  m3,m1"), ["m1", "m2", "m3"]);
  assert.deepEqual(parseModelList(null), []);
});

test("findingsMatch merges by overlapping lines with slack", () => {
  assert.equal(
    findingsMatch(finding(), finding({ line_start: 14, line_end: 15 })),
    true,
  );
  assert.equal(
    findingsMatch(finding(), finding({ line_start: 40 })),
    false,
  );
});

test("findingsMatch falls back to normalized title without line info", () => {
  assert.equal(
    findingsMatch(
      finding({ line_start: null }),
      finding({ line_start: null, title: "NULL DEREF!" }),
    ),
    true,
  );
  assert.equal(
    findingsMatch(finding({ line_start: null }), finding({ file: "b.js" })),
    false,
  );
});

test("mergePanelReviews counts consensus and sorts by foundBy then severity", () => {
  const merged = mergePanelReviews([
    {
      model: "m1",
      parsed: {
        verdict: "needs-attention",
        summary: "s",
        findings: [finding(), finding({ file: "b.js", title: "Other" })],
        next_steps: ["Fix it", "Add test"],
      },
    },
    {
      model: "m2",
      parsed: {
        verdict: "approve",
        summary: "s",
        findings: [finding({ line_start: 11 })],
        next_steps: ["fix it"],
      },
    },
  ]);

  assert.equal(merged.modelCount, 2);
  assert.equal(merged.verdict, "needs-attention");
  assert.equal(merged.findings.length, 2);
  assert.deepEqual(merged.findings[0].foundBy, ["m1", "m2"]);
  assert.deepEqual(merged.next_steps, ["Fix it", "Add test"]);
});

test("mergePanelReviews ignores failed runs entirely", () => {
  const merged = mergePanelReviews([{ model: "m1", parsed: null }]);
  assert.equal(merged.modelCount, 0);
  assert.equal(merged.verdict, "approve");
});

test("splitFilesIntoShards caps at file count, never empty groups", () => {
  assert.deepEqual(splitFilesIntoShards([], 4), []);
  assert.deepEqual(splitFilesIntoShards(["a"], 4), [["a"]]);
  const shards = splitFilesIntoShards(["a", "b", "c", "d", "e"], 3);
  assert.equal(shards.length, 3);
  assert.deepEqual(
    shards.flat().sort(),
    ["a", "b", "c", "d", "e"],
  );
  // n<1 clamps to a single non-empty group (normalizeShardCount rejects n<2 upstream).
  assert.deepEqual(splitFilesIntoShards(["a", "b"], 0), [["a", "b"]]);
});

test("mergeShardReviews concatenates findings, sorts by severity, dedupes steps", () => {
  const merged = mergeShardReviews([
    {
      verdict: "approve",
      summary: "shard1",
      findings: [finding({ severity: "low" })],
      next_steps: ["x"],
    },
    null,
    {
      verdict: "needs-attention",
      summary: "shard2",
      findings: [finding({ severity: "critical", file: "b.js" })],
      next_steps: ["X"],
    },
  ]);

  assert.equal(merged.verdict, "needs-attention");
  assert.equal(merged.findings.length, 2);
  assert.equal(merged.findings[0].severity, "critical");
  assert.deepEqual(merged.next_steps, ["x"]);
  assert.equal(merged.shardCount, 3);
  assert.equal(merged.failedCount, 1);
  assert.match(merged.summary, /shard1 shard2/);
});
