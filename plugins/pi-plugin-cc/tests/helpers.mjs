// Test bootstrap: point CLAUDE_PLUGIN_DATA at a fresh temp dir so state
// helpers under test never touch real plugin state.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export function useTempPluginData(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "pi-plugin-test-"));
  const previous = process.env.CLAUDE_PLUGIN_DATA;
  process.env.CLAUDE_PLUGIN_DATA = dir;
  t.after(() => {
    if (previous === undefined) {
      delete process.env.CLAUDE_PLUGIN_DATA;
    } else {
      process.env.CLAUDE_PLUGIN_DATA = previous;
    }
    fs.rmSync(dir, { recursive: true, force: true });
  });
  return dir;
}
