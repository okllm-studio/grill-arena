label: implemented

# 02: Real cloudflared opener, no orphan

Spec: `docs/specs/remote-access.md`. Vocabulary: `GLOSSARY.md` (Remote access, Public address, Facilitator, Co-facilitator, Player).

**What to build:** the default opener really opens a quick tunnel, and no `cloudflared` process survives the server.

- Uses a `cloudflared` found in the `PATH`; otherwise the npm `cloudflared` package (downloads the official binary on demand; check its exact API), added as a dependency. Nothing downloaded at `npm install` or at startup.
- Starts a quick tunnel to the local port as a child process, reads the Public address from its output, gives up after a timeout with a short reason (no Internet, download failed, network blocking Cloudflare, timeout); notifies a drop when the process ends by itself.
- The server stops the child on close, SIGINT, SIGTERM, normal exit and uncaught exception (SIGKILL is a known limit).

**Blocked by:** 01 (Remote access in the API).

**Status:** implemented

- [x] Opening through the API with the real opener gives a working `trycloudflare.com` Public address.
