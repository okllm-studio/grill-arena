// Remote access through a `cloudflared` quick tunnel, started as a child process.
import { spawn as nodeSpawn } from "node:child_process";
import { accessSync, constants, statSync } from "node:fs";
import { delimiter, join } from "node:path";

/** The Public address in cloudflared's log (the login broker of protected tunnels excluded). */
const PUBLIC_ADDRESS = /https:\/\/(?!login\.)[a-z0-9-]+\.trycloudflare\.com/;

/**
 * @param {{locate?: () => Promise<string>, spawn?: typeof nodeSpawn, timeoutMs?: number}} [options]
 *   `locate`: path of the cloudflared binary (default: PATH, then the npm package).
 *   `timeoutMs`: how long to wait for the Public address.
 * @returns {import("./server.js").RemoteAccessOpener & {stopAll: () => void}}
 *   `stopAll`: kills every cloudflared it started, synchronously (usable on process exit).
 */
export function cloudflaredOpener({ locate = locateCloudflared, spawn = nodeSpawn, timeoutMs = 30000 } = {}) {
  /** Every cloudflared started and not ended yet. */
  const children = new Set();
  const open = async (port, { signal } = {}) => {
    let bin;
    try {
      bin = await locate();
    } catch {
      throw new Error("download-failed");
    }
    if (signal?.aborted) throw new Error("aborted");
    let child;
    try {
      child = spawn(bin, ["tunnel", "--no-autoupdate", "--url", `http://127.0.0.1:${port}`], {
        stdio: ["ignore", "pipe", "pipe"],
      });
    } catch {
      throw new Error("unavailable");
    }
    children.add(child);
    const ended = new Promise((resolve) => child.once("exit", resolve));
    ended.then(() => children.delete(child));
    const publicAddress = await new Promise((resolve, reject) => {
      const onAbort = () => {
        stop(child);
        fail("aborted");
      };
      const fail = (reason) => {
        clearTimeout(timer);
        signal?.removeEventListener("abort", onAbort);
        reject(new Error(reason));
      };
      const timer = setTimeout(() => {
        stop(child);
        fail("timeout");
      }, timeoutMs);
      signal?.addEventListener("abort", onAbort, { once: true });
      child.once("exit", () => fail("exited"));
      // A process that could not be started emits `error` and possibly no `exit`: nothing to stop then.
      child.on("error", () => {
        if (child.pid === undefined) children.delete(child);
        else stop(child);
        fail("unavailable");
      });
      let pending = "";
      const read = (chunk) => {
        pending += chunk;
        const lines = pending.split("\n");
        pending = lines.pop();
        for (const line of lines) {
          const match = line.match(PUBLIC_ADDRESS);
          if (match) {
            clearTimeout(timer);
            signal?.removeEventListener("abort", onAbort);
            resolve(match[0]);
          }
        }
      };
      child.stdout.setEncoding("utf8").on("data", read);
      child.stderr.setEncoding("utf8").on("data", read);
    });
    let closing = false;
    const dropListeners = [];
    ended.then(() => {
      if (!closing) for (const listener of dropListeners) listener();
    });
    return {
      publicAddress,
      close: async () => {
        closing = true;
        stop(child);
        await ended;
      },
      onDrop: (listener) => dropListeners.push(listener),
    };
  };
  open.stopAll = () => {
    for (const child of children) child.kill("SIGKILL");
  };
  return open;
}

/** Delay before a cloudflared that ignores SIGTERM is killed. */
const KILL_DELAY_MS = 3000;

/** Asks cloudflared to stop, then kills it if it is still there after a while. */
function stop(child) {
  if (child.pid === undefined || child.exitCode !== null || child.signalCode) return;
  child.kill("SIGTERM");
  const timer = setTimeout(() => child.kill("SIGKILL"), KILL_DELAY_MS);
  timer.unref?.();
  child.once("exit", () => clearTimeout(timer));
}

/**
 * Path of an executable named `name` in the PATH of `env`, or undefined.
 * @param {string} name
 * @param {Record<string, string | undefined>} [env]
 */
export function findInPath(name, env = process.env) {
  const extensions = process.platform === "win32" ? (env.PATHEXT ?? ".EXE;.CMD;.BAT").split(";") : [""];
  for (const dir of (env.PATH ?? env.Path ?? "").split(delimiter).filter(Boolean)) {
    for (const extension of extensions) {
      const candidate = join(dir, name + extension);
      try {
        accessSync(candidate, constants.X_OK);
        if (statSync(candidate).isFile()) return candidate;
      } catch {
        // not there, or not executable
      }
    }
  }
  return undefined;
}

/**
 * The cloudflared to run: the one in the PATH when there is one, otherwise the official binary
 * downloaded on first use by the npm `cloudflared` package (reused afterwards).
 * @param {{findInPath?: (name: string) => string | undefined, packageBin?: string,
 *   install?: (to: string, options: object) => Promise<string>}} [seams]
 * @returns {Promise<string>}
 */
export async function locateCloudflared({ findInPath: find = findInPath, packageBin, install } = {}) {
  const inPath = find("cloudflared");
  if (inPath) return inPath;
  if (!install || !packageBin) {
    const cloudflared = await import("cloudflared");
    install ??= cloudflared.install;
    packageBin ??= cloudflared.bin;
  }
  // An options object (rather than a version) reuses a binary already downloaded.
  return install(packageBin, {});
}
