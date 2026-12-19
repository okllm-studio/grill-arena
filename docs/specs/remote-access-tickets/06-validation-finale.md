label: ready-for-human

# 06: Validation finale

Spec: `docs/specs/remote-access.md`. Cases not ticked in tickets 01–05, to verify by hand (or by running the full suite).

**Blocked by:** 01–05 (all implemented).

**Status:** ready-for-human

- [x] Existing tests still pass. *(ticket 01)*
- [ ] Verified by hand: with `cloudflared` in the `PATH`, and without (first download, then reuse). *(ticket 02)*
- [ ] Verified by hand: a drop simulated by killing `cloudflared` puts Remote access back to closed with a warning. *(ticket 02)*
- [ ] Verified by hand: no `cloudflared` left after Ctrl+C on the server. *(ticket 02)*
- [ ] Verified by hand: failure without Internet gives a one-sentence reason. *(ticket 02)*
- [ ] Verified by hand: open, QR code switches to the Public address; close with confirmation, QR code back to the local address; reopen shows the new address. *(ticket 03)*
- [ ] Verified by hand: a remote Player joins through the Public address while a local Player stays connected. *(ticket 03)*
- [ ] Verified by hand: no switch for a Co-facilitator or a Player; external address shown disabled with `make start URL=…`. *(ticket 03)*
- [ ] Verified by hand: the browser opened by the skill on Linux (and Mac or Windows if available); only printed when the server is reused. *(ticket 04)*
- [ ] Verified by hand: the skill opens Remote access on request; no `cloudflared` left after the end of the Claude Code session that started the server. *(ticket 04)*
- [ ] Verified by hand: a refused opening or closing (409, 503) shows a translated message on the Facilitator page, then the page re-reads its state; after a server restart, the page re-reads the addresses when the event stream reconnects. *(review fixes)*
