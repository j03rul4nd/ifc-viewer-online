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
Batch 2, wave 1: finish what was in progress, then the contract for A (decisions), B (review) and C (reply).

| Agent | Where | What | State |
|---|---|---|---|
| ad077c56e5d961e2c | `-ronda-b`, `wip/ronda-separar`, 3473 | Move versions of another building to their own project, with undo; a deleted version leaves the next round marked as stale | running |
| a561e0da40d7a6c2f | `-ronda-a`, `wip/ronda-choques`, 3472 | Parts without shape are told in clashes; issues made from clashes are followed up | running |
| a93f5cc875f2d0c14 | `-ronda-d`, `wip/ronda-opciones`, 3474 | Version tree, compare and choose an option. Belongs to batch 3: goes to `feat/version-round-3`, not to `feat/version-round` | running |

`-ronda-c` holds `fix/streamed-placement` (draft PR #998). Dev server 3470 is the one Joel uses (`feat/version-round`): it must always work. 3475 serves a build (pid in the scratchpad, `me/serve.pid`).

## Done in batch 2 before it started
- The score chart has one line per discipline, with version, number and file (`315997b94`).
- A file named option, variant, another building or zone is asked, not taken for the next version (`3ac223a7d`).

- Viewer opened from the workspace: the file is named once (Joel, 24 Dec), tree and language right, and it checks with the project's own rules, so its score and count are the project's (83 and 148 on the house; it said 75 and 172).

- Contract of batch 2 written: `VERSION_ROUND.md` "Batch 2" and `src/lib/workspace/decide/types.ts`. `Issue.said` is stored, read back and joined.

## Next
0. When the three agents are done: tell the session "Mapa 3D IFC Viewer Online" (uds:/run/user/1000/cc-socks/128257.sock) that it has 40 quiet minutes to measure, do only light work meanwhile, and launch wave 2 when it says it is done.
1. Merge origin/main and the two agents' branches (separar, choques), checking them myself; wire `separate()` for automatic placement when the round says `other-model`.
2. Section 2 of the brief against the code: figures that contradict each other, two "v1" rows, removing a version cleanly, backup of rounds and clashes, link content, screens that ask too much.
3. (Contract: done.)
4. Wave 2 (logic, truth models, Today and Project), wave 3 (review mode, sheet/reply/send, text test), integration, reviewers, then E, F and the exam.

## Decisions taken without asking (easy to change)
- An option or a part is a chain of its own (`Delivery.stream` `S~oB`, `S~p2`): nothing that counts versions can take it for the current one.
- Asked only when the name gives a sign or an option is open; otherwise it goes in as the next version.

## Open problems
- `HOSP…P01.ifc` places 30 of 89 railings some 106 m from the building; it is so in the file. Idea: say it.
- Two buildings of the same discipline without a sign in the name go to one chain, unless the round finds it is another model.

## Waiting for Joel
Merge La Ronda (#999), #997, #998; phase 4 (links with answers, mail); `pk_test_` key for local sign-in; native review of translations.
