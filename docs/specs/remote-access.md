label: ready-for-agent

# Remote access opened from the Facilitator page, the skill as the single entry point

## Problem Statement

Running a Session with Players outside the local network takes three terminals and a Linux developer's habits: install `cloudflared` from a `.deb` with `sudo`, run `make tunnel` in one terminal, run `make start` in a second one (after the tunnel, because the Public address is read at startup), then run `/grilling-arena` in Claude Code. People who tried grill-arena want to run it themselves, but they are not developers, and even for the author the ritual is heavier than it needs to be. The skill already starts the server when none is running; what keeps the extra terminals is Remote access.

## Solution

The Facilitator opens and closes Remote access from their page, with a switch, while the server is running. The server starts `cloudflared` itself, as a child process, using the one installed on the machine or downloading it on first use, and the Facilitator page shows the Public address and its QR code as soon as it is known. The local network addresses stay listed, because a Session can mix Players in the room and Players at a distance. The skill can open Remote access too, when asked, and opens the Facilitator page in the browser when it starts the server itself. Running a Session comes down to `/grilling-arena` in Claude Code, then clicks. A Public address provided from outside (fixed domain, another tunnel tool) stays possible as an advanced use.

## User Stories

1. As a Facilitator, I want to open Remote access with a switch on my page, so that Players outside the local network can join without me opening a terminal.
2. As a Facilitator, I want to close Remote access with the same switch, so that the Session is no longer reachable from the Internet once the remote Players are done.
3. As a Facilitator, I want a confirmation before Remote access closes, warning that Players connected at a distance will be disconnected, so that I do not cut them off by mistake.
4. As a Facilitator, I want the switch to show "opening…" while Remote access is being opened, so that I know something is happening during the first download, which can take several seconds.
5. As a Facilitator, I want the QR code and the main address on my page to switch to the Public address once Remote access is open, so that a single QR code works both in the room and at a distance.
6. As a Facilitator, I want the local network addresses to stay listed below the Public address, so that Players in the room can still connect directly, even if the Internet connection of the room is slow.
7. As a Facilitator, I want the QR code to go back to the local address when Remote access closes, so that I never share a dead Public address.
8. As a Facilitator, I want a new Public address each time I reopen Remote access to be shown and encoded in the QR code at once, so that I can share it again.
9. As a Facilitator, I want a one-sentence reason on my page when Remote access fails to open (no Internet, download failed, network blocking Cloudflare, timeout), with the switch back to closed, so that I understand why and can carry on with the local network.
10. As a Facilitator, I want Players on the local network to be unaffected by a failure or a closing of Remote access, so that the Session goes on in the room.
11. As a Facilitator, I want a warning on my page and the switch back to closed when Remote access drops by itself during the Session, so that I know remote Players are cut off.
12. As a Facilitator, I want Remote access not to reopen by itself after it dropped, so that a new Public address nobody knows about is never published behind my back.
13. As a Facilitator, I want Remote access to stay open when I shelve a Session, reopen another one, or go back to the Session list, so that the remote Players keep the same Public address for the whole meeting.
14. As a Facilitator, I want Remote access to end when the server stops (Ctrl+C, end of the Claude Code session that started it, crash), so that no Public address keeps pointing to my machine.
15. As a Facilitator, I want no `cloudflared` process to survive the server, so that a Public address never points to a dead port or to another server later started on the same port.
16. As a Facilitator, I want the `cloudflared` already installed on my machine to be used when there is one, so that my own setup keeps working.
17. As a Facilitator without `cloudflared`, I want it downloaded automatically the first time I open Remote access, so that I have nothing to install, no `sudo`, and the same behaviour on Linux, Mac and Windows.
18. As a Facilitator who only uses the local network, I want nothing downloaded at startup, so that starting the server stays fast and works offline.
19. As a Facilitator, I want only me to be able to open or close Remote access, not the Co-facilitators, so that a Co-facilitator connected at a distance cannot cut themselves and every remote Player off.
20. As a Co-facilitator, I want to see no Remote access switch, so that I am not offered something I cannot do.
21. As a Player, I want to see nothing about Remote access, so that my page stays focused on the Session.
22. As a Facilitator, I want the switch, its states, its errors and its confirmation in the interface language of the Session (French without a loaded Session), so that the page stays in one language.
23. As a Facilitator, I want my own link (with the token) to stay local even when Remote access is open, so that the token never goes through the Public address.
24. As a Facilitator, I want to ask Claude to "open remote access" and get the Public address in the terminal, so that I can do it without leaving the conversation.
25. As a Facilitator, I want Claude not to ask about Remote access at the start of every Session, so that a Session on the local network starts without an extra question.
26. As a Facilitator, I want the skill to open my page in the browser when it starts the server itself, so that I do not have to copy a URL with a token.
27. As a Facilitator, I want the skill to only print my page's URL when it reuses a server already running, so that a new browser tab does not open at each Session.
28. As an advanced Facilitator, I want to provide a Public address from outside at startup (a named tunnel with a fixed domain, ngrok, a reverse proxy), so that the QR code can be printed in advance and stays the same from one meeting to the next.
29. As an advanced Facilitator with an external Public address, I want Remote access shown as open from the start, with the switch disabled and marked "external address", so that I understand the server does not control that tunnel and cannot close it.
30. As an advanced Facilitator with an external Public address, I want the local network addresses listed too, so that Players in the room can still connect directly.
31. As a new user reading the README, I want the quick start to say: install, then `/grilling-arena`, then the switch for Players at a distance, so that I can start without the two-terminal procedure.
32. As a user, I want `make tunnel` and its log file gone, so that there is only one way to open a quick Remote access.
33. As an advanced user reading the README, I want the external Public address documented separately, with the `.deb` as an optional way to install `cloudflared` for a named tunnel, so that the advanced use stays possible without cluttering the quick start.

## Implementation Decisions

- **Domain terms**: Remote access (opened, closed) and Public address, as defined in the glossary. The code, routes and messages use them; "tunnel" stays an implementation word, for the `cloudflared` side only.
- **Remote access belongs to the server, not to the Session.** It is not saved in the Session, does not appear in the stored Session files, and is not touched by loading, shelving, reopening or deleting a Session.
- **States**: `closed`, `opening`, `open` (with the Public address), `external` (Public address provided at startup, cannot be closed). A failed opening goes back to `closed` with a reason; a drop while `open` goes back to `closed` with a warning. The last reason or warning is kept until the next opening attempt.
- **Remote access opener, injected into the server.** The server start function takes an opener: given the local port, it opens a quick tunnel and resolves with the Public address and a handle to close it and be notified when it drops by itself; it rejects with a short reason when it fails. The default opener is the real `cloudflared` one; tests inject a fake. This is the only new seam.
- **Real opener**: uses a `cloudflared` found in the `PATH`; otherwise uses the npm `cloudflared` package, which downloads the official binary for the OS and architecture on demand (it has no install script, so nothing is downloaded by `npm install` or at startup). It starts a quick tunnel to the local port as a child process, reads the Public address from its output, and gives up after a timeout. The package becomes a dependency.
- **No orphan**: the server stops the `cloudflared` child when it closes (the existing close function), including a child still opening (the opening is aborted), on SIGINT, SIGTERM and SIGHUP (sent by the end of the Claude Code session), on normal exit and on an uncaught exception. Known limit: a server killed with SIGKILL cannot stop it.
- **API** (Facilitator token only; a Co-facilitator or a Player is refused like for the other Facilitator-only routes):
  - opening Remote access: answers once it is open, with the Public address, or with an error carrying the reason; refused with 409 when it is already open or opening, or when the Public address is external.
  - closing Remote access: refused with 409 when the Public address is external; closing a closed Remote access is accepted and changes nothing.
  - the Facilitator info route returns the Player addresses (Public address first when there is one, then the local network addresses) and the Remote access state (state, Public address, last reason or warning).
- **Live updates**: every change of Remote access state, including a drop and the end of an opening, signals the pages through the existing event stream, so the Facilitator page re-reads its info (also when the event stream reopens, not on Session changes). The Facilitator page no longer caches the Player addresses for its whole life.
- **Player addresses**: the pure function computing them puts the Public address first and always keeps the local network addresses after it (falling back to 127.0.0.1 when there is none). It is computed on each info request from the current Remote access state, no longer once at startup.
- **External Public address**: the existing environment variable (and `make start URL=…`) keeps providing it; Remote access is then `external` from startup. The Facilitator link printed at startup stays local in every case.
- **Facilitator page**: a switch next to the QR code, with the states closed / opening… / open / external address (disabled); the reason or warning in one sentence under it; a confirmation before closing. QR code on the first Player address. Not shown to Co-facilitators or Players. All texts in both interface languages, with the existing parity check.
- **Skill**: when it starts the server itself, it opens the Facilitator URL with the OS command (`xdg-open`, `open`, `start`); when it reuses a running server, it only prints it. On request, it calls the opening route and gives the Public address (or the reason of the failure). It does not offer Remote access at startup.
- **Removed**: `make tunnel`, the tunnel log file, the automatic reading of the URL in `make start`, and the two-terminal procedure of the README. The README quick start becomes: `npm install` and `make install-skill` once, then `/grilling-arena`, then the switch for Players at a distance; the external Public address and the optional `.deb` move to an advanced section.

## Testing Decisions

- Good tests go through the external behaviour only: HTTP requests and their answers, and what the pure function returns. No test looks at the server's internal state or at how the opener is called beyond what the routes expose.
- **HTTP API** (prior art: the existing API tests, which start the server on port 0 in a temporary folder), with a fake opener the test drives (resolve with an address, reject with a reason, simulate a drop, record that it was closed):
  - opening by the Facilitator gives the Public address, and the info route then lists it first, followed by the local addresses;
  - opening or closing is refused for a Co-facilitator and for a Player, and without a token;
  - a failed opening leaves Remote access closed with the reason in the info route;
  - opening while open or opening is refused with 409;
  - closing closes the opener's handle and puts the local address back first;
  - a drop puts Remote access back to closed with a warning, and nothing reopens it;
  - Remote access survives loading, shelving and unloading a Session;
  - with an external Public address, the state is external from the start, and opening and closing are refused with 409;
  - closing the server closes an open Remote access;
  - a change of state is signalled on the event stream.
- **Player addresses** (prior art: the existing tests of the pure function): the test "a public URL replaces the local addresses" is reversed: the Public address comes first and the local addresses follow; the empty-address and fallback tests stay (a blank external Public address is trimmed once, where the server reads it at startup).
- **Interface texts**: the existing language-parity test covers the new texts.
- **Checked by hand** (checklist): the real opener with and without `cloudflared` in the `PATH` (first download, then reuse); a remote Player joins through the Public address while a local Player stays connected; closing with confirmation; a drop simulated by killing `cloudflared`; no `cloudflared` left after Ctrl+C on the server and after the end of the Claude Code session that started it; failure without Internet; the browser opened by the skill on Linux (and on Mac or Windows if available); the skill opening Remote access on request.

## Out of Scope

- Packaging as a Claude Code plugin, a bundled server without `npm install`, a standalone executable, Claude Desktop, and a hosted service with a remote MCP connector (pistes 2 to 4 of the distribution improvements, waiting for what the target users have).
- Running without Node.js.
- Named Cloudflare tunnels managed by the server, or any tunnel provider other than `cloudflared` quick tunnels (an external Public address covers them).
- Knowing which Players are connected at a distance.
- Reopening Remote access automatically after a drop.
- Stopping `cloudflared` when the server is killed with SIGKILL.

## Further Notes

- The npm `cloudflared` package (JacobLinCool/node-cloudflared) downloads the official Cloudflare binary on demand; its exact API is checked during implementation.
- Quick tunnels need outgoing access to Cloudflare; some corporate networks block it, which is the main expected cause of failure (story 9).
