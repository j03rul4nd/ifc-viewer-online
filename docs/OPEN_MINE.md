# Open what is mine, and scenes

Two things, for who has projects (`hasProjects()`): **Open IFC** lists the models
of the projects, and a model can be opened **the way somebody left it**. With the
switch off nothing of this is loaded and the viewer is the one of always.

## What a scene is

A way of seeing a model, with a name. It belongs to a project and to a discipline
of it (a chain of versions), not to one version: it is applied to the version that
is opened.

It is a scene document (`docs/SCENE_FORMAT.md`) with one optional part more,
`show` (`src/lib/scene-doc/scene-show.ts`). What the format already said stays
where it was: background, map, data layers and devices. `show` has the rest:

| Part | What it keeps |
|---|---|
| `models` | the model and the ones beside it, in order: a version of a project, an address, or a file kept in Files. Of each: seen or not, opacity, where it was moved |
| `see` | what is hidden, as rules (below) |
| `camera`, `cuts` | in scene metres, with the origin they were measured from; the cuts, filled or not. The lens is not kept |
| `map` | base map, relief, buildings and detail, look, each kind of thing on or off, underground, the light on the relief, and the point that the map was held by: `of` (which model) and `at` (where its centre was). Another version has its centre elsewhere, and the place is worked out again |
| `left` | what was on screen and a scene cannot keep (scans, meshes, videos). Said when it is saved |

Readers from before ignore `show`; a link or a file from before has none and opens
as it always did. A shared link (`#scene=`) does not carry `show`: a link leaves
the company, and `show` names its projects.

## What is seen, for any version

A rule says what a thing is: `{ m, storey?, class?, layer?, system?, classification?, property? }`.
All that it says has to be true. `m` is the model it is about. Names are compared
without capitals, accents or double spaces.

`{ m, ids: [GlobalId] }` is only for elements picked one by one. When a scene is
saved the hidden elements are turned into rules, in this order: what was switched
off as a group stays that group; whole storeys; whole classes; whole classes of
one storey (three elements or more); the rest, by GlobalId.

A scene is applied whole or it says what is missing, in one line: "The storey P03
is not in this model". It never picks something similar. A rule that finds nothing in
this version stays in the scene when it is saved again: the next version can have it.

## Where it lives, and two people at once

A row of the project (`src/lib/evidence/rows.ts`), of kind `scene`, id `scene:<uuid>`:

```
{ name, stream, view, order, always, off }
```

`view` is the document with its picture (a small WebP), an id, and the id of the
one it was made from (`on`). It is in `site/<project>.gz`, so it travels, joins and
goes in the copies like the levels and the requests.

- **Two people save the same scene at once**: both start from the same `on`. The
  last one is the scene; the other shows beside it, with the name of who made it.
  Nothing is written to work that out, and it is the same in every computer.
- **Renamed by one, saved by another**: both count.
- **Deleted** says which `view` it deletes. If somebody saved another one
  meanwhile, the scene stays. Undo takes the line back.
- **Always open like this** is one per discipline, for the whole project: the last
  one that was marked.
- **In another project**: a copy, with its own row. The models beside it still say
  where they are from.

Code from before carries the kind without knowing it and joins it the same way.

## Keys

Nothing that opens a door is written: headers, passwords, keys and tokens in an
address, and the address of an own map. `keyless()` goes through the whole
document, and a test looks for them in the row, the copy and the picture's data.
The scene says which source had one. When it is opened, the key of that same
source is taken from this browser if it is here; if not, it is said where to put
it and the rest opens. What did not load stays in the list of live data as "Not loaded".

Before asking other servers for data the person is asked, once for each scene and
server, in this browser (`servers.ts`). Who saved the scene had them on already
and is not asked. A server that was added later is asked about again.

## Opening

From the fastest to the slowest, and always saying which:

1. already on screen: nothing is loaded again;
2. in this browser, and drawn before: from the copy that is ready, without reading the IFC;
3. in this browser: it is converted, and the copy stays;
4. only in the shared project: it is brought, with its percentage, checked by its hash and kept;
5. nowhere: it is said, and the file can be dropped there. Its hash has to be the one of the version.

A scene is seen before its map: models, what is hidden, cuts and camera first;
then map, layers and devices, each on its own. One that fails does not stop the rest.

Layers, systems, classifications and properties are read from the IFC, in a worker
(`groups.ts`). What each rule reached is kept for that file in this browser
(`reach-kept.ts`), so the same scene does not read it again.

What is on screen and is not of the scene is hidden, not taken out. The settings
that somebody has saved of the map, layers and devices are not changed by a scene.

Live data keeps its own rules: the hour of the source, and what does not answer
says so. Sample data says that it is sample data.
