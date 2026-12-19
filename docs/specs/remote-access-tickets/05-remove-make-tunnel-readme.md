label: implemented

# 05: Remove make tunnel, rewrite the README

Spec: `docs/specs/remote-access.md`. Vocabulary: `GLOSSARY.md` (Remote access, Public address, Facilitator, Co-facilitator, Player).

**What to build:** a single way to open a quick Remote access.

- Remove `make tunnel`, the tunnel log file, the automatic reading of the URL in `make start`; `make start URL=…` keeps providing an external Public address.
- README quick start: `npm install` and `make install-skill` once, then `/grilling-arena`, then the switch for Players at a distance. An advanced section documents the external Public address and the optional `.deb` for a named tunnel. Remove the two-terminal procedure and anything else made obsolete.

**Blocked by:** 02 (Real cloudflared opener), 03 (Facilitator switch).

**Status:** implemented

- [x] No mention of `make tunnel` or the tunnel log remains in the repository.
- [x] README matches the delivered behaviour.
