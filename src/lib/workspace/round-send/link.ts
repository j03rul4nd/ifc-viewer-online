// ─── The sheet of one person, inside a link ──────────────────────────────────
// Pure. Projects live in one browser, so the list of one person travels in the
// address itself, after the #, compressed. Mail programs cut long links, so it
// always fits: first the details go, then the last issues, and the sheet says
// how many are missing. Reading one is in link-open.

import type { Issue } from '../issues/model'
import type { Delivery, Project } from '../projects/model'
import type { Round } from '../round/types'
import { mustBeCurrent } from '../round/stale'
import { MAX, line, lines, pipe } from './link-open'
import { asSent } from './send'
import { MAX_LINK, type LinkSheet, type Parcel } from './types'

/** What is left of MAX_LINK for the sheet once the address of the page is written. */
export const MAX_PACKED = MAX_LINK - 100

// ── Writing it ────────────────────────────────────────────────────────────────

/** Everything of the parcel, still without a limit. `round` gives the storeys, and the identifiers the elements have now. */
export function sheetOf(parcel: Parcel, o: { project: Project; delivery: Delivery; by: string; round?: Round | null }): LinkSheet {
  mustBeCurrent(o.project, o.round)
  const storey = new Map((o.round?.items ?? []).flatMap((x) => (x.el?.g && x.el.storey ? [[x.el.g, x.el.storey] as const] : [])))
  return {
    v: 1, project: line(o.project.name, MAX.name), version: line(o.delivery.label, MAX.name), date: o.delivery.at.slice(0, 10), from: line(o.by, MAX.name), who: line(parcel.who, MAX.name),
    items: parcel.issues.map((i: Issue) => ({
      n: i.n, title: line(i.title, MAX.title), priority: i.priority, ...(i.due ? { due: i.due } : {}), ...(i.description.trim() ? { text: lines(i.description, MAX.text) } : {}),
      els: asSent(i, o.round).elements.map((e): [string, string, string, string] => [line(e.n ?? '', MAX.name), line(e.c ?? '', 60), line(storey.get(e.g) ?? '', MAX.name), e.g]),
    })),
  }
}

/** Elements and letters per issue, from all to nothing. */
const LEVELS: ReadonlyArray<[els: number, text: number]> = [[MAX.els, MAX.text], [20, 600], [10, 300], [5, 160], [3, 80], [1, 0], [0, 0]]

function shortened(s: LinkSheet, [els, text]: [number, number], keep: number): LinkSheet {
  const left = s.items.length - keep + (s.more ?? 0)
  return {
    v: 1, project: s.project, version: s.version, date: s.date, from: s.from, who: s.who,
    items: s.items.slice(0, keep).map(({ text: t, more, els: all, ...i }) => { const out = all.length - Math.min(els, all.length) + (more ?? 0); return { ...i, ...(t && text ? { text: lines(t, text) } : {}), els: all.slice(0, els), ...(out ? { more: out } : {}) } }),
    ...(left ? { more: left } : {}),
  }
}

/** `max` counts the characters of the sheet alone; the default leaves room for the address. */
export async function packSheet(s: LinkSheet, max = MAX_PACKED): Promise<string> {
  const top = Math.min(s.items.length, MAX.items), pack = (level: [number, number], keep: number): Promise<string> => deflate(JSON.stringify(shortened(s, level, keep)))
  for (const level of LEVELS) { const p = await pack(level, top); if (p.length <= max) return p }
  // Not even bare: the most urgent that fit.
  const bare = LEVELS[LEVELS.length - 1]
  let fits = 0, over = top, best = await pack(bare, 0)
  while (over - fits > 1) { const mid = (fits + over) >> 1, p = await pack(bare, mid); if (p.length <= max) { fits = mid; best = p } else over = mid }
  return best
}

// ── gzip and base64url ────────────────────────────────────────────────────────

async function deflate(text: string): Promise<string> {
  const b = await pipe(new TextEncoder().encode(text), new CompressionStream('gzip'))
  let s = ''
  for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000))
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
