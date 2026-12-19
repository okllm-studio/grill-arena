label: implemented

# Awaited Players and Complete questions

## Problem Statement

Near the end of a Step, when only one or two Players have not answered yet, the Facilitator asks out loud "who hasn't voted?". The counter on each Question ("3/4 voted") says how many are missing, not who. Before closing, the Facilitator also scrolls through every card to check whether all the Questions have been answered by everyone.

## Solution

While a Step is open:

- On each Question card, next to the counter, the Facilitator and the Co-facilitators see the nicknames of the last Players who have not answered yet, as soon as only one or two are missing (for example "3/4 voted · waiting for: Bob").
- A Question that every Player of the Session has answered is a **Complete question** (see `GLOSSARY.md`). Every Player sees a green frame around its card.
- Next to the "Close the Step" button, the Facilitator and the Co-facilitators see how many Questions of the Step are complete (for example "3/5 Questions complete").

Nothing changes once the Step is closed: the results show no names.

## User Stories

1. As a Facilitator, I want to see the nicknames of the Players who have not answered a Question yet when only one or two are missing, so that I can prompt them by name without asking the room.
2. As a Facilitator, I want the nicknames next to the "x/y voted" counter of the Question, so that the count and the names are read together.
3. As a Co-facilitator, I want the same nicknames, so that I can lead the closing in the Facilitator's place.
4. As a Player who is neither Facilitator nor Co-facilitator, I want to see the counter without the nicknames, so that nobody is singled out on everyone's screen.
5. As a Facilitator, I want no names while too many Players are still missing (more than two, or more missing than answered, e.g. 1/3), so that the names appear only when prompting the stragglers makes sense.
6. As a Facilitator of a 3-Player Session, I want one name at 2/3 and none at 1/3, so that I wait for the majority before prompting.
7. As a Facilitator of a 4-Player Session, I want two names at 2/4 and one at 3/4, so that I know exactly who is left.
8. As a Facilitator of a 5-Player Session, I want two names at 3/5 and none at 2/5, so that the rule stays the same whatever the size.
9. As a Facilitator of a 2-Player Session, I want the remaining name at 1/2 and none at 0/2, so that the rule also works for a pair.
10. As a Facilitator, I want a Player who abstained to count as having answered and not to be named, so that the names agree with the counter.
11. As a Facilitator, I want a Player who only commented, without Vote or Abstention, to be named, so that I know their answer is still missing.
12. As a Facilitator, I want every Player of the Session counted, including those who joined after the Opening, so that the names and the counter describe the same Players.
13. As a Facilitator, I want two names in alphabetical order, so that they do not swap places at each refresh.
14. As a Facilitator, I want the names to update live as Players answer or join, so that I never act on a stale list.
15. As a Player, I want a green frame around each Complete question, so that I see at a glance where the group stands.
16. As a Player, I want the frame to disappear if a new Player joins and has not answered yet, so that "complete" stays true.
17. As a Player, I want the frame only while the Step is open, so that closed results are not confused with it.
18. As a Facilitator, I want "N/M Questions complete" next to the "Close the Step" button, so that I know before closing whether everyone has finished.
19. As a Co-facilitator, I want the same indicator next to the button, so that I can close in the Facilitator's place with the same information.
20. As a Facilitator, I want the indicator to show only the count, without Numbers or names, so that it stays short.
21. As a Facilitator, I want the counter text, the names and the indicator in the interface language (English or French), so that they match the rest of the page.
22. As a Facilitator, I want the closed results unchanged, with no names, so that the feature only serves the decision to close.

## Implementation Decisions

- **Session view** (the state a Player, Co-facilitator or Facilitator receives): each Question of an open Step gains:
  - `complete` (boolean, every viewer): true when every Player of the Session has answered it with a Vote or an Abstention, i.e. answered count equals the number of Players (and there is at least one Player).
  - `awaited` (array of nicknames, Facilitator and Co-facilitators only, absent for anyone else): the Players of the Session who have neither voted nor abstained on it, sorted alphabetically like the Scoreboard tie-break. It is present only when `1 ≤ missing ≤ 2` and `missing ≤ answered`, where `missing` = Players − answered and `answered` is the existing `voters` count (Votes + Abstentions). Otherwise the field is absent.
- The server decides both fields; the page does not recompute the rule. The filtering by role follows the existing pattern of the view (Facilitator flag or Co-facilitator).
- A Comment alone is not an answer: a Player who only commented is awaited.
- Neither field is added to a closed Step, nor to the results of past Steps.
- **Page**: the counter line of a Question card appends the nicknames when `awaited` is present ("3/4 voted · waiting for: Bob, Carol" / "3/4 ont voté · reste : Bob, Carol"). A card whose Question is `complete` gets a green frame. The closing controls (shown to the Facilitator and Co-facilitators) show "N/M Questions complete" / "N/M Questions complètes" next to the close button, counted from the `complete` flags of the Step's Questions.
- New interface texts in both English and French.
- `GLOSSARY.md` already defines **Complete question**; no other new term. No ADR.

## Testing Decisions

- One seam: the Session view returned by the API, in the existing API test file, driving Players through the same helpers (`startSession`, `publishOpen`, `joinAs`, `answer`, `state`). Tests assert on the view only, never on internal structures.
- Cases to cover:
  - `awaited` follows the rule on the examples of the user stories (1/2, 0/2, 2/3, 1/3, 2/4, 3/4, 3/5, 2/5), with alphabetical order for two names.
  - An Abstention removes the Player from `awaited`; a Comment alone does not.
  - A Player who joins after the Opening is counted (awaited and makes `complete` false).
  - `awaited` is visible to the Facilitator and to a Co-facilitator, absent for a plain Player.
  - `complete` is true only when every Player answered, visible to everyone.
  - Neither field appears once the Step is closed.
- Prior art: "before closing, a Player sees only their own Vote and the number of voters", "an Abstention is an answer…", "a Player who joined after the Opening pays no Penalty…", and the Co-facilitator tests.
- Rendering (names on the counter, green frame, indicator next to the close button, both languages) is checked by hand.

## Out of Scope

- Names of the Players who gave a Non-answer in the results of a closed Step (Q6 of the Session, clarified by the Facilitator: no names after closing).
- Any notion of a Player leaving the Session: a Player who closed their tab keeps being counted and can be named.
- Showing the nicknames to plain Players.

## Further Notes

- Source: the grill-arena Session "Noms des Players qui n'ont pas encore répondu", summary in `docs/specs/awaited-players-summary.md`.
