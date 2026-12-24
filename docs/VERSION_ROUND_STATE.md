# La Ronda: working state

Read after every compaction, in this order: this file, the briefs, `docs/VERSION_ROUND.md` (contract), `git log`.

## Briefs (Joel, 24 Dec 2026)
- Order and rules: `/home/joel/joel/ronda-avances/encargos/LEEME-PRIMERO.md`
- Quality exam: `/home/joel/joel/ronda-avances/encargos/CALIDAD.md`
- Current batch: `/home/joel/joel/ronda-avances/SEGUNDA-TANDA.md` (batch 2)
- Batches 3 to 7: `/home/joel/joel/ronda-avances/encargos/TANDA-*.md`, each read only when its turn comes.

Never without Joel's clear yes: merge to main, publish, migrate, spend, turn on payments or mail, deploy cf-worker.
"Muy bien, continúa" means: go on with the queue. It is not that yes.

## Now
Batch 2, wave 3 (03:05, 24 Dec). Merged: `wip/ronda-separar`, `-choques`, `-decisiones`, `-verdad`, `-hoy` (Today, Project, first time) and `-envio` (sheet, answer, Send).

| Agent | Where | What | State |
|---|---|---|---|
| a23f825994aae0d09 | `-ronda-a`, `wip/ronda-revision`, 3472 | Review mode; told to merge this branch before it reports | running |
| ae9b2bb137712bbfa | `-ronda-b`, `wip/ronda-textos`, 3473 | Text and state test of every screen (`TEXTOS.md`) | running |
| none | `-ronda-d` (merged, clean) | free for the next agent | |

Common rules given to them: scratchpad `COMUN.md`. The top of the progress page is written in `ronda-avances/ahora.json`; `node add.mjs` makes the page again.

| Kept for later | Where | What |
|---|---|---|
| batch 3 | branch `wip/ronda-opciones` (no worktree) (`76c2b8278`) | Version tree, compare and choose an option. Goes to `feat/version-round-3`. It touches RealProjects, RoundPage, strings, prepare and model: conflicts expected |

`-ronda-c` holds `fix/streamed-placement` (draft PR #998). Dev server 3470 is the one Joel uses (`feat/version-round`): it must always work. 3475 serves a build (pid in the scratchpad, `me/serve.pid`).

## Done in batch 2 before it started
- The score chart has one line per discipline, with version, number and file (`315997b94`).
- A file named option, variant, another building or zone is asked, not taken for the next version (`3ac223a7d`).

- Viewer opened from the workspace: the file is named once (Joel, 24 Dec), tree and language right, and it checks with the project's own rules, so its score and count are the project's (83 and 148 on the house; it said 75 and 172).

- Contract of batch 2 written: `VERSION_ROUND.md` "Batch 2" and `src/lib/workspace/decide/types.ts`. `Issue.said` is stored, read back and joined.

- Names of an office (Buildwise campus, DigitalHub): PHASE is the next delivery; FAC, INT, LFT are models of their own, told by the word that changes. 12 real files, 4 models, 1 yes, 24 s (`round/model-name.ts`).
- What the app placed by itself and is another building moves by itself, with undo. Not when its ISO code says it is that very model.
- Project, discipline and version always together, in the queue, the plan and the table.

- Memory of decisions, clashes between versions and both backups (`decide/`), proved in two tabs and against 8 models with a known truth: 25 of 25. They found seven faults, all fixed.

- Today, Project and the review count the same list (`sections/round/asks.ts`, over `openReview()` and `lookOver()`); a first version asks about what it has. What was accepted asks no more.
- The person's sheet, the answer code and Send with one button per person (`round-send/`, `round-link/`). Numbers for Revit only when the file comes from Revit and no two different things share one; pasting them into Revit itself is untried.
- Two faults found by joining them: Today read for ever (reading the issues announced a change; fixed in `issues/store.ts`), and several disciplines dropped together put the front of the building on top of the structure when that one was exported first (`round/plan.ts`, `ownFirst`).

Whole test suite at 02:02: 13,338 passed, 2 failed. One was real (the same file in two tabs could make two projects, fixed), the other (`ifc-source`, 5 s limit) passes alone: the computer was loaded. The later changes were tested in `src/lib/workspace`, `src/lib/ids` and `src/components`, not with the whole suite again.

Switch-off checks on the production build of `784f0b4cb`+docs (02:35, 24 Dec): home, home in Spanish, blog, pricing, workspace and round link open without errors and load no file of La Ronda (only the "not available" page of the link). Ordinary viewer: opens two models, validates, searches for clashes and compares two versions, without errors. Not checked: real sign-in (no key here). To repeat before asking to merge.

## Next
1. When the review reports: check it with the campus, merge, `reviewPath` to it, answers inside it.
2. When the text test reports: look at the sheets, fix, add the screens of the review and Send. Then full build, all tests, switch-off checks.
3. New reviewers (first-timer, breaker, design eye), then E, F and the exam.

## Decisions taken without asking (easy to change)
- An option or a part is a chain of its own (`Delivery.stream` `S~oB`, `S~p2`): nothing that counts versions can take it for the current one.
- Asked only when the name gives a sign or an option is open; otherwise it goes in as the next version.

## Open problems
- Ordinary viewer, comparing versions: a removed element says "no longer in" and names the OLD file. It was so before La Ronda; fixed apart, draft PR #1007.
- `HOSP…P01.ifc` places 30 of 89 railings some 106 m from the building; it is so in the file. Idea: say it.
- Two buildings of the same discipline without a sign in the name go to one chain, unless the round finds it is another model.

## Waiting for Joel
Merge La Ronda (#999), #997, #998, #1007; phase 4 (links with answers, mail); `pk_test_` key for local sign-in; native review of translations.
