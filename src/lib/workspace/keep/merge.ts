// ─── Two changes that started from the same text ─────────────────────────────
// Two tabs save at once and the last one wins: what the other had just added is
// gone without a word. Told apart from the text both started from, nothing has
// to be: what one added stays, what one deleted goes, and where both changed the
// same field the last one holds. Pure, and of plain JSON only.

type Json = unknown
const isObject = (v: Json): v is Record<string, Json> => !!v && typeof v === 'object' && !Array.isArray(v)

export function same(a: Json, b: Json): boolean {
  if (a === b) return true
  if (Array.isArray(a)) return Array.isArray(b) && a.length === b.length && a.every((x, i) => same(x, b[i]))
  if (!isObject(a) || !isObject(b)) return false
  const k = Object.keys(a).filter((x) => a[x] !== undefined), l = Object.keys(b).filter((x) => b[x] !== undefined)
  return k.length === l.length && k.every((x) => Object.prototype.hasOwnProperty.call(b, x) && same(a[x], b[x]))
}

/** What makes a row of a list that one and no other. A task has a number two tabs can give at once. */
function keyOf(x: Json): string {
  if (!isObject(x)) return `v:${JSON.stringify(x)}`
  return typeof x.id === 'string' ? `i:${x.id}` : typeof x.n === 'number' && typeof x.created === 'string' ? `n:${x.n}|${x.created}|${String(x.title)}` : `v:${JSON.stringify(x)}`
}
const byKey = (l: readonly Json[]): Map<string, Json> => new Map(l.map((x) => [keyOf(x), x]))

function joinLists(base: readonly Json[], mine: readonly Json[], theirs: readonly Json[]): Json[] {
  const was = byKey(base), own = byKey(mine), other = byKey(theirs), out: Array<[string, Json]> = []
  for (const [k, x] of own) {
    if (other.has(k)) out.push([k, join3(was.get(k), x, other.get(k))])
    else if (!was.has(k)) out.push([k, x])
  }
  // What only the other one added, behind the row it was behind there.
  let before = ''
  for (const [k, x] of other) {
    if (!own.has(k) && !was.has(k)) out.splice(before ? out.findIndex(([y]) => y === before) + 1 : 0, 0, [k, x])
    if (out.some(([y]) => y === k)) before = k
  }
  return out.map(([, x]) => x)
}

/** `mine` is the later of the two. `base` undefined: there was nothing. */
export function join3(base: Json, mine: Json, theirs: Json): Json {
  if (same(mine, base) || same(mine, theirs)) return theirs
  if (same(theirs, base)) return mine
  if (Array.isArray(mine) && Array.isArray(theirs)) return joinLists(Array.isArray(base) ? base : [], mine, theirs)
  if (!isObject(mine) || !isObject(theirs)) return mine
  const was = isObject(base) ? base : {}, out: Record<string, Json> = {}
  for (const k of new Set([...Object.keys(theirs), ...Object.keys(mine)])) {
    // Taken away by one of the two, it goes, whatever the other did inside it.
    const gone = was[k] !== undefined && (mine[k] === undefined || theirs[k] === undefined)
    const v = gone ? undefined : join3(was[k], mine[k], theirs[k])
    if (v !== undefined) out[k] = v
  }
  return out
}
