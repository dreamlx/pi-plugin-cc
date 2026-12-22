import assert from "node:assert/strict";
import { test } from "node:test";

import {
  buildModelChain,
  describeFallback,
  runWithModelFallback,
} from "../scripts/lib/fallback.mjs";

test("buildModelChain dedupes primary and fallbacks, keeps null primary", () => {
  assert.deepEqual(buildModelChain("m1", ["m2", "m1", "m2", "m3"]), [
    "m1",
    "m2",
    "m3",
  ]);
  assert.deepEqual(buildModelChain(null, ["m1"]), [null, "m1"]);
  assert.deepEqual(buildModelChain(null, []), [null]);
});

test("runWithModelFallback returns first success without fallback attempts", async () => {
  const calls = [];
  const { result, attempts } = await runWithModelFallback(
    ["m1", "m2"],
    async (model) => {
      calls.push(model);
      return { status: 0 };
    },
  );
  assert.equal(result.status, 0);
  assert.deepEqual(calls, ["m1"]);
  assert.deepEqual(attempts, [{ model: "m1", status: 0, error: null }]);
});

test("runWithModelFallback retries the next model after a failure", async () => {
  const calls = [];
  const { result, attempts } = await runWithModelFallback(
    ["m1", "m2"],
    async (model) => {
      calls.push(model);
      return model === "m1"
        ? { status: 1, error: { message: "boom" } }
        : { status: 0 };
    },
    () => {},
  );
  assert.equal(result.status, 0);
  assert.deepEqual(calls, ["m1", "m2"]);
  assert.equal(attempts.length, 2);
  assert.match(describeFallback(attempts), /m1 failed \(boom\) -> succeeded/);
});

test("runWithModelFallback preserves throw when the chain is exhausted", async () => {
  await assert.rejects(
    runWithModelFallback(["m1"], async () => {
      throw new Error("hard crash");
    }),
    /hard crash/,
  );
});

test("runWithModelFallback converts a throw into a failed attempt mid-chain", async () => {
  const { result, attempts } = await runWithModelFallback(
    ["m1", "m2"],
    async (model) => {
      if (model === "m1") {
        throw new Error("thrown");
      }
      return { status: 0 };
    },
  );
  assert.equal(result.status, 0);
  assert.equal(attempts[0].status, 1);
  assert.match(attempts[0].error, /thrown/);
});

test("describeFallback returns null for single attempt", () => {
  assert.equal(
    describeFallback([{ model: "m1", status: 1, error: "e" }]),
    null,
  );
  assert.equal(describeFallback(null), null);
});
