import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

/** Starts the real entry point on a free port and resolves once it says it is ready. */
async function startMain(dir) {
  const child = spawn(process.execPath, ["src/main.js"], {
    env: { ...process.env, GRILL_ARENA_PORT: "0", GRILL_ARENA_DIR: dir, GRILL_ARENA_PUBLIC_URL: "" },
    stdio: ["ignore", "pipe", "inherit"],
  });
  let output = "";
  child.stdout.setEncoding("utf8");
  while (!output.includes("grill-arena ready")) {
    const [chunk] = await once(child.stdout, "data");
    output += chunk;
  }
  return child;
}

for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) {
  test(`the server stops cleanly on ${signal} (the end of the Claude Code session may send SIGHUP)`, async () => {
    const dir = await mkdtemp(join(tmpdir(), "grill-main-"));
    try {
      const child = await startMain(dir);
      const exited = once(child, "exit");

      child.kill(signal);

      assert.deepEqual(await exited, [0, null]);
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
}
