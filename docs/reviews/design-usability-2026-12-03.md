# Two Pizzas: design and usability review, 2026-12-03

Build of commit cf8a085 (page on 4450, room server on 8850, both stopped; no listener left on 4450, 8850 or 9450). Browser sessions `p1`, `p2` (closed). Screenshots: `.qa/design-12-03/`. Rubric: `docs/spec.md` section 9, "Review scale": blocker, major, minor; 9 = no blocker and no major.

## Scores

**Design: 9 / 10. Usability for real beginners: 9 / 10.**
No blocker and no major in what I drove. Not 10 because of the minors below. The phone retrospective footer (minor 1) is the one I would fix first; it sits at the edge of "major" on a short phone, see its note.

## Blockers and majors

None found.

## Previous pass (2026-11-19): nice-to-haves, confirmed

| Item | Result | Evidence |
|---|---|---|
| Phone puzzle footer in the page flow (D-126) | **Fixed** | Merge puzzle at 390 EN: "Submit the answer" follows the fifth result field, nothing sticky except the timer and the coach (`pz2-full-390.png`). On 1280 it stays sticky, as decided (`pz-1280.png`). |
| Value / Est. legend | **Fixed** | Full-colour body text under the step title: "Value: what the item is worth when it is Done with a right answer. Est.: the team's estimate, in story points (a common practice)." (`plan1-390.png`, `sel2-390.png`). |
| "+5 value" explained | **Fixed** | Goal vote cards show "+5 value if met", with the items listed under it (`plan1-390.png`). |
| "No notes to vote on" | **Not reached** | Local tour and local game teammates always write notes (six hidden notes at tour step 12, `tour12-390.png`); the empty-vote state needs a real room where nobody writes. Code and decision read only. |
| Pause / Leave small grey text on desktop | **Fixed earlier** | At 1280 both are bordered buttons next to the language switch (`pz-1280.png`). |
| Scripted retrospective notes in English in the RO local game | **Not rechecked** | Did not reach the RO retrospective. |

## New changes, seen in the browser

| Change | Result | Evidence |
|---|---|---|
| D-129 goal theme line and framed cards | **Good** | Sprint Planning step 3 at 390: "Sprint Goal theme, Platform: 3 items left in the Product Backlog, 0 selected", the three Platform cards have a full yellow frame while the others have only the status edge (`sel2-390.png`). After selecting, the cards move to the Sprint Backlog list and the line follows the count (`sel3-390.png`). |
| D-128 phone tour bar after a task | **Good** | Tour step 3 at 390 after Take and Open: the bottom bar reads "Step 3 of 14 ✓ Done ↑" with a ringed pink Next (`tour3b-390.png`). |
| D-130 Copy link and join by link | **Good** | Room lobby at 390: "Copy code" and "Copy link" side by side, the button becomes "Copied" with a check, and the explanatory line says what the link does (`room-390.png`, `copylink-390.png`). A second browser opened `/#room=KTHCN` and landed in the lobby as Player 2 with the fragment removed from the address bar (`joined-1280.png`). Reopening the start page in the first browser resumed the seat, in Romanian ("Copiază linkul", "Cine deschide linkul intră direct în cameră"; `tour12-390.png` shows that lobby by accident). |
| D-127 failed engine load | **Good** | With the engine chunk blocked, "Start the guided tour" returns to the start screen with the red notice "This part of the game did not load. Try again to reload the page." and a yellow Try again button (`loadfail-390.png`). |
| D-126 puzzle footer, practice game | **Good** | See table above; practice game reached Planning poker, selection, the work phase, a merge puzzle with a switching countdown. |

## Minors

1. **Minor. Retrospective action step on a phone: two sticky bars cover about a third of the screen.** Tour step 14 (the same footer is used in the retrospective of a real game), 360x640 and 390x780, EN. The "Choose this action / End the retrospective" footer is sticky above the tour bar (or the room's own bottom area), so the action cards the player has to choose between are visible through a gap of about 100 px at 640 high (`tour14-360x640.png`). At 360 the tour bar also wraps ("Step 14 of 14" on two lines, "Finish the tour" on two). Fix: put the action footer in the page flow on a phone, as D-126 did for the puzzle, and shorten the bar text at 360 ("14 / 14", "Finish").
2. **Minor. Kanban Replenishment counter wraps.** Kanban round 1 selection, 360, RO: "Locuri ocupate în Ready" next to "0 / 4" breaks the figure over two lines ("0 /" then "4"; `kb-sel-ro-360.png`). Fix: `white-space: nowrap` on the figure and let the label take the remaining width, or stack the label above the figure under 400 px.
3. **Minor. Merge rows break identifiers in the middle.** Merge puzzle at 390 EN: the Base column is narrow, so `max_connec / tions = 20`, `worker_thr / eads = 4`, `session_ex / piry = 20` break inside the word (`pz2-full-390.png`). Fix: give the Base column more width than the sides on a phone, or stack Base above Side A and Side B.
4. **Minor. Quiet "Record 1 / 2 / 3 / 5 / 8 / 13" buttons have no border.** Planning poker after the cards are revealed, 390 EN: the alternatives read as loose grey text, not as controls, although they are 44 px high (`poker2-390.png`). Fix: give them the secondary button border, or the same chip look as the cards.
5. **Minor. Planning poker: the Reveal button appears and moves the item card.** 390 EN: before the first vote the item card is full width; once votes arrive, Reveal appears on the right and the card narrows with a reflow of the page (compare `sel2-390.png` and `poker-view.png`). Fix: reserve the Reveal slot from the start, disabled, so nothing shifts.
6. **Minor. "Put back" and "Mark as done" are small text buttons beside large primary ones.** Sprint Planning selection and the coach card, 390 EN: they are 44 px high but have no border or fill (`sel3-390.png`); the coach's "Mark as done" is a bordered button, "Put back" is not. Fix: use one quiet-button style with a border for every secondary action on a phone.

## Nice to have

- The lobby's "Start the game" is dimmed with "Waiting for at least 3 players." under it: clear. In a local game the Remove (x) buttons and the "Lock the room" line sit below the primary action and are quiet: fine.
- The empty-state "Nothing here" blocks (Sprint Backlog, In Progress, Done) are good; a short hint under "Sprint Backlog: Nothing here" ("Take items from the Product Backlog") would remove one guess on the first visit.
- The Merge puzzle's three-column view could mark which side wins on each line with a small chip, since the rule is written above it.

## What I checked

- Start page, lobby (Scrum and Kanban, EN and RO), real room lobby with code and link, link join with a second browser, practice game Scrum (Sprint Planning from goal vote to selection, Planning poker, work phase with Take, Open, switching countdown, Review column, merge puzzle), practice game Kanban round 1 selection in RO at 360, guided tour steps 1, 3, 12, 14 at 390 and 360.
- No horizontal overflow at 360, 768 and 1280 on the Sprint work screen (document width equals viewport); 390 and 360 on the lobby, start page, tour.
- 44 px targets: every visible button, link and summary I listed on the start page, lobby, poker, selection, work and tour screens measured 44 px or more (radio rows in the goal vote are 324 x 160 labels).
- Contrast: body text, the yellow and pink buttons and chips on dark grounds read well in every screenshot; I did not run a contrast tool this pass.
- Failed engine load, with the chunk blocked by a route.

## What I could not reach

- A three-player room played through (needs three live browsers; I held two, one only for the link join), so the real-game retrospective footer, "No notes to vote on", and the real finish confirms are unseen this pass.
- The Kanban game past round 1 selection (no WIP-limit, work item age or delivery review screens), the Romanian retrospective, the Scrum Master timer announcements.
- Screen readers and real devices.
