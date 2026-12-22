import assert from "node:assert/strict";
import { test } from "node:test";

import { parseArgs, splitRawArgumentString } from "../scripts/lib/args.mjs";

test("parseArgs separates values, booleans, and positionals", () => {
  const { options, positionals } = parseArgs(
    ["--model", "m1", "--write", "fix the bug", "--json"],
    {
      valueOptions: ["model"],
      booleanOptions: ["write", "json"],
    },
  );
  assert.deepEqual(options, { model: "m1", write: true, json: true });
  assert.deepEqual(positionals, ["fix the bug"]);
});

test("parseArgs supports inline --key=value and aliases", () => {
  const { options } = parseArgs(["--model=x", "-m", "y"], {
    valueOptions: ["model"],
    aliasMap: { m: "model" },
  });
  assert.equal(options.model, "y");
});

test("parseArgs stops option parsing after --", () => {
  const { positionals } = parseArgs(["--", "--not-a-flag"], {
    booleanOptions: [],
  });
  assert.deepEqual(positionals, ["--not-a-flag"]);
});

test("parseArgs throws on missing value", () => {
  assert.throws(
    () => parseArgs(["--model"], { valueOptions: ["model"] }),
    /Missing value for --model/,
  );
});

test("splitRawArgumentString handles quotes and escapes", () => {
  assert.deepEqual(splitRawArgumentString("a 'b  c' \"d\\\"e\" f"), [
    "a",
    "b  c",
    'd"e',
    "f",
  ]);
});
