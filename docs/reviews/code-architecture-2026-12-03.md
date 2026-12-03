# Code, maintainability and architecture review, third pass, 3 December 2026

Commit under review: cf8a085 (clean tree apart from other reviewers' reports). Rubric: the "Review scale" bullet of `docs/spec.md` section 9 (blocker, major, minor; yardstick for code: correctness, tests on risky paths, coupling, clarity).

## 1. Scores

| Area | Previous (19 Nov, final) | Now | Threshold |
|---|---|---|---|
| Code quality | 9 | **9** | 9 |
| Maintainability | 9 | **9** | 9 |
| Architecture design | 9 | **9** | 9 |

No blocker, no major. Five minors (section 3).

## 2. Previous minors (D-119 to D-122)

| Previous | Status | Evidence |
|---|---|---|
| m-1 unchecked dynamic copy keys | Closed | `app/i18n/test/dynamic-keys.test.ts` (D-122) expands every `key(...)` template over named value sets and fails on a new placeholder. |
| m-2 decision ids rarely cited | Closed | 75 distinct `D-nnn` ids now appear in tests (was 7); new tests carry their id (`worker/test/room.test.ts:16`, `http.test.ts:139`, `app/game/test/*`). |
| m-3 no error boundary, no guard in local/tour transports | Closed | `app/game/Guard.tsx` (`useErrorBoundary`, `crashed()` keeps the seat); `try/catch` in `app/game/local/transport.ts:31` and `tour/transport.ts:20`; `app/game/test/guard.test.ts`. |
| m-4 plan pull duplicated | Closed | `shiftItem` in `core/machine/util.ts:30`, used by `kanban.ts:44,50` and `scrum-plan.ts:155,160`; guards and stamps stay per framework. |
| m-5 `loaded` flag before read | Closed | `RoomHandler` keeps the `loading` promise and resets it on failure (`worker/src/room.ts:64,241-247`); test D-119 in `worker/test/room.test.ts:16`. |
| m-6 wall-clock budget in unit test | Closed | `worker/test/benchmark.test.ts:12` asserts the budget only when run as `npm run bench`. |
| m-7 spec contradiction 256 vs 128 | Closed | no "256 listed" sentence is left in `docs/spec.md`. |
| m-8 `framework` guards in `flow.ts` | Closed | a search for `framework ===` and `framework !==` in `core/machine/*.ts` finds none; Kanban-only behaviour sits behind `FrameworkRules` (D-121). |
| m-9 drafts not cleared on transport change | Closed | `release()` calls `clearDrafts()` (`app/game/controller.ts:66-71`), used by `connect`, `startLocal`, `startTour`, `teardown`. |

## 3. New findings

### Blockers and majors
None.

### Minors

- **m-1. Minor. `limitKey` folds every IPv4-mapped IPv6 address into one bucket.** `worker/src/http.ts:49-59`. Run on `::ffff:203.0.113.9`, `::ffff:198.51.100.7` and `::ffff:cb00:7109`: all three return `0:0:0:0::/64`, so such clients would share one create limit and one socket limit. Cloudflare normally sends plain IPv4 in `cf-connecting-ip`, so exposure is low, but the doc comment promises "an IPv4 address as it is". Fix: when the first five groups are zero and the sixth is `ffff`, return the embedded IPv4 (dotted, or the last two groups converted) as the key; add the case to the D-123 test (`worker/test/http.test.ts:139`). Size S.
- **m-2. Minor. `SocketPolicy.overLimit` is dense and mutates its argument.** `worker/src/sockets.ts:170-185`. One nested ternary decides the strike count; the window state is written to the socket and then copied field by field onto the `attachment` the caller holds. It is correct (tests: `worker/test/seams.test.ts:77-90`, `worker/test/hardening.test.ts:225-244` cover limited, reset and abusive), but a reader has to simulate it. Fix: compute `windowStart`, `count` and `strikes` with one `if` per case, write once, and return the new attachment (or name the function so the in-place update is visible). Size S.
- **m-3. Minor. The D-127 load-failure path is guarded by source-text assertions, not behaviour.** `app/game/test/split.test.ts:34-50` checks that `controller.ts` contains the strings `import('./local/transport.ts')` and `store.set({ startError: 'load', busy: null })`, and that `Start.tsx` matches a regex. A reformat breaks them; a real regression in `loaded` passes them. `controller.test.ts:237` covers "leave while loading" but not (a) a rejected `import()` giving `startError: 'load'`, nor (b) a second start replacing a first one in flight (the `attempt` counter, `controller.ts:60-71,134-146`). Fix: make the loader a seam the test can replace and assert both cases on `store`. Size S.
- **m-4. Minor. `moduleSideEffects` for `core/` is guarded in one direction only.** `astro.config.mjs:13-17`. Marking the core free of load-time effects is right today (it is pure), and the first-load budget (`scripts/check-dist.mjs:14`, now 372 144 B against 400 000 B) catches the engine coming back. Nothing catches a core module that later gains a top-level effect (a registry filled at import, a module-level cache): the build would drop it silently while the tests still pass. Fix: a core test or a `code-rules` check that refuses top-level call statements and assignments to imported bindings in `core/**/*.ts`. Size S.
- **m-5. Minor. `scripts/code-rules.mjs` has three small blind spots.** (a) Inline `<script>` bodies in `.astro` are not scanned (`app/pages/[...kit].astro:66`; only the frontmatter and `<!--` are checked). (b) "Doc comments on exported symbols only" is not enforced: a `/** */` above a non-exported declaration passes. (c) The tokenizer picks regex or division from the previous token, so `if (x) /re/.test(y)` or an apostrophe in JSX text can hide or invent a comment; `scripts/code-rules.test.mjs` does not pin these cases. `npm run rules` reports 0 problems today, so these are gaps in the guard, not defects. Fix: run `scriptComments` over `<script>` bodies, flag a doc comment before a non-exported declaration, add the tokenizer cases as tests. Size S.

## 4. Architecture and carried-over notes

- Seams hold: the core stays pure (no clock, DOM or network in `core/`); the server is the only authority; the client picks a variant through `byFramework`; dispatch is exhaustive by action type (`core/machine/reduce.ts`, `core/test/dispatch.test.ts`).
- D-123 lives in `SocketPolicy` and `http.ts`; `room.ts` (447 lines) only routes the verdict (`room.ts:162-171`).
- D-130 is safe on seat handling: a seat is written only on `welcome` (`app/game/transport/remote.ts:213-215`), so a link that fails to join leaves the old seat alone. The order of entry is pinned by the `entryFor` tests (`app/game/test/controller.test.ts:64-78`).
- D-127 split is clean: `controller.ts` is the only importer of the two engine transports, and `split.test.ts` fails if any other file imports them statically.
- Carried nice-to-haves, unchanged and harmless: `controller.ts` is a module of globals (`transport`, `attempt`, `tourFramework`, `saidId`) reset by `leave()` in tests; a created object (`createController(env)`) would remove the stubs. The browser e2e runs are still outside CI.
- Largest files: `app/i18n/en.ts` and `ro.ts` (about 1250 lines each, data), `app/kit/Gallery.tsx` 603 (dev-only kit page, refused by the output check), `core/state.ts` 584. Nothing mixes concerns.

## 5. What I checked

Commands, all green at cf8a085 (output in `.qa/code-12-03/checks.txt`):
- `npm run test:all`: root suite 76 of 76 pass; room-server suite 119 of 119 pass (`cd worker && npm test` count).
- `npm run typecheck`: clean.
- `npm run rules`: `code-rules: 0 problem(s)`.
- `npm run check`: `dist ok; js first load 372144 B, js 456287 B, css 90357 B, fonts 206232 B`.

Read: `worker/src/sockets.ts` (whole), `http.ts` (limit key, address, capped read), `room.ts` (message path, load), `app/game/controller.ts` (whole), `app/game/Guard.tsx`, `astro.config.mjs`, `scripts/code-rules.mjs` (whole), `scripts/check-dist.mjs` (first-load part) and its tests by name, `app/game/test/split.test.ts`, `controller.test.ts` (entry and start tests), `worker/test/hardening.test.ts` and `seams.test.ts` (strikes), `docs/spec.md` D-119 to D-130. Ran `limitKey` on IPv4-mapped and IPv6 samples (`.qa/code-12-03/k.mts`).

## 6. What I could not reach

Browser rendering and the e2e runs (not run, as instructed); `npm run build`; the screens, CSS and copy of D-126, D-128 and D-129 beyond their test names; real Durable Object behaviour (gates, hibernation, alarm retry) and the platform rate-limiter binding.
