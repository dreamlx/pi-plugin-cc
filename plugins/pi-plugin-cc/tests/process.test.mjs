import assert from "node:assert/strict";
import { test } from "node:test";

import { binaryAvailable, runCommand, terminateProcessTree } from "../scripts/lib/process.mjs";

test("runCommand reports status 1 (not a fake 0) when the binary is missing", () => {
  const result = runCommand("definitely-not-a-real-binary-xyz", ["--version"]);
  assert.equal(result.status, 1);
  assert.equal(result.error?.code, "ENOENT");
});

test("runCommand reports real exit status on failure", () => {
  const result = runCommand("node", ["-e", "process.exit(3)"]);
  assert.equal(result.error, null);
  assert.equal(result.status, 3);
});

test("binaryAvailable detects missing and working binaries", () => {
  assert.equal(
    binaryAvailable("definitely-not-a-real-binary-xyz").available,
    false,
  );
  assert.equal(binaryAvailable("node", ["--version"]).available, true);
});

test("terminateProcessTree skips non-finite pids", () => {
  const result = terminateProcessTree(Number.NaN);
  assert.deepEqual(result, { attempted: false, delivered: false, method: null });
});
