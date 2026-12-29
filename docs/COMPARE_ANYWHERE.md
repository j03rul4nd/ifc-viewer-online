# Compare from anywhere

One question, "What do you compare it with?", from any place where an IFC is
being seen. The classic comparator (docs/VERSION_COMPARE.md) stays as it is,
one click away, for tolerances, reports, IDS and BCF.

## The sheet: three doors and nothing else

| Door | What it is | Who sees it |
|---|---|---|
| A file | dropped or chosen; it is read in the browser and goes nowhere | everybody |
| A version you already have | the versions of the projects, with picture, date, discipline and project; the most alike first, already ticked; up to 5 | `hasProjects()` |
| Ask somebody for it | a person of the team, or a message to copy for somebody outside | `hasProjects()` |

Opened from: the viewer (Compare, and dropping an IFC on another one), the page
of a project, the page of a version, a version in its history, a file in Files and the room where Files
opens it (`studio/Studio.tsx`). All of them call `askWhat(version)` in `src/lib/compare/any/open.ts`; there is one sheet.

With the switch off (`hasProjects()` false) the viewer has the first door only
and the link to the classic tools. Without any model loaded, Compare opens the
classic comparator, as today, and `?compare` links do the same.

## Nothing of the viewer is touched

The result is a layer over the page with **a viewer of its own**. The one below
is paused, not painted: there is nothing to give back because nothing is taken.
What has to be the same before and after (`settings.test.ts`, and in the browser
with `node scripts/e2e/compare-keeps-settings.mjs <site> <url of an IFC> <another IFC>`):

- camera (position, target, lens) and walk mode
- models loaded, their visibility, transform and opacity
- hidden storeys and categories, isolation, palette and presentation look
- section planes and boxes, measurements, selection and inspector
- issue list, overlay, IDS results, map, open panels and sidebar

Three things are shared by all the viewers of a page and are saved and put back:
the datum of BCF viewpoints, the inspector target and the focus of the keyboard.
Keys go to the layer alone while it is open (`gate.ts`), and so do dropped files.
Back is one button and Escape.

## In what order the result comes

1. **Identifiers** (`skim.ts`): both files are read as bytes. New and gone
   elements by GlobalId, in under a second for 80 MB. The sentence says that
   what changed is still being looked at. If the identifiers do not last, or the
   files share almost nothing, no number is said at this step.
2. **Elements** (`snapshotIfc`, exact): what changed, and the final numbers.
   Same engine as the rounds (`round/elements.ts`), so both say the same.
3. **3D**: the version on screen from the cache of the viewer, the other one
   converted. Over 100 MB, or with little memory, it waits for a button.

Each version is read once and kept while the page is open. With several
versions each one is compared with the one before it; going from one to another
reads nothing again.

Never "no changes" before step 2 has finished, and what could not be compared
is always said: another work, moved, turned, another unit, no identifiers,
unreadable lines, shapes that could not be measured.

## One screen for who has projects

`Download` takes from the comparison on screen a report (PDF), a list (Excel) or
issues (BCF). They are made by the builders of the classic comparator, with the
changes, the numbers and the words of the screen (`any/report.ts`): the first 60
with a picture, the first 300 with a card, and it is said when there are more.
The way to the classic one is only "Compare with other tolerances", and there is
nothing to buy in it. The free viewer keeps its link and its screen.

With several disciplines open, the question starts with one that has come more
than once, and lists the versions of its own project first. A direction is said
on the plan ("towards the left of the plan"), as in the rounds: nobody has
checked that the north of the file is the real one.

The classic comparator is the exception: "Report, tolerances and BCF" gives it the
two files, it begins at once, and it works on the scene as it always has (it loads
both models there).

"Compare two versions", in the history of a project, opens this same screen. Its
address, `/workspace/round/<project>/compare?from=&to=`, can be sent, and holds
for two versions that come one after the other too; closing the comparison goes
back to the project. What only the old page of that address had is here now, for
any two versions of a project compared inside the workspace:

- **Problems** (`round/history/Between.tsx`): new, still there and fixed between the
  two, with a stop, and the way to the page of the version, where things are decided.
- **"What is this?" and "Its story"** of the element that is seen, over the 3D.
- Rows that read the same are one, with its number, and the 3D shows them all.
- Identifiers that a version in between made again are followed through it
  (`knownBetween` in `round/free.ts`), and it is said when nobody compared that one.
- Versions of one project go in the order they came, whatever date their files say.

The two lists of versions, From and To, are gone: "Another version" adds any of
them, and the strip below goes from one pair to another.

## A request

On the page Today the question comes before the rest (`round/ask/AsksToday.tsx`);
what one waits for from others goes below, and does not count as something to do.

A row of the project (`src/lib/evidence/rows.ts`), of kind `ask`:

```
id   ask:<uuid>
set  { what, stream?, to: {id, name}, from: {id, name}, at, about? }
     { done: { deliveryId, at } }      the version arrived
     { off: true }                     withdrawn
```

It is in the part `site/<project>.gz` of the shared project, next to levels and
sets. Two people who write at once lose nothing: a row is the list of what was
said of it and both lists are joined. Code from before carries a kind that it
does not know as it is, and joins it the same way.

- **Asked**: a line in Today with the button to drop the file. If the project is
  not on that computer yet, it is brought first.
- **Asker**: "It is here: compare" as soon as the version is in the project.
  The request is answered by the version that came through its button, or by any
  later one of the same discipline. That is worked out, not written twice.
- **Withdraw**: the asker, at any moment. `off` wins over `done`.
- **Outside the company**: the reception link of the project, with the message
  ready to copy. Nothing is sent by us.

Without an account or a team that door is one sentence that says what it needs.

## Pictures

`VersionPicture` is the only place that draws the picture of a version. It shows
the one that is kept, or a plain tile. Better covers only need to change that file.
