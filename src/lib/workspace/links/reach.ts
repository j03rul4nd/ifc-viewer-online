// ─── Who can open a link ─────────────────────────────────────────────────────
// Said next to the button each time: a link that nobody else can open is never
// offered as if it worked (docs/LINKS.md, C5). Pure.

import type { LinkKind, Thing } from './link'

export type Reach =
  /** The company, now. */
  | 'company'
  /** The company, when the last work of this browser has gone up. */
  | 'soon'
  /** The project is shared, and the last work could not go up. */
  | 'stuck'
  /** Nobody else until the project is shared. */
  | 'only-you'
  /** Nobody else: it is the example, or it is of no project. */
  | 'example' | 'loose'
  /** The server has not said it. */
  | 'unknown'

export interface Sharing {
  /** There is a server to share with. */
  live: boolean
  company: string
  list: ReadonlyArray<{ id: string }> | null
  mine: Readonly<Record<string, unknown>>
  how: Readonly<Record<string, { now: string } | undefined>>
}
/** What is not in what a project shares (projects/copy/things.ts). */
const STAYS: ReadonlySet<LinkKind> = new Set<LinkKind>(['scene'])
/** After a change it waits a moment before it goes up (share/live.ts). */
const QUIET_MS = 8000

export function reachOf(t: Pick<Thing, 'kind' | 'project'>, s: Sharing, o: { example?: boolean; /** When it was last changed. */ changed?: string; now?: number } = {}): Reach {
  if (o.example) return 'example'
  if (STAYS.has(t.kind) || (!t.project && t.kind !== 'rules' && t.kind !== 'meeting')) return 'loose'
  if (!s.live) return 'only-you'
  // The meeting of everything is of each one, and the rules are of the company.
  if (!t.project) return s.company ? 'company' : 'unknown'
  if (!s.list) return 'unknown'
  const here = !!s.mine[t.project], how = s.how[t.project]?.now
  if (!here && !s.list.some((p) => p.id === t.project)) return 'only-you'
  if (how === 'working' || !how) return 'soon'
  if (how !== 'fine') return 'stuck'
  return o.changed && (o.now ?? Date.now()) - Date.parse(o.changed) < QUIET_MS ? 'soon' : 'company'
}
/** Somebody else can open it, now or in a moment. */
export const othersCan = (r: Reach): boolean => r === 'company' || r === 'soon'
