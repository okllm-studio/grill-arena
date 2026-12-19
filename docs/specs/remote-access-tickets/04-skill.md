label: implemented

# 04: Skill: browser opened at startup, Remote access on request

Spec: `docs/specs/remote-access.md`. Vocabulary: `GLOSSARY.md` (Remote access, Public address, Facilitator, Co-facilitator, Player).

**What to build:** in `skill/grilling-arena/SKILL.md`: when the skill starts the server itself, it opens the Facilitator URL with the OS command (`xdg-open`, `open`, `start`); when it reuses a running server, it only prints it. When asked to open Remote access, it calls the opening route and gives the Public address or the reason of the failure. It does not offer Remote access at startup.

**Blocked by:** 01 (Remote access in the API).

**Status:** implemented

- [x] The skill describes the opening route and its answers consistently with the implemented API.
