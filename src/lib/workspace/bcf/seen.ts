// What a view of a BCF hides. It is read from the topic as it came, and not
// kept with the issue: what came in before this was looked at has it too.

import { strFromU8 } from 'fflate'
import type { BcfViewpoint } from '../../../types'
import { convert } from './convert'
import { viewsIn, type Kept } from './kept'
import { rowsOf } from './store'
import { attrOf, kid, kids, readXml } from './xml'

/** Undefined: nothing is hidden, or it is not known. */
export function seenIn(k: Kept, view: string): BcfViewpoint['seen'] {
  // In 2.0 each element says it of itself: written with the lists of 2.1 it is read as the others.
  const t = k.v === '2.0' ? convert(k, '2.1', {}, new Map()) : k, w = viewsIn(t.markup, t.v).find((x) => x.guid === view)
  const file = w && t.files.find((f) => f.p.toLowerCase() === w.file.toLowerCase()); if (!file) return undefined
  const s = strFromU8(file.b), box = kid(kid(readXml(s), 'Components'), 'Visibility'); if (!box) return undefined
  const except = [...new Set(kids(kid(box, 'Exceptions'), 'Component').map((n) => attrOf(s, n, 'IfcGuid')).filter(Boolean))]
  return except.length ? { all: ['true', '1'].includes(attrOf(s, box, 'DefaultVisibility')), except } : undefined
}

/** The one an issue opens with: the last that somebody saved here, and if there is none, the first of its file. */
export async function ownView(issue: string, views: readonly BcfViewpoint[]): Promise<BcfViewpoint | undefined> {
  const l = views.filter((v) => v.cameraPosition); if (l.length < 2) return l[0]
  const k = (await rowsOf([issue]).catch(() => null))?.rows.get(issue)?.kept, came = new Set(k ? viewsIn(k.markup, k.v).map((w) => w.guid) : []), here = l.filter((v) => !came.has(v.guid))
  return here[here.length - 1] ?? l[0]
}

/** The view, with what it hides. */
export async function withSeen(issue: string, v: BcfViewpoint): Promise<BcfViewpoint> {
  if (v.seen) return v
  const k = (await rowsOf([issue]).catch(() => null))?.rows.get(issue)?.kept, seen = k && seenIn(k, v.guid)
  return seen ? { ...v, seen } : v
}
