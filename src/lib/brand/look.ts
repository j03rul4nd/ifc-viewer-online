// ─── How a company looks ─────────────────────────────────────────────────────
// What a yes to a proposal keeps, beside the name, the logo and the accent that
// were there before (company-brand.ts). Without it everything is as it was: a
// brand saved before this prints and shows exactly the same.

export const WORKS = ['architect', 'engineering', 'builder', 'site', 'developer', 'facilities'] as const
export type Work = (typeof WORKS)[number]
/** The papers that leave. `client`: the report for the client and the one of the week. */
export const DOCS = ['client', 'minutes', 'visit', 'issues', 'check'] as const
export type Doc = (typeof DOCS)[number]
/** A list for a meeting and a check of a file are working papers: a cover would be one sheet more to throw away. */
export const COVERED: readonly Doc[] = ['client', 'minutes', 'visit']
export interface Look {
  /** What the logo is painted with, the most first. */
  inks: string[]
  /** The logo has nothing behind it. */
  clear: boolean
  /** The colour and the logo are also of the workspace, and not only of the papers. */
  workspace: boolean
  work: Work
  /** The composition of its covers (covers/), and the papers that carry one. */
  cover: string
  on: Doc[]
}

const HEX = /^#[0-9a-f]{6}$/
export function readLook(v: unknown): Look | undefined {
  if (!v || typeof v !== 'object') return undefined
  const o = v as Record<string, unknown>, work = WORKS.find((w) => w === o.work)
  if (!work) return undefined
  const on = o.on
  return { inks: Array.isArray(o.inks) ? o.inks.filter((x): x is string => typeof x === 'string' && HEX.test(x)).slice(0, 6) : [], clear: o.clear === true, workspace: o.workspace !== false, work, cover: typeof o.cover === 'string' && /^[a-z]{1,16}$/.test(o.cover) ? o.cover : '', on: Array.isArray(on) ? DOCS.filter((d) => on.includes(d)) : [...COVERED] }
}
