import assert from "node:assert/strict";
import { test } from "node:test";

import fs from "node:fs";
import path from "node:path";

import { useTempPluginData } from "./helpers.mjs";
import {
  defaultState,
  generateJobId,
  getConfig,
  listJobs,
  loadState,
  resolveJobsDir,
  resolveStateDir,
  resolveStateFile,
  saveState,
  setConfig,
  upsertJob,
  writeJobFile,
} from "../scripts/lib/state.mjs";

test("saveState/loadState round-trips jobs and config", (t) => {
  useTempPluginData(t);
  const cwd = process.cwd();

  saveState(cwd, {
    config: { stopReviewGate: true },
    jobs: [{ id: "task-1", status: "running" }],
  });

  const state = loadState(cwd);
  assert.equal(state.version, 1);
  assert.equal(state.config.stopReviewGate, true);
  assert.equal(state.jobs.length, 1);
  assert.equal(state.jobs[0].id, "task-1");
});

test("loadState falls back to defaults on corrupted state file", (t) => {
  useTempPluginData(t);
  const cwd = process.cwd();

  fs.mkdirSync(path.dirname(resolveStateFile(cwd)), { recursive: true });
  fs.writeFileSync(resolveStateFile(cwd), "{not json", "utf8");

  const state = loadState(cwd);
  assert.deepEqual(state, defaultState());
});

test("upsertJob adds then patches, refreshing updatedAt", (t) => {
  useTempPluginData(t);
  const cwd = process.cwd();

  upsertJob(cwd, { id: "task-1", status: "queued", title: "Pi Task" });
  upsertJob(cwd, { id: "task-1", status: "running" });

  const jobs = listJobs(cwd);
  assert.equal(jobs.length, 1);
  assert.equal(jobs[0].status, "running");
  assert.equal(jobs[0].title, "Pi Task");
  assert.ok(jobs[0].createdAt && jobs[0].updatedAt);
});

test("saveState removes job + log files of jobs absent from previousJobs", (t) => {
  useTempPluginData(t);
  const cwd = process.cwd();

  const keep = { id: "task-keep", status: "running" };
  const drop = {
    id: "task-drop",
    status: "running",
    logFile: path.join(resolveStateDir(cwd), "task-drop.log"),
  };
  saveState(cwd, { jobs: [keep, drop] }, [keep, drop]);
  writeJobFile(cwd, drop.id, drop);
  fs.writeFileSync(drop.logFile, "log", "utf8");

  saveState(cwd, { jobs: [keep] }, [keep, drop]);

  assert.equal(fs.existsSync(resolveJobsDir(cwd) + "/task-drop.json"), false);
  assert.equal(fs.existsSync(drop.logFile), false);
  assert.equal(fs.existsSync(resolveJobsDir(cwd) + "/task-keep.json"), false);
  const state = loadState(cwd);
  assert.deepEqual(
    state.jobs.map((job) => job.id),
    ["task-keep"],
  );
});

test("pruneJobs caps state at MAX_JOBS and drops the oldest", (t) => {
  useTempPluginData(t);
  const cwd = process.cwd();

  const jobs = [];
  for (let i = 0; i < 51; i += 1) {
    jobs.push({
      id: `task-${i}`,
      status: "completed",
      updatedAt: new Date(Date.now() + i * 1000).toISOString(),
    });
  }
  saveState(cwd, { jobs }, jobs);

  const state = loadState(cwd);
  assert.equal(state.jobs.length, 50);
  assert.equal(state.jobs.some((job) => job.id === "task-0"), false);
  assert.equal(state.jobs.some((job) => job.id === "task-50"), true);
});

test("setConfig/getConfig persist across reload", (t) => {
  useTempPluginData(t);
  const cwd = process.cwd();

  setConfig(cwd, "stopReviewGate", true);
  assert.equal(getConfig(cwd).stopReviewGate, true);
});

test("generateJobId is prefixed and unique", () => {
  const a = generateJobId("task");
  const b = generateJobId("task");
  assert.match(a, /^task-/);
  assert.notEqual(a, b);
});

test("atomic write leaves no temp files behind", (t) => {
  useTempPluginData(t);
  const cwd = process.cwd();

  for (let i = 0; i < 20; i += 1) {
    saveState(cwd, { jobs: [{ id: `task-${i}`, status: "completed" }] }, []);
    writeJobFile(cwd, `task-${i}`, { id: `task-${i}` });
  }

  const stateDir = path.dirname(resolveStateFile(cwd));
  const stray = fs
    .readdirSync(stateDir, { recursive: true })
    .filter((name) => String(name).endsWith(".tmp"));
  assert.deepEqual(stray, []);
});
