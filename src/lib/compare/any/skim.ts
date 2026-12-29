// ─── The first answer: which elements are new and which are gone ─────────────
// Read from the bytes, without opening the model: a file of 80 MB takes a
// fraction of a second, and the person sees something while the rest is read.
// It only speaks of identifiers. When they do not last from one file to the
// other it says nothing, and the real comparison answers later.

import { NOT_ELEMENT } from '../../workspace/round/facts'

export interface Skim { /** GlobalId → class, of what is an element. */ ids: Map<string, string>; /** The same GlobalId in more than one element. */ repeated: number }

const isGuid = (c: number): boolean => (c >= 48 && c <= 57) || (c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c === 95 || c === 36

/** `=IFCWALL('` + 22 characters + `'`, wherever it is written. */
export function skim(b: Uint8Array): Skim {
  const ids = new Map<string, string>(), known = new Map<string, boolean>()
  let repeated = 0
  for (let i = b.indexOf(39); i >= 0 && i + 23 < b.length; i = b.indexOf(39, i + 1)) {
    if (b[i + 23] !== 39) continue
    let p = i - 1
    while (p > 0 && b[p] <= 32) p--
    if (b[p] !== 40) continue
    let k = i + 1
    while (k < i + 23 && isGuid(b[k])) k++
    if (k !== i + 23) continue
    let end = p
    while (end > 0 && b[end - 1] <= 32) end--
    let from = end
    while (from > 0 && ((b[from - 1] >= 65 && b[from - 1] <= 90) || (b[from - 1] >= 97 && b[from - 1] <= 122) || (b[from - 1] >= 48 && b[from - 1] <= 57)) && end - from < 60) from--
    const cls = String.fromCharCode(...b.subarray(from, end)).toUpperCase()
    let is = known.get(cls)
    if (is === undefined) { is = cls.startsWith('IFC') && !NOT_ELEMENT.test(cls); known.set(cls, is) }
    if (!is) continue
    const g = String.fromCharCode(...b.subarray(i + 1, i + 23))
    if (ids.has(g)) repeated++
    ids.set(g, cls)
  }
  return { ids, repeated }
}

export interface FirstLook { added: number; removed: number; both: number; before: number; after: number }
/** Under this share of the identifiers kept, "not there" is not "deleted" (the same line as round/elements). */
const FEW = 0.5

/** Null: the identifiers alone do not say it. */
export function firstLook(before: Skim, after: Skim): FirstLook | null {
  let both = 0
  for (const g of before.ids.keys()) if (after.ids.has(g)) both++
  const n = before.ids.size, m = after.ids.size
  if (!n || !m || both / n < FEW) return null
  return { added: m - both, removed: n - both, both, before: n, after: m }
}
export const shareOf = (a: ReadonlySet<string> | ReadonlyMap<string, unknown>, b: ReadonlySet<string> | ReadonlyMap<string, unknown>): number => {
  const [s, l] = a.size < b.size ? [a, b] : [b, a]
  if (!s.size) return 0
  let hit = 0
  for (const g of s.keys()) if (l.has(g)) hit++
  return hit / s.size
}
