label: implemented

# 03: Remote access switch on the Facilitator page

Spec: `docs/specs/remote-access.md`. Vocabulary: `GLOSSARY.md` (Remote access, Public address, Facilitator, Co-facilitator, Player).

**What to build:** the Facilitator opens and closes Remote access from their page.

- A switch next to the QR code: closed / opening… / open / external address (disabled). A confirmation before closing, warning that remote Players will be disconnected. The reason or warning in one sentence under the switch.
- The QR code and main address follow the first Player address; the local addresses stay listed below the Public address. The page re-reads its info on every event-stream signal instead of caching the addresses for its whole life.
- Not shown to Co-facilitators or Players.
- All texts in both interface languages (French without a loaded Session), covered by the existing parity test.

**Blocked by:** 01 (Remote access in the API).

**Status:** implemented

- [x] Language-parity test passes with the new texts.
