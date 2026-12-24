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
Batch 2, wave 2 (started 01:08, 24 Dec). Wave 1 is closed: contract written, `wip/ronda-separar` and `wip/ronda-choques` checked and merged.

| Agent | Where | What | State |
|---|---|---|---|
| acd9ea4318353d104 | `-ronda-a`, `wip/ronda-decisiones`, 3472 | Decisions, clashes between versions, `reviewOf`, backup | running |
| a60715b45d64a29e7 | `-ronda-d`, `wip/ronda-verdad` | Models with a known truth and `truth.test.ts` | running |
| a0fbfcae0e6ecd0c3 | `-ronda-b`, `wip/ronda-hoy`, 3473 | Today, Project, first time with an example | running |

They were told: nothing heavy before 01:45. Common rules given to them: scratchpad `COMUN.md`. The top of the progress page is written in `ronda-avances/ahora.json`; `node add.mjs` makes the page again.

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

## Next
0. The session "Mapa 3D IFC Viewer Online" (uds:/run/user/1000/cc-socks/128257.sock) has its 40 quiet minutes from 01:05 on 24 Dec. Only light work until it says it is done (or 01:50), then wave 2.
1. When each agent of wave 2 reports: check it myself (tests, browser with the campus), merge, run `truth.test.ts` against the logic, connect Today to `reviewOf()`.
2. Wave 3 (review mode; sheet, reply and send; text test), integration, reviewers, then E, F and the exam.
3. Bring origin/main before wave 3.

## Decisions taken without asking (easy to change)
- An option or a part is a chain of its own (`Delivery.stream` `S~oB`, `S~p2`): nothing that counts versions can take it for the current one.
- Asked only when the name gives a sign or an option is open; otherwise it goes in as the next version.

## Open problems
- `HOSP…P01.ifc` places 30 of 89 railings some 106 m from the building; it is so in the file. Idea: say it.
- Two buildings of the same discipline without a sign in the name go to one chain, unless the round finds it is another model.

## Waiting for Joel
Merge La Ronda (#999), #997, #998; phase 4 (links with answers, mail); `pk_test_` key for local sign-in; native review of translations.
