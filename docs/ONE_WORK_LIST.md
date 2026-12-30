# One list of work

Steps 2, 3 and 4 of `CLEAN_WORKSPACE.md`. All of it is behind the switch of La Ronda. With it off, Tasks and Issues are the pages of before.

## Where things are

There is one list on the screen and no new store. `src/lib/workspace/work/work-all.ts` reads what there is and gives one type of row, `Entry`. Writing goes to the owner.

| In the list | Kept in | Key (the same in every computer) |
|---|---|---|
| Problem | `issues/store` | `i-<guid>` |
| Task, question | `work/store` | `t-<created>` |
| Delivery | the version, in `projects/store` | `d-<delivery id>` |
| Approval of a file or a scene (`review` of before) | `work/store` | `t-<created>`, shown as a delivery |

A question is a task with `ask: true`. With the switch off it is a normal task. The number (`#12`) is only for people: two computers can give different ones, so nothing points to it.

## The page (27 Dec)

`docs/WORK_FAST.md`, N, O and Hours, is the newest word about the page: one line that makes a task (what, when, who), a circle that finishes it with Undo, three views (list, board, deadlines), and "Delete" with Undo in the panel and with several chosen (`src/lib/workspace/work/erase.ts`). What is usual is counted in the browser and says its reason (`all-work/UsualLine.tsx`). Hours are rows of the same store (`src/lib/workspace/hours`).

## What did not exist

It goes in rows of the project (`src/lib/evidence/rows.ts`): lines that are only added, joined by union, with undo. They already travel in the copy and in shared projects. Names of people, never `m1`.

| Row | Says |
|---|---|
| `work` (`w:<key>`) | order on the board, first day, hours, what it waits for, "have a look at it" |
| `handover` (`h:<delivery id>`) | what changes and why, kind, state, who looks at it, what it fixes; each answer and each message is a line of its own |
| `room` (`p:<person>`) | hours a week of a person |
| `goal` (`goal`) | the day the project has to be finished |

What is of no project goes under the project `-`, which travels in the copy of everything.

## Columns

| | To do | Doing | To review | Done |
|---|---|---|---|---|
| Problem | open | in progress | open, and its person says "done" or somebody asked for a look | resolved, closed |
| Task, question | `open` | `doing` | `review` | `done` |
| Delivery | | draft, returned | ready | accepted, closed |

- A version with nothing written is not work of anybody: it is not counted. It can be written from its page or from New.
- The state of a delivery is worked out, never written: accepted when everybody asked said yes after it was last sent; returned when one said no. Two answers at the same time are both kept.
- Dropping a delivery in another column opens it. An answer about somebody's work is never the side effect of a drag.
- Accepting closes only the problems that the check of the new file gives as fixed. The others are named and stay open.
- Who sent it does not accept it, unless nobody else was asked. Then it says so.

## Work on rules

A task can say `job: { do, of, from }`: write, correct, review, withdraw or send; rules, an IDS, an EIR or a BCF. The set is a link of the task. `from` is the version in force when it was chosen: only a later one approved (or the set withdrawn) makes the task offer to close, and somebody says yes. The task opens the set at `/workspace/rules/library?set=<id>`.

## Days

A bar goes from its first day to its day. With only one day, it is that day. What waits for another starts the day after it ends: moving one moves the ones behind that would overlap, says how many, and one tap undoes it.

## People and projects

They are two tabs of Work and not of Team: they are the same list, counted another way, and each number opens it filtered.

- By name, never by who does more. No score.
- Anybody can say the hours of somebody, and who said them is next to them. They are written in each project where that person works, so whoever shares it sees the same.
- Hours planned in the next four weeks against the hours each one said. Without hours there is only a count, and what has no estimate is said apart.
- A project is on time, at risk or late, with the reason in words. The likely day is a range that comes from what was closed each week of the last eight. With less than four weeks or eight things closed: "not known yet".

## Shared projects

Everything travels with its project. What is of no project stays in the browser, and New says it. When tasks of others come, `WORK_CAME` makes the screens read again; nothing is sent back for it.

## Addresses

`/workspace/work` with `view`, `mine`, `project`, `who`, `kind`, `state`, `late`, `label`, `find`, and `open=<key>`; `/workspace/work/people` and `/workspace/work/projects`. The old ones do the same: `/workspace/work/12` opens task 12, `?q=is:late` filters, `/workspace/work/new` writes a new one, `/workspace/issues…` stays.

## One place (26 Dec)
The list of issues is this one: its address opens Work with only the issues in sight. What it had of its own is here too: choosing several at once, and in "More" the BCF file, the table and the report. The people and their load are in the page Team, and not a second time here.

## One message for each person (26 Dec)

- Team has one button for each person, "Write to them" (`all-work/Write.tsx`): tasks, questions, deliveries they are asked to look at and their issues, each project with the link of its list (`round/send/everything.ts`, the same that the page Send writes). It is read, corrected and copied. What was corrected is kept as a draft.
- An issue whose project has no comparison goes by its title: it is never left out in silence. The model does not go in the message, and it says so.
- Who was asked to look at a delivery and was not told is in Today (`untoldOf`). "To send" is one line for each person, of all the projects, and opens the message. That they were told about a delivery is kept apart (`lookKey`), since the message of the issues does not say it.
- A delivery opened by its address opens, also with nothing else in the list.

## Done, confirmed and still there

- Marking an issue as done says at once when the last version still has it, next to Undo (`doubt` in `data.ts`).
- In Work › Projects nothing is green while something marked as done is still in the last version, nor while no later version has come to confirm it.
- One box for the state of an issue in its panel, its page and the model (`issues/StatusSelect.tsx`). "To check" of an issue is kept beside it (`look` in `work/extra.ts`).

## Writing at the same time

- Two tabs that write the same description: the second is asked, with both texts in sight (`Body.tsx`).
- Ctrl + Z undoes and Ctrl + Shift + Z (or Ctrl + Y) does it again, also after going to another page and coming back; the notice names what it was. Only what was changed then goes back, and only where nobody changed it since. Loading the page again ends it. `c`, `j`, `k` and `/` work with the panel open.
- One label is one label however it is written. What came with an issue from another program keeps its letters in the file.
