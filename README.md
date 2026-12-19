# grill-arena

**Run a grilling session with a whole group, not just one person.**

*Grilling* is a relentless interview that sharpens a plan or a design until everyone shares the same understanding. With a single person, Claude asks questions in the terminal. grill-arena turns it into a collective session: Claude publishes each round of questions (a *Step*) on a small local web page, the group discusses and decides, and Claude carries on with the next round based on the outcome.

Each question comes with a recommended answer and a few mutually exclusive options. The group decides by majority vote, and the comments people leave are passed back to Claude. A split vote is never settled silently: it signals a disagreement worth discussing out loud, so the question comes back to the table.

## Typical scenarios

- **Everyone around the table.** The group discusses each question out loud. Once there is an agreement, the Facilitator records it on the page. The Facilitator can play too, so as the only player they stand for the whole table. The page is a shared whiteboard for decisions.
- **Everyone votes on their own device.** Players open the page on their phone or laptop (a QR code is displayed), vote and comment individually, and the Facilitator closes the round once everybody has answered. Votes stay hidden until the round closes, so nobody is influenced by the others.
- **Some people are remote.** The Facilitator opens Remote access with a switch on their page: a [Cloudflare quick tunnel](https://developers.cloudflare.com/tunnel/) publishes the page under a temporary HTTPS Public address, so colleagues who cannot be on site join the same session, with nothing to install and no account.
- **Mixed.** All of the above at once: part of the group in the room, the rest online, and the discussion happening out loud or in a call.

At the end of the session the group gets a summary of the decisions, the participation statistics and a single Scoreboard (no podium), and Claude is left with a glossary, decision records and a working document to write the spec from (see [Origin and prerequisites](#origin-and-prerequisites)).

## Vocabulary

The domain terms (Session, Step, Opening, Question, Option, Consensus, Facilitator, Player, Vote, Comment…) are defined in [`GLOSSARY.md`](GLOSSARY.md).

## Results, Consensus and language

- **Options** are identified by consecutive capital letters (`A`, `B`, `C`…), shown before each Option on every control and cited by letter in the Questions and in the Summary.
- **Closed Steps** show their Questions folded by default, one line each: a Consensus level (colour and text label), the Selected option, the distribution and the number of Comments. A click unfolds the detail.
- **Consensus levels** are computed from the cast Votes only (Abstentions and Non-answers ignored): *Consensus* (every voter chose the same Option), *Near-consensus* (exactly one dissenting Vote, behind a strict majority of at least two Votes, so two voters split 1 against 1 are Divided) and *Divided* (anything else, including a split vote and a Question to re-ask). A Question with fewer than two voters is not assessed.
- **Abstention and Non-answer**: a Player answers a Question with an Option or with an explicit Abstention (`PUT /api/steps/:id/questions/:questionId/answer` with `{"abstain": true}`, and `{"option": "B"}` to vote again; `option: null` is a 400, there is no way back to no answer). An Abstention counts in the "x/y voted" counter but never in the result, the Consensus or the Points. A Player present when the Step opened who answered neither way is a Non-answer: no effect on the result, but a Penalty of one Point per Question closed with a Selected option (none on a Question to re-ask). The Scoreboard total can be negative.
- **Step banner**: above the results of a closed Step, "Consensual Step" when every assessed Question reached Consensus, otherwise "N Questions out of M unanimous". No banner when no Question is assessed.
- **Scoreboard**: shown once, as a ranked list with no podium, to the Facilitator and Co-facilitators during the Session and to everyone once published or at the end.
- **Interface language**: French (default) or English, a setting of the Session shared by all pages; pages without a loaded Session are in French. The Facilitator (or a Co-facilitator) switches it at any time from the Facilitator page (`PUT /api/session/language` with `{"language": "en"}` or `"fr"`; anything else is a 400); Players follow with their next refresh. The Summary is generated in that language.

## Managing Sessions

Every Session is stored in the Sessions folder. The server starts with none loaded: until Claude creates one (`/grilling-arena` with a subject) or the Facilitator picks one, the Facilitator page shows the Session list (title, date, number of Steps, finished or not). From it the Facilitator **reopens** an unfinished Session (carries on from its last Step), **consults** a finished one (read-only, visible to Players too) or **deletes** one (definitive, with confirmation). Once a Session is loaded the Facilitator leaves it only by **shelving** it (a pause, for an unfinished Session) or by going back to the list (from a finished Session, where a "What now?" block also copies or downloads the Summary). `/grilling-arena` without a subject waits for the Facilitator's choice, then carries on with that Session. API: `GET /api/sessions`, `POST /api/sessions/:id/load`, `POST /api/session/unload`, `DELETE /api/sessions/:id`, `GET /api/state?wait=1` (all with the Facilitator token).

## Origin and prerequisites

grill-arena extends the skills of [Matt Pocock](https://github.com/mattpocock/skills): `/grilling-arena` is the multiplayer version of his `grill-with-docs` skill (`grilling` + `domain-modeling`). The `mattpocock-skills` Claude Code plugin is required:

- `domain-modeling` is loaded by `/grilling-arena` to maintain `GLOSSARY.md` and `docs/adr/` during the session;
- `to-spec` (run afterwards by the user) turns the working document left by the session (`docs/specs-to-implement/<subject>-summary.md`) into a spec;
- `grilling` remains the reference for the discipline (decision tree, frontier, recommendations).

Without the plugin, a session still runs but produces no glossary and no ADRs.

## Quick start

Once:

1. `npm install` in the repository.
2. `make install-skill` (symlink to the repository: a `git pull` then updates the skill, and a new Claude Code session picks it up).

Then, for each session:

1. In Claude Code, run `/grilling-arena` with the subject of the session. The skill starts the server if none is running and opens the Facilitator page in the browser.
2. Share the Players address, or the QR code shown on the Facilitator page.
3. For Players at a distance, turn on the Remote access switch next to the QR code. The QR code and the main address switch to the Public address; the local network addresses stay listed.

Tests: `npm test`.

Details (local network, Remote access, external Public address, variables, security) follow.

## Setup

### Requirements

- Node.js 20 or later.
- `npm install` once in the repository.

### Run the server by hand

The skill starts the server by itself; to start it without Claude Code:

```
npm start
```

The terminal prints:
- `Players`: one URL per local IP address, to share on the same network (the Facilitator page also shows a QR code).
- `Facilitator`: the URL with the token, to open in your browser.
- `Claude API`: the address the skill uses, with the token.

The token is also written to `sessions/.token` (readable by the current user only), and the port to `sessions/.port`. `/grilling-arena` reuses a server already running.

### Remote access (Players outside the local network)

The server stays on your machine. When the Facilitator turns on the Remote access switch, the server starts a `cloudflared` quick tunnel to its port, and the page shows the Public address `https://<random>.trycloudflare.com` and its QR code as soon as it is known. No Cloudflare account is needed, neither for you nor for the players. You can also ask Claude to "open remote access": it gives the Public address in the terminal.

- **cloudflared**: the one installed on the machine is used when it is in the `PATH`. Otherwise the official binary is downloaded the first time Remote access is opened (the switch shows "opening…" meanwhile), then reused. Nothing is downloaded by `npm install` or at startup, so a session on the local network works offline.
- **Local network**: the local addresses stay listed below the Public address, so Players in the room connect directly. A failure or a closing of Remote access does not affect them.
- **Failure**: when Remote access cannot open (no Internet, download failed, network blocking Cloudflare, timeout), the page gives the reason in one sentence and the switch goes back to closed.
- **Closing**: the same switch, after a confirmation (Players connected at a distance are disconnected). If Remote access drops by itself, the page shows a warning and the switch goes back to closed; it never reopens by itself. Each opening gives a new Public address.
- **Lifetime**: Remote access belongs to the server, not to a Session: it stays open when the Facilitator shelves a Session, reopens another one or goes back to the list, and ends when the server stops.
- Only the Facilitator sees the switch; Co-facilitators and Players do not. The Facilitator link stays local in every case: the token never goes through the Public address.

### Advanced: external Public address

To use a Public address you manage yourself (a named Cloudflare tunnel with a fixed domain, ngrok, a reverse proxy…), for instance so the QR code can be printed in advance and stays the same from one meeting to the next, pass it at startup:

```
make start URL=https://grill.example.com
```

(or `GRILL_ARENA_PUBLIC_URL=https://grill.example.com npm start`). Change the port with `make start PORT=…`. Remote access is then open from the start: the switch is disabled and marked "external address", since the server does not control that tunnel and cannot close it. The local network addresses are still listed after the Public address.

For a named tunnel, `cloudflared` must be installed on the machine, for instance from the official `.deb` package (Debian/Ubuntu, amd64):
```
curl -LO https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64.deb
sudo dpkg -i cloudflared-linux-amd64.deb
cloudflared --version
```
For another architecture or system, see the [Cloudflare installation documentation](https://developers.cloudflare.com/tunnel/downloads/).

### Environment variables

| Variable | Default | Purpose |
|---|---|---|
| `GRILL_ARENA_PORT` | `4242` | Port the server listens on. |
| `GRILL_ARENA_DIR` | `./sessions` | Folder where sessions are saved. |
| `GRILL_ARENA_PUBLIC_URL` | (empty) | External Public address, shown to players before the local addresses; Remote access is then "external address" and cannot be closed from the page. The Facilitator link stays local. |
| `GRILL_LANG` | `fr` | Interface language of new Sessions, `fr` or `en` (anything else means `fr`). Can be changed during the Session. |

### Security

- The server listens on all interfaces (`0.0.0.0`): on the local network, any device that knows the address and port can join the session.
- The Facilitator and Claude routes (publish a Step, end the session, open or close Remote access) require the token; opening and closing a Step also accept a Co-facilitator (identified by their `player`). The token goes in an `Authorization: Bearer` header or in a `?token=` parameter. Never share a URL containing `?token=`.
- The Player routes (join, answer) require no token: the session URL is the only secret. Share it only with the intended group, close Remote access once the remote Players are done, and shut the session down at the end (`Ctrl+C`).
- With Remote access open, player traffic is encrypted over HTTPS as far as Cloudflare. The Facilitator link never leaves the machine.
- No `cloudflared` started by the server survives it (Ctrl+C, end of the Claude Code session that started it, crash), except when the server is killed with `SIGKILL`.
- Cloudflare quick tunnels are meant for occasional use, with no availability or throughput guarantee. Do a dry run before the session, especially with phones (real-time `/api/events` stream and long-poll).
