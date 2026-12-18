#!/usr/bin/env node
// Runs tests/test_validator_runtime.mjs as several processes at once.
//
// Each test in that file spawns the validator against its own temp copy of the
// repo and waits for it, so one process runs them strictly one after another.
// The tests share nothing, so this starts one process per slice and lets the
// test file pick its slice from VALIDATOR_RUNTIME_SHARD.
//
//   node scripts/run-validator-runtime.mjs        up to 4 slices, one per core
//   VALIDATOR_RUNTIME_SHARDS=1 node scripts/...   one process, the old behavior

import { spawn } from "node:child_process";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repoRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const testFile = path.join("tests", "test_validator_runtime.mjs");

function shardCount() {
  const requested = process.env.VALIDATOR_RUNTIME_SHARDS;
  if (requested === undefined || requested === "") {
    return Math.max(1, Math.min(4, os.availableParallelism()));
  }
  if (!/^[1-9]\d*$/.test(requested)) {
    throw new Error(`VALIDATOR_RUNTIME_SHARDS must be a positive whole number, got "${requested}"`);
  }
  return Number(requested);
}

function runShard(index, total) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, ["--test", testFile], {
      cwd: repoRoot,
      env: { ...process.env, VALIDATOR_RUNTIME_SHARD: `${index}/${total}` },
      stdio: ["ignore", "pipe", "pipe"]
    });
    const chunks = [];
    child.stdout.on("data", (chunk) => chunks.push(chunk));
    child.stderr.on("data", (chunk) => chunks.push(chunk));
    child.on("error", (error) => resolve({ index, code: 1, output: `${error.stack}\n` }));
    child.on("close", (code, signal) => {
      resolve({ index, code: code ?? 1, signal, output: Buffer.concat(chunks).toString("utf8") });
    });
  });
}

const total = shardCount();
const started = Date.now();
const results = await Promise.all(
  Array.from({ length: total }, (_, offset) =>
    runShard(offset + 1, total).then((result) => {
      // Print a slice only once it has finished, so the logs do not interleave.
      const outcome = result.code === 0 ? "passed" : `failed (exit ${result.signal ?? result.code})`;
      process.stdout.write(`\n=== validator-runtime slice ${result.index}/${total} ${outcome} ===\n${result.output}`);
      return result;
    })
  )
);

const failed = results.filter((result) => result.code !== 0).map((result) => result.index);
const seconds = Math.round((Date.now() - started) / 1000);
if (failed.length > 0) {
  console.error(`\nvalidator-runtime: slice ${failed.join(", ")} of ${total} failed after ${seconds}s`);
  process.exit(1);
}
console.log(`\nvalidator-runtime: all ${total} slices passed in ${seconds}s`);
