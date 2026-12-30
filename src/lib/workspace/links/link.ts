// ─── The address of one thing ────────────────────────────────────────────────
// To paste in a chat: only ids that a computer made, so that whoever sees it
// learns nothing (docs/LINKS.md, L1–L6). No `#`: signing in would lose it. Pure.

import { dayAt, dayNumber } from '../work/work-all'

export type LinkKind = 'project' | 'version' | 'review' | 'compare' | 'task' | 'question' | 'issue' | 'delivery' | 'document' | 'photo' | 'plan' | 'day' | 'rules' | 'scene' | 'meeting' | 'options'
export interface Thing {
  kind: LinkKind
  /** Of its project. '' when it has none. */
  project: string
  /** The thing itself: the guid of an issue, the key of a task, the day of a report. A project and a meeting have none. */
  id?: string
  /** The second version of a comparison. */
  to?: string
}
export interface Link extends Thing { /** Id of the company it is shared in, or ''. */ company: string }

/** One letter: the address does not say in words what it is. */
const LETTER: Record<LinkKind, string> = { project: 'p', version: 'v', review: 'r', compare: 'c', task: 't', question: 'q', issue: 'i', delivery: 'k', document: 'd', photo: 'f', plan: 's', day: 'y', rules: 'l', scene: 'e', meeting: 'm', /** By the id of any of its versions: what a discipline is called is a name. */ options: 'o' }
export const LINK_KINDS = Object.keys(LETTER) as LinkKind[]
const KIND = new Map(LINK_KINDS.map((k) => [LETTER[k], k]))
/** Its segment, after /workspace/. */
export const GO = 'go'
const NONE = '-'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, MADE = /^[a-z]{1,4}_([0-9a-z]{8})[0-9a-z]{1,16}$/
const FIRST = Date.UTC(2020, 0, 1), SKEW = 2 * 86_400_000
/** Nothing was made before there was a workspace, nor after now. A clock may be wrong by a day. */
const inTime = (ms: number): boolean => ms >= FIRST && ms < Date.now() + SKEW
/** A photo and a document are called by what is in them: its SHA-256. */
const PRINT = /^[0-9a-f]{64}$/
/** Made by a computer: a UUID, a print, or one of ours, that begins with its instant. A name never is. */
export function opaque(id: string): boolean { const m = MADE.exec(id); return UUID.test(id) || PRINT.test(id) || (!!m && inTime(parseInt(m[1], 36))) }
export const isCompany = (id: string): boolean => /^org_[0-9A-Za-z]{8,64}$/.test(id)

// A task is called by its instant (work-all.ts): `t-2026-12-27T09:30:00.123Z`, and a mark if two share it.
const TASK = /^t-(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z)(?:-([0-9a-z]{1,8}))?$/
function taskOut(key: string): string | null {
  const m = TASK.exec(key), ms = m ? Date.parse(m[1]) : NaN
  return m && inTime(ms) && new Date(ms).toISOString() === m[1] ? ms.toString(36) + (m[2] ? `-${m[2]}` : '') : null
}
function taskIn(s: string): string | null {
  const m = /^([0-9a-z]{8})(?:-([0-9a-z]{1,8}))?$/.exec(s), ms = m ? parseInt(m[1], 36) : NaN
  return m && inTime(ms) ? `t-${new Date(ms).toISOString()}${m[2] ? `-${m[2]}` : ''}` : null
}
const dayOut = (d: string): string | null => { const n = /^\d{4}-\d\d-\d\d$/.test(d) ? dayNumber(d) : NaN; return n > 0 && dayAt(n) === d ? n.toString(36) : null }
const dayIn = (s: string): string | null => { const n = /^[0-9a-z]{3,4}$/.test(s) ? parseInt(s, 36) : NaN; return n > 0 && n < 100_000 ? dayAt(n) : null }
const same = (s: string): string | null => (opaque(s) ? s : null)

/** How many ids follow the project, and how each one is written and read. */
const PARTS: Record<LinkKind, ReadonlyArray<readonly [(s: string) => string | null, (s: string) => string | null]>> = {
  project: [], meeting: [], version: [[same, same]], review: [[same, same]], compare: [[same, same], [same, same]], task: [[taskOut, taskIn]], question: [[taskOut, taskIn]],
  issue: [[same, same]], delivery: [[same, same]], document: [[same, same]], photo: [[same, same]], plan: [[same, same]], day: [[dayOut, dayIn]], rules: [[same, same]], scene: [[same, same]], options: [[same, same]],
}
/** These are of no project, or may be. */
const LOOSE: ReadonlySet<LinkKind> = new Set<LinkKind>(['task', 'question', 'issue', 'rules', 'scene', 'meeting'])

/**
 * `/workspace/go/…`, or null when it cannot be said without saying a name.
 * `switches`: what the address needs to exist in this preview (./now).
 */
export function linkTo(t: Thing, company = '', switches: Readonly<Record<string, string>> = {}): string | null {
  if (t.project ? !opaque(t.project) : !LOOSE.has(t.kind)) return null
  const given = [t.id, t.to], ids = PARTS[t.kind].map(([out], i) => (given[i] ? out(given[i]!) : null))
  if (ids.some((x) => x === null)) return null
  const q = new URLSearchParams(isCompany(company) ? { c: company, ...switches } : switches).toString()
  return `/workspace/${GO}/${[LETTER[t.kind], t.project || NONE, ...ids].join('/')}${q ? `?${q}` : ''}`
}

export const isLinkPath = (pathname: string): boolean => /\/workspace\/go(\/|$)/.test(pathname)
/** What an address asks for. Null: it is cut, changed or made up. */
export function readLink(pathname: string, search = ''): Link | null {
  const m = /\/workspace\/go\/([^?#]*?)\/?$/.exec(pathname); if (!m) return null
  const [letter, project, ...rest] = m[1].split('/'), kind = KIND.get(letter); if (!kind || !project) return null
  const none = project === NONE; if (none ? !LOOSE.has(kind) : !opaque(project)) return null
  const parts = PARTS[kind], ids = parts.map(([, into], i) => (rest[i] ? into(rest[i]) : null))
  if (rest.length !== parts.length || ids.some((x) => x === null)) return null
  // A company that is not one is not the same as none: somebody changed the link.
  const c = new URLSearchParams(search).get('c') ?? ''; if (c && !isCompany(c)) return null
  return { kind, project: none ? '' : project, ...(ids[0] ? { id: ids[0] } : {}), ...(ids[1] ? { to: ids[1] } : {}), company: c }
}
