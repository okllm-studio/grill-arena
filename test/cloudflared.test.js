import { test } from "node:test";
import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { PassThrough } from "node:stream";
import { mkdtemp, writeFile, chmod, mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { cloudflaredOpener, findInPath, locateCloudflared } from "../src/cloudflared.js";

/** A fake `cloudflared` child process: the test writes its log lines and decides when it ends. */
function fakeChild() {
  const child = new EventEmitter();
  child.stdout = new PassThrough();
  child.stderr = new PassThrough();
  child.pid = 4321;
  child.exitCode = null;
  child.signals = [];
  child.kill = (signal = "SIGTERM") => {
    child.signals.push(signal);
    child.end(null, signal);
    return true;
  };
  child.log = (line) => child.stderr.write(`2026-12-19T10:00:00Z INF ${line}\n`);
  child.end = (code, signal = null) => {
    if (child.exitCode !== null || child.signalCode) return;
    child.exitCode = code;
    child.signalCode = signal;
    setImmediate(() => child.emit("exit", code, signal));
  };
  return child;
}

/** A spawn recording its calls and handing out fake children. */
function fakeSpawn() {
  const calls = [];
  const spawn = (command, args) => {
    const child = fakeChild();
    calls.push({ command, args, child });
    return child;
  };
  return { spawn, calls };
}

const quickTunnelLog = (child, address = "https://some-random-words.trycloudflare.com") => {
  child.log("Requesting new quick Tunnel on trycloudflare.com...");
  child.log("+--------------------------------------------------------------------------------------------+");
  child.log("|  Your quick Tunnel has been created! Visit it at (it may take some time to be reachable):  |");
  child.log(`|  ${address}                                               |`);
  child.log("+--------------------------------------------------------------------------------------------+");
  child.log("Registered tunnel connection connIndex=0 connection=0c5e event=0 ip=198.41.200.193 location=cdg01 protocol=quic");
};

const until = async (condition) => {
  while (!condition()) await new Promise((r) => setTimeout(r, 2));
};

test("opening starts a quick tunnel to the local port and resolves with the Public address from cloudflared's log", async () => {
  const { spawn, calls } = fakeSpawn();
  const open = cloudflaredOpener({ locate: async () => "/usr/bin/cloudflared", spawn });

  const opening = open(4242);
  await until(() => calls.length === 1);
  quickTunnelLog(calls[0].child);
  const handle = await opening;

  assert.equal(handle.publicAddress, "https://some-random-words.trycloudflare.com");
  assert.equal(calls[0].command, "/usr/bin/cloudflared");
  assert.deepEqual(calls[0].args.slice(0, 1), ["tunnel"]);
  assert.ok(calls[0].args.includes("http://127.0.0.1:4242"));
  await handle.close();
});

/** Opens with a fake cloudflared that prints its Public address. */
async function openFake(options = {}) {
  const { spawn, calls } = fakeSpawn();
  const open = cloudflaredOpener({ locate: async () => "cloudflared", spawn, ...options });
  const opening = open(4242);
  await until(() => calls.length === 1);
  const child = calls[0].child;
  quickTunnelLog(child);
  return { handle: await opening, child, open };
}

test("closing Remote access stops cloudflared and waits until it has ended", async () => {
  const { handle, child } = await openFake();

  await handle.close();

  assert.equal(child.signals.length, 1);
  assert.ok(child.exitCode !== null || child.signalCode);
});

test("cloudflared ending by itself once open is a drop; closing is not", async () => {
  const dropped = await openFake();
  let drops = 0;
  dropped.handle.onDrop(() => drops++);
  dropped.child.end(1);
  await until(() => drops === 1);

  const closed = await openFake();
  let closedDrops = 0;
  closed.handle.onDrop(() => closedDrops++);
  await closed.handle.close();
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(closedDrops, 0);
});

test("cloudflared ending before giving a Public address rejects with exited", async () => {
  const { spawn, calls } = fakeSpawn();
  const opening = cloudflaredOpener({ locate: async () => "cloudflared", spawn })(4242);
  await until(() => calls.length === 1);

  calls[0].child.log("ERR Failed to request quick Tunnel: dial tcp: lookup api.trycloudflare.com: no such host");
  calls[0].child.end(1);

  await assert.rejects(opening, { message: "exited" });
});

test("no Public address in time rejects with timeout and stops cloudflared", async () => {
  const { spawn, calls } = fakeSpawn();
  const opening = cloudflaredOpener({ locate: async () => "cloudflared", spawn, timeoutMs: 20 })(4242);

  await assert.rejects(opening, { message: "timeout" });
  assert.deepEqual(calls[0].child.signals, ["SIGTERM"]);
});

test("a cloudflared binary that cannot be obtained rejects with download-failed", async () => {
  const { spawn, calls } = fakeSpawn();
  const locate = async () => {
    throw new Error("getaddrinfo ENOTFOUND github.com");
  };

  await assert.rejects(cloudflaredOpener({ locate, spawn })(4242), { message: "download-failed" });
  assert.equal(calls.length, 0);
});

test("cloudflared failing to start rejects with unavailable", async () => {
  const { spawn, calls } = fakeSpawn();
  const opening = cloudflaredOpener({ locate: async () => "cloudflared", spawn })(4242);
  await until(() => calls.length === 1);

  calls[0].child.emit("error", Object.assign(new Error("spawn cloudflared EACCES"), { code: "EACCES" }));

  await assert.rejects(opening, { message: "unavailable" });
});

test("a cloudflared that could not be spawned is not signalled", async () => {
  const { spawn, calls } = fakeSpawn();
  const opening = cloudflaredOpener({ locate: async () => "cloudflared", spawn })(4242);
  await until(() => calls.length === 1);
  const child = calls[0].child;
  child.pid = undefined;

  child.emit("error", Object.assign(new Error("spawn cloudflared ENOENT"), { code: "ENOENT" }));

  await assert.rejects(opening, { message: "unavailable" });
  assert.deepEqual(child.signals, []);
});

test("aborting an opening stops cloudflared and rejects", async () => {
  const { spawn, calls } = fakeSpawn();
  const controller = new AbortController();
  const opening = cloudflaredOpener({ locate: async () => "cloudflared", spawn })(4242, { signal: controller.signal });
  await until(() => calls.length === 1);

  controller.abort();

  await assert.rejects(opening, { message: "aborted" });
  assert.deepEqual(calls[0].child.signals, ["SIGTERM"]);
});

test("aborting before cloudflared is located starts no cloudflared", async () => {
  const { spawn, calls } = fakeSpawn();
  const controller = new AbortController();
  let located;
  const locate = () => new Promise((resolve) => (located = () => resolve("cloudflared")));
  const opening = cloudflaredOpener({ locate, spawn })(4242, { signal: controller.signal });
  await until(() => located);

  controller.abort();
  located();

  await assert.rejects(opening, { message: "aborted" });
  assert.equal(calls.length, 0);
});

test("stopping every cloudflared at once kills the open ones and the ones still opening, synchronously", async () => {
  const { spawn, calls } = fakeSpawn();
  const open = cloudflaredOpener({ locate: async () => "cloudflared", spawn });
  const first = open(4242);
  await until(() => calls.length === 1);
  quickTunnelLog(calls[0].child);
  await first;
  const second = open(4242).catch((error) => error);
  await until(() => calls.length === 2);

  open.stopAll();

  assert.deepEqual(calls[0].child.signals, ["SIGKILL"]);
  assert.deepEqual(calls[1].child.signals, ["SIGKILL"]);
  assert.equal((await second).message, "exited");
});

test("findInPath finds an executable cloudflared in the PATH, skipping non-executable files", { skip: process.platform === "win32" }, async () => {
  const root = await mkdtemp(join(tmpdir(), "grill-path-"));
  const [notExecutable, executable, empty] = ["a", "b", "c"].map((d) => join(root, d));
  for (const d of [notExecutable, executable, empty]) await mkdir(d);
  await writeFile(join(notExecutable, "cloudflared"), "");
  await writeFile(join(executable, "cloudflared"), "#!/bin/sh\n");
  await chmod(join(executable, "cloudflared"), 0o755);

  assert.equal(findInPath("cloudflared", { PATH: [empty, notExecutable, executable].join(":") }), join(executable, "cloudflared"));
  assert.equal(findInPath("cloudflared", { PATH: [empty, notExecutable].join(":") }), undefined);
  assert.equal(findInPath("cloudflared", {}), undefined);
});

test("the cloudflared of the PATH is used when there is one, without downloading", async () => {
  let installs = 0;
  const bin = await locateCloudflared({
    findInPath: () => "/usr/local/bin/cloudflared",
    install: async () => installs++,
  });

  assert.equal(bin, "/usr/local/bin/cloudflared");
  assert.equal(installs, 0);
});

test("without cloudflared in the PATH, the package's binary is downloaded or reused", async () => {
  const installs = [];
  const bin = await locateCloudflared({
    findInPath: () => undefined,
    packageBin: "/pkg/bin/cloudflared",
    install: async (to, options) => {
      installs.push({ to, options });
      return to;
    },
  });

  assert.equal(bin, "/pkg/bin/cloudflared");
  // An options object makes the package reuse a binary already downloaded.
  assert.deepEqual(installs, [{ to: "/pkg/bin/cloudflared", options: {} }]);
});
