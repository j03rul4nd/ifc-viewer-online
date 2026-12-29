// What a version changed in the building, said so that nobody has to open it:
// "1 element removed (Wall 3), 1 element moved (Wall 2, 0.2 m)". What only has
// other data is not here: it is counted apart, as in the page of the version.

import type { ChangeKind } from '../../compare/revision-types'
import type { Round } from '../round/types'
import { isBuilt, partCounts } from '../round/parts'
import { KIND_WORDS } from './minutes'
import { many, type Tr } from './strings'

type Kind = Exclude<ChangeKind, 'unchanged'>
/** Up to here, each one with its name: "1 wall" sends people to ask which. */
export const NAMED = 3
export interface NewsLine { kind: Kind; n: number; /** Absent when they are many, or one of them has no name. */ names?: string[]; /** Metres, of one alone. */ far?: number }

const SITE: ReadonlySet<Kind> = new Set<Kind>(['removed', 'moved', 'reshaped', 'added'])
const nameOf = (n: string | null | undefined): string => (n ?? '').replace(/:\d{4,}$/, '').trim()
/** What is no longer there goes first: it is what nobody sees by looking. */
const ORDER: Kind[] = ['removed', 'moved', 'reshaped', 'added']
export function newsOf(r: Pick<Round, 'model'>): NewsLine[] {
  if (r.model.failure || r.model.scale || !r.model.byKind) return []
  return partCounts(r).first.filter((k) => SITE.has(k.kind)).sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind)).map(({ kind, n }) => {
    const its = n > NAMED ? [] : r.model.changes.filter((c) => c.kind === kind && isBuilt(c)), names = its.map((c) => nameOf(c.el.n)), far = kind === 'moved' && its.length === 1 ? its[0].delta?.moveDistance : undefined
    return { kind, n, ...(names.length === n && names.every(Boolean) ? { names } : {}), ...(far ? { far } : {}) }
  })
}
export const newsLine = (x: NewsLine, tr: Tr, lang: string): string => {
  const more = [...(x.names ?? []), ...(x.far ? [`${x.far.toLocaleString(lang, { maximumFractionDigits: 2 })} m`] : [])]
  return `${many(tr, ...KIND_WORDS[x.kind], x.n, lang)}${more.length ? ` (${more.join(', ')})` : ''}`
}
export const newsText = (l: readonly NewsLine[], tr: Tr, lang: string): string => l.map((x) => newsLine(x, tr, lang)).join(' · ')
