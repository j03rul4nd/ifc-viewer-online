// ─── A number is of one browser ──────────────────────────────────────────────
// Issues and tasks are counted here, one by one. Two computers without a net give
// the same number to two things, or two to one. So in a shared project no number
// is shown, and what goes in an address is the name of the thing, that is the
// same for everybody. Nothing is counted again: the number stays kept, and the
// addresses of before open the same.

/** What is remembered of the company (../live/remembered), read here by itself: this file goes everywhere. */
export const COMPANY = 'ifc:workspace-company:v1'
let read: { raw: string | null; ids: ReadonlySet<string> } = { raw: null, ids: new Set() }
function then(): ReadonlySet<string> {
  let raw: string | null = null
  try { raw = localStorage.getItem(COMPANY) } catch { /* there is none */ }
  if (raw !== read.raw) { let l: Array<{ id: string }> = []; try { l = (JSON.parse(raw ?? 'null') as { shared?: { projects?: Array<{ id: string }> } } | null)?.shared?.projects ?? [] } catch { /* unreadable: nothing */ } read = { raw, ids: new Set(l.map((p) => p.id)) } }
  return read.ids
}

let mine: ReadonlySet<string> = new Set()
/** Said by ./live each time that it changes. */
export function sharedNow(ids: readonly string[]): void { mine = new Set(ids) }
export const inCompany = (project: string | undefined): boolean => !!project && (mine.has(project) || then().has(project))

export const anyShared = (): boolean => mine.size + then().size > 0

interface Counted { n?: number | null; projectId?: string }
/** "#12 " before its title, or nothing. */
export const tagOf = (x: Counted, after = ' '): string => (x.n && !inCompany(x.projectId) ? `#${x.n}${after}` : '')
const NONE = '\u2063'
/** For a sentence with its number in it: `bare(t('Issue #{{n}} created.', { n: numOf(i) }))`. */
export const numOf = (x: Counted): number | string => (inCompany(x.projectId) ? NONE : x.n ?? '')
const HOLE = new RegExp(`\\s*(?:#|n[°º.]\\s*)?${NONE}`, 'g')
export const bare = (said: string): string => said.replace(HOLE, '').trimStart()
/** What nobody else has: of a shared project there is always another copy. */
export const ownOnly = <T extends { id?: string; projectId?: string }>(l: readonly T[]): T[] => l.filter((x) => !inCompany(x.projectId ?? x.id))
/** What goes in the address of an issue: a number of before still opens it. */
export const isIt = (i: { n: number; guid: string }, at: string | null): boolean => !!at && (i.guid === at || String(i.n) === at)
