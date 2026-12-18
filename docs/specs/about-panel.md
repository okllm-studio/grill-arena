label: ready-for-agent
Status: done

# "About" panel explaining collective grilling, French by default

## Problem Statement

A Player arrives on the page to join a Session without knowing what a grilling is. The Rules panel says *how* to vote and how Points are earned, but nothing says *why* the group is here: that the Votes are a support for discussion, and that the aim is a consensus on specifications or an action plan that everyone agrees with. Without that, a Player may take the Session for a quiz to win.

## Solution

A new "About" button ("À propos" in French) sits in the page header next to "Rules". It toggles its own panel with a short, non-technical text explaining the principle of collective grilling. The panel is open by default on the Player's home page (before joining, including while the Session has not started), closes when the Player joins, and stays available through the button for everyone at any time. The text never mentions Points or the Scoreboard.

The interface is in French by default: new Sessions start in French unless `GRILL_LANG` says otherwise, and so do the pages shown while no Session is loaded (where the About panel is first read).

## User Stories

1. As a Player arriving on the page, I want a short explanation of the principle shown straight away, so that I understand what I am joining before choosing a nickname.
2. As a Player waiting for the Facilitator to start the Session, I want the explanation open while I wait, so that I use the wait to understand the exercise.
3. As a Player, I want the explanation to say that the Votes are a support for discussion, so that I do not treat the Session as a quiz to win.
4. As a Player, I want the explanation to say that the aim is a consensus on specifications or an action plan, so that I know what the group is working towards.
5. As a Player, I want the explanation to say that I can vote or abstain and always leave a Comment, so that I know I can express nuance.
6. As a Player, I want the explanation to say that a split vote or an unfitting set of Options leads to a discussion and a re-asked Question, so that I see disagreement as part of the process.
7. As a Player, I want the text to be short and non-technical, so that I read it in a few seconds.
8. As a Player, I want the panel to close by itself once I have joined, so that it does not get in the way of the Questions.
9. As a Player, I want to close the panel myself on the home page, so that I can focus on the join form.
10. As a Player who closed the panel, I want it to stay closed while the page redraws, so that it does not keep reopening.
11. As a Player who has joined, I want to reopen the explanation through the "About" button at any time, so that I can read it again.
12. As a Facilitator, I want the panel closed by default on my screen, so that it does not clutter the Session list or my controls.
13. As a Facilitator, I want the "About" button available to me too, so that I can show the text to the group.
14. As a Player reading the interface in French or English, I want the text in the interface language, so that I understand it.
15. As a Player, I want the "Rules" panel unchanged, so that the *how* stays where I expect it.
16. As a French-speaking Player, I want the page in French before any Session is loaded, so that the first thing I read is in my language.
17. As a Facilitator, I want new Sessions to start in French without setting anything, so that I do not have to switch the language at each Session.
18. As a Facilitator running an English Session, I want `GRILL_LANG=en` and the language switch to keep working, so that I can still run Sessions in English.

## Implementation Decisions

- **Header button**: an "About" button next to "Rules", built like it: a secondary button with `aria-expanded` and `aria-controls` pointing to a dedicated panel section in the page skeleton. Its label comes from the catalogue and is refreshed with the interface language, like the Rules button.
- **Panel state**: a page-level flag, like the one of the Rules panel, but with three states: not set (follow the default), opened by the user, closed by the user. The default is open when the page is a Player's (not the Facilitator) and no Player is joined on this browser; otherwise closed. Once the user toggles the button, their choice wins until the page is reloaded. Joining the Session resets the flag to "closed", so the panel closes on join. Nothing is stored in the browser: a reload goes back to the default.
- **Independence**: the About panel opens and closes independently of the Rules and Scoreboard panels, as those two already do with each other.
- **Text**: fixed, in the translation catalogue (English reference, French translation), split into a title and paragraphs. The Facilitator cannot edit it. French text:
  - Title: « Le principe »
  - « Le « grilling », c'est se faire « cuisiner » : l'Animateur, assisté d'une IA, pose une série de questions pour préciser un projet. Ici, c'est tout le groupe qui répond. Pour chaque question, plusieurs réponses sont proposées, dont une recommandée. Chacun vote ou s'abstient, et peut toujours laisser un commentaire pour préciser sa pensée. »
  - « Le vote n'est pas une fin en soi : c'est un support de discussion. Quand les avis sont partagés ou qu'aucune réponse ne convient, on en parle, et la question revient reformulée. »
  - « Le but : obtenir un consensus, c'est-à-dire des spécifications ou un plan d'action sur lesquels tout le monde est d'accord. »
  - English: the same text, translated faithfully (button "About", title "The idea").
- **No server change for the panel**: it is purely client-side; the API and the Summary are untouched.
- **Default language French**: the catalogue distinguishes two notions that a single constant carries today: the *default language* (French: initial language of a new Session when `GRILL_LANG` is unset or unsupported, language of the page while no Session is loaded, default of the translation functions) and the *fallback language* (English, the reference catalogue used when a key is missing from another language). `GRILL_LANG=en` still selects English; the Facilitator can still switch at any time. Sessions already stored keep their language.

## Testing Decisions

- A good test checks behaviour visible from outside (catalogue contents, what the page shows), not internal flags.
- The catalogue is the tested seam for the panel: the existing tests already check that every key exists in both languages and that placeholders match. No new automated test for the panel.
- Default language: tested at the existing seams. Catalogue tests: the translator answers in French by default and for an unknown language, and a key missing from a language still falls back to English. API tests: a new Session without a configured language is in French; with `en` it is in English; with an unsupported value it is in French. Existing tests that assume English by default are updated, not deleted.
- The repository has no interface test harness; building one for a text panel is not worth it. The panel behaviour is checked by hand:
  - [ ] On a Player page not yet joined, the About panel is open, in the interface language.
  - [ ] Same while the Facilitator has not started the Session.
  - [ ] Joining closes it; the button reopens and closes it.
  - [ ] Closed by the Player on the home page, it stays closed across live updates (SSE redraws).
  - [ ] On the Facilitator page it is closed by default and the button opens it.
  - [ ] Switching the interface language updates the button and the text.
  - [ ] The Rules panel is unchanged and both panels can be open together.
- [ ] Without `GRILL_LANG`, the page before any Session and a new Session are in French; with `GRILL_LANG=en`, in English.

## Out of Scope

- Any mention of Points, Scoreboard or ranking in the About text.
- Text editable by the Facilitator or per Session.
- Remembering the open/closed choice across reloads.
- Changes to the Rules panel.

## Further Notes

- The README and GLOSSARY.md may need a line mentioning the About panel if they list the header panels; check when implementing.
- Documentation stating English as the default must be updated: the README (`GRILL_LANG` row, interface language section), the server startup comment, and the grilling-arena skill (which mentions `GRILL_LANG` as the default language of the Summary, still true but to check).
