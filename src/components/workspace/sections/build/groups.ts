// A list of a hundred codes says nothing: the pieces of one kind and one task are
// one line ("Beams · span 5"), that opens. Pure.

import type { Build } from '../../../../lib/workspace/build/pieces'
import type { BuildFile } from '../../../../lib/workspace/build/types'

export interface Item { t: number; /** Said only when it is on the screen: there may be sixty thousand. */ more?: () => string }
export interface Group { key: string; /** Its class. */ c: string; /** Its task, or where they are. */ of: string; items: Item[] }

/** Of a task that is only of one piece, the one it is inside of says more. */
export function groupsOf(f: BuildFile, build: Build, list: readonly Item[]): Group[] {
  const at = new Map(build.pieces.map((p) => [p.t, p])), size = new Map<number, number>(), out = new Map<string, Group>()
  for (const p of build.pieces) for (const k of p.tasks) size.set(k, (size.get(k) ?? 0) + 1)
  for (const x of list) {
    const th = f.things[x.t], k = at.get(x.t)?.tasks[0], one = k !== undefined && (size.get(k) ?? 0) < 2, up = k === undefined ? -1 : f.tasks[k].up
    const of = k === undefined ? th.at : one ? (up >= 0 && f.tasks[up].up >= 0 ? f.tasks[up].n : '') || th.at : f.tasks[k].n || th.at, key = `${th.c}|${of}`, g = out.get(key)
    if (g) g.items.push(x); else out.set(key, { key, c: th.c, of, items: [x] })
  }
  return [...out.values()]
}
