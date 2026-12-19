label: implemented

# 01: Remote access in the API, with an injected opener

Spec: `docs/specs/remote-access.md`. Vocabulary: `GLOSSARY.md` (Remote access, Public address, Facilitator, Co-facilitator, Player).

**What to build:** the Facilitator can open and close Remote access through the HTTP API while the server runs, and every behaviour is verifiable with a fake opener injected into the server start function (the only new seam; see the spec's Implementation Decisions).

- States `closed`, `opening`, `open` (with the Public address), `external` (Public address provided at startup through the existing environment variable). A failed opening goes back to `closed` with a reason; a drop while `open` goes back to `closed` with a warning; the last reason or warning is kept until the next opening attempt. Nothing reopens Remote access by itself.
- Opening and closing routes, Facilitator token only; 409 cases as in the spec.
- The Facilitator info route returns the Player addresses (Public address first, then the local network addresses, 127.0.0.1 as fallback), computed on each request, and the Remote access state.
- Every change of state is signalled on the existing event stream.
- Remote access belongs to the server: untouched by loading, shelving, reopening, deleting a Session; never stored.
- Closing the server closes an open Remote access.
- The entry point passes the external Public address and the local addresses to the server instead of precomputed Player addresses; the Facilitator link printed at startup stays local. The default opener may be a stub rejecting with a reason until ticket 02 lands.

**Blocked by:** None (can start immediately).

**Status:** implemented

- [x] Player addresses pure function: Public address first, local addresses after; blank-address and fallback tests kept.
- [x] API tests with a fake opener cover every case listed in the spec's Testing Decisions (HTTP API).
