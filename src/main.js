#!/usr/bin/env node
// Entry point: starts the server and prints the Player and Facilitator URLs.
// Variables: GRILL_ARENA_PORT (4242), GRILL_ARENA_DIR (<repository>/sessions),
// GRILL_ARENA_PUBLIC_URL (Public address provided from outside, shown to Players before the local addresses;
// Remote access is then external),
// GRILL_LANG (initial interface language of new Sessions: fr or en; anything else means fr).
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import { networkInterfaces } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { cloudflaredOpener } from "./cloudflared.js";
import { start } from "./server.js";
import { playerUrls } from "./urls.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const port = Number(process.env.GRILL_ARENA_PORT ?? 4242);
const dir = process.env.GRILL_ARENA_DIR ?? join(root, "sessions");
const token = randomBytes(12).toString("base64url");

const addresses = Object.values(networkInterfaces())
  .flat()
  .filter((i) => i.family === "IPv4" && !i.internal)
  .map((i) => i.address);
// Trimmed here, once: a blank value (`make start` without URL) means no external Public address.
const publicAddress = process.env.GRILL_ARENA_PUBLIC_URL?.trim() || undefined;

// No cloudflared survives the server: killed on normal exit and on an uncaught exception
// (SIGINT, SIGTERM and SIGHUP go through the server's close, then exit). SIGKILL cannot be caught.
const openRemoteAccess = cloudflaredOpener();
process.on("exit", openRemoteAccess.stopAll);
process.on("uncaughtException", (error) => {
  openRemoteAccess.stopAll();
  console.error(error);
  process.exit(1);
});

const server = await start({ port, dir, token, addresses, publicAddress, openRemoteAccess, language: process.env.GRILL_LANG });
// SIGHUP too: the end of the Claude Code session that started the server in the background may send it.
// Handled before announcing that the server is ready.
for (const signal of ["SIGINT", "SIGTERM", "SIGHUP"]) {
  process.on(signal, async () => {
    await server.close();
    process.exit(0);
  });
}

// The token is also written to disk, readable by the user only,
// so that the skill finds it when the server is already running.
writeFileSync(join(dir, ".token"), `${token}\n`, { mode: 0o600 });
writeFileSync(join(dir, ".port"), `${server.port}\n`);

console.log(`grill-arena ready (Sessions: ${dir})`);
// The Facilitator links stay local: the token never goes through the Public address.
const localUrls = playerUrls({ port: server.port, addresses });
for (const url of playerUrls({ port: server.port, addresses, publicAddress })) console.log(`  Players     : ${url}`);
for (const url of localUrls) console.log(`  Facilitator : ${url}?token=${token}`);
console.log(`  Claude API  : http://127.0.0.1:${server.port}  token=${token}`);
