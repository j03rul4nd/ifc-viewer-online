// ─── The options of two copies of a project ──────────────────────────────────
// Pure. Each copy may have done something else with them: named one, put it away,
// chosen it, started another. Both may have called theirs B: they are two, and
// the one that comes takes the next letter here.

import { isOption, lineOf, lineParts, newOption, officialOf, relabel, type End, type Line, type Moment, type Undone } from './lines'
import { streamOf, type Delivery, type Project } from './model'

// ── Two copies, and what each decided about one discipline ───────────────────
// What was decided LAST stands, and it stands whole: the version that counts,
// how each option ended, and the chain. The other decision is not lost: it stays
// in each option as taken back, with who, when, why and its figures (`over`).
// Which copy goes first changes nothing, and joining again changes nothing.

type Over = NonNullable<Undone['over']>
const same = (a: End | undefined, b: End | undefined): boolean => !!a && !!b && a.at === b.at && a.what === b.what && a.as === b.as && a.by === b.by
const text = (x: unknown): string => JSON.stringify(x) ?? ''
const last = <T>(l: readonly T[], key: (x: T) => string): T | undefined => l.reduce<T | undefined>((m, x) => (m === undefined || key(x) > key(m) ? x : m), undefined)
const moments = (...l: Array<readonly Moment[] | undefined>): Moment[] => [...new Map(l.flatMap((x) => x ?? []).map((m) => [text(m), m])).values()].sort((a, b) => (text(a) < text(b) ? -1 : 1))

/** What this copy knows of a decision that stands in the other: that it was taken back. Null: it does not know it, or the other knew that already. */
function backIn(l: Line | undefined, end: End): Over | null {
  const w = l?.was?.find((x) => same(x, end))
  if (w) return end.stood?.some((m) => m.at === w.undone) ? null : w.over ?? { at: w.undone, by: w.undoneBy ?? '', undo: true }
  // Before what was decided and taken back was written down, only the day it was opened again was.
  return !l?.end && l?.again && l.again > end.at ? { at: l.again, by: '', undo: true } : null
}
/** What one copy did about a discipline that the other does not know: what it decided, and what it took back of what still stands there. */
const newsOf = (mine: readonly Line[], theirs: readonly Line[]): Over[] => {
  const by = (l: readonly Line[], id: string): Line | undefined => l.find((x) => x.id === id)
  return [
    ...mine.flatMap((l): Over[] => {
      const other = by(theirs, l.id); if (!l.end || same(l.end, other?.end)) return []
      const w = other?.was?.find((x) => same(x, l.end)), stood = w && l.end.stood?.find((m) => m.at === w.undone)
      // It knows that it was taken back there, and it stood: it is the one that comes after.
      return w ? (stood ? [{ at: `${stood.at}~`, by: stood.by, undo: true }] : []) : backIn(other, l.end) ? [] : [{ at: l.end.at, by: l.end.by }]
    }),
    ...theirs.flatMap((l) => (l.end && !same(l.end, by(mine, l.id)?.end) ? backIn(by(mine, l.id), l.end) ?? [] : [])),
  ]
}
/** All that was taken back in one or in the other, each once. What a person took back says more than what was only replaced. */
function wasOf(a: Line | undefined, b: Line | undefined, end: End | undefined, put: Undone | null): Undone[] {
  const all = new Map<string, Undone>()
  for (const w of [...(a?.was ?? []), ...(b?.was ?? []), ...(put ? [put] : [])]) {
    if (same(w, end)) continue
    const k = `${w.at}|${w.what}|${w.as ?? ''}|${w.by}`, had = all.get(k), rank = (x: Undone): string => (x.over ? `0${x.undone}` : '1') + text(x)
    if (!had || rank(w) > rank(had)) all.set(k, w)
  }
  return [...all.values()].sort((x, y) => (x.at < y.at ? -1 : x.at > y.at ? 1 : text(x) < text(y) ? -1 : 1))
}
/** What it is called, who draws it and where it comes from: what each copy knows, and where both say something else, the copy that was changed last. */
function aboutOf(a: Line, b: Line, bLast: boolean): Omit<Line, 'end' | 'again' | 'was'> {
  const only = ({ end: _, again: __, was: ___, named: ____, ...l }: Line): Omit<Line, 'end' | 'again' | 'was' | 'named'> => l, [first, then] = bLast ? [a, b] : [b, a]
  const named = [...new Map([...(a.named ?? []), ...(b.named ?? [])].map((n) => [text(n), n])).values()].sort((x, y) => (x.at < y.at ? -1 : x.at > y.at ? 1 : text(x) < text(y) ? -1 : 1)), name = named[named.length - 1]?.name
  const out = { ...only(first), ...only(then), ...(named.length ? { named } : {}) }
  if (name) out.name = name; else if (name === '') delete out.name
  return out
}

/** Every line of both. `labels`: what each version is called, for the ones that stop being there. */
export function mergeLines(mine: readonly Line[] | undefined, theirs: readonly Line[] | undefined, theirsLast?: boolean, labels: ReadonlyMap<string, string> = new Map()): Line[] | undefined {
  if (!theirs?.length || text(mine) === text(theirs)) return mine?.length ? [...mine] : undefined
  if (!mine?.length) return [...theirs]
  const ids = [...new Set([...mine, ...theirs].map((l) => l.id))].sort(), out: Line[] = [], of = (l: readonly Line[], id: string): Line | undefined => l.find((x) => x.id === id)
  // Changed at the same time, or nobody knows: the same one from both sides.
  const late = theirsLast ?? text([...theirs].sort((a, b) => (a.id < b.id ? -1 : 1))) > text([...mine].sort((a, b) => (a.id < b.id ? -1 : 1)))
  for (const base of new Set(ids.map(officialOf))) {
    const here = mine.filter((l) => officialOf(l.id) === base), there = theirs.filter((l) => officialOf(l.id) === base), a = newsOf(here, there), b = newsOf(there, here)
    const top = (l: readonly Over[]): string => { const x = last(l, (e) => e.at + text(e)); return x ? x.at + text(x) : '' }, won = top(b) > top(a) ? { l: there, o: here, by: b } : { l: here, o: there, by: a }, over = last(won.by, (e) => e.at + text(e))
    for (const id of ids.filter((x) => officialOf(x) === base)) {
      const w = of(won.l, id), o = of(won.o, id), about = w && o ? aboutOf(here.includes(w) ? w : o, here.includes(w) ? o : w, late) : (({ end: _, again: __, was: ___, ...l }) => l)((w ?? o)!)
      let end = w?.end
      const lost = o?.end && !same(o.end, end) && !w?.was?.some((x) => same(x, o.end)) ? o.end : null, back = lost && backIn(w, lost), label = lost?.as ? lost.there?.as ?? labels.get(lost.as) : undefined
      // Taken back in the copy that stands, before that was written down; or decided in this one alone, and replaced.
      const put: Undone | null = lost && (back || over) ? { ...lost, undone: (back ?? over)!.at, ...(label ? { label } : {}), ...(back ? {} : { over: over! }) } : null
      if (end) {
        // Somebody had taken it back in the other copy, and what stands was decided after it.
        const undone = o?.was?.find((x) => same(x, end)), stood = moments(end.stood, same(o?.end, end) ? o!.end!.stood : undefined, undone ? [{ at: undone.undone, by: undone.over?.by ?? undone.undoneBy ?? '' }] : undefined)
        end = stood.length ? { ...end, stood } : end
      }
      const was = wasOf(w, o, end, put), again = [w?.again, o?.again, put?.undone].reduce<string>((m, x) => (x && x > m ? x : m), '')
      out.push({ ...about, ...(end ? { end } : again ? { again } : {}), ...(was.length ? { was } : {}) })
    }
  }
  // What had taken the place of another may have lost its own since: it says the one that stands.
  return out.sort((x, y) => (x.id < y.id ? -1 : 1)).map((l) => (l.was?.some((w) => w.over) ? { ...l, was: l.was.map((w) => settled(w, out.filter((x) => officialOf(x.id) === officialOf(l.id)))) } : l))
}
function settled(w: Undone, chain: readonly Line[]): Undone {
  let x = w
  for (let n = 0; n < 50 && x.over && !x.over.undo; n++) { const next = chain.flatMap((l) => l.was ?? []).find((y) => y.at === x.over!.at && y.by === x.over!.by && y.over && y.over.at !== x.over!.at); if (!next) break; x = { ...x, undone: next.over!.at, over: next.over! } }
  return x
}
/** Versions that a decision made and that went with it: a copy that did not know it does not bring them again. */
export function goneWith(lines: readonly Line[] | undefined): ReadonlySet<string> {
  const stand = new Set((lines ?? []).flatMap((l) => l.end?.as ?? []))
  return new Set((lines ?? []).flatMap((l) => (l.was ?? []).flatMap((w) => (w.as && !stand.has(w.as) ? [w.as] : []))))
}
export const withoutGone = (deliveries: readonly Delivery[], lines: readonly Line[] | undefined): Delivery[] => { const gone = goneWith(lines); return gone.size ? deliveries.filter((d) => !gone.has(d.id) || isOption(streamOf(d))) : [...deliveries] }

/** Of each version that went with its choice, the option it was: what was opened on it goes on there. */
export function backToOption(after: readonly Project[], versions: ReadonlyMap<string, Pick<Delivery, 'from'>>): Map<string, { deliveryId: string; label: string; stream: string }> {
  const out = new Map<string, { deliveryId: string; label: string; stream: string }>()
  for (const p of after) for (const id of goneWith(p.lines)) {
    const line = p.lines!.find((l) => l.was?.some((w) => w.as === id))!, mine = p.deliveries.filter((d) => streamOf(d) === line.id), d = mine.find((x) => x.id === versions.get(id)?.from) ?? mine[mine.length - 1]
    if (d) out.set(id, { deliveryId: d.id, label: d.label, stream: line.id })
  }
  return out
}

/** The copy that comes, with each of its options called as here. The very same one when there is nothing to change. */
export function asCalledHere(mine: Project, theirs: Project): Project {
  const options = [...new Set([...theirs.deliveries.map(streamOf), ...(theirs.lines ?? []).map((l) => l.id)])].filter(isOption)
  if (!options.length) return theirs
  const at = new Map(mine.deliveries.map((d) => [d.id, streamOf(d)])), called = new Map<string, string>(), uses = (s: string): boolean => !!lineOf(mine, s) || mine.deliveries.some((d) => streamOf(d) === s)
  for (const s of options) {
    const known = theirs.deliveries.find((d) => streamOf(d) === s && isOption(at.get(d.id) ?? ''))
    if (known) called.set(s, at.get(known.id)!)
  }
  for (const s of options) if (!called.has(s)) {
    const l = lineOf(theirs, s), here = lineOf(mine, s), taken = new Set(called.values())
    // The same letter is the same option when it was started at the same moment; and one that lost its details, whatever is there.
    if (!taken.has(s) && (!uses(s) || !l || !here || l.at === here.at)) { called.set(s, s); continue }
    const moved = l && mine.lines?.find((x) => x.at === l.at && isOption(x.id) && officialOf(x.id) === officialOf(s) && !taken.has(x.id) && !options.includes(x.id))
    called.set(s, moved ? moved.id : newOption({ ...mine, lines: [...(mine.lines ?? []), ...[...options, ...taken].map((id) => ({ id, at: '' }))] }, s))
  }
  if ([...called].every(([a, b]) => a === b)) return theirs
  const now = (s: string): string => called.get(s) ?? s
  return {
    ...theirs, ...(theirs.lines ? { lines: theirs.lines.map((l) => ({ ...l, id: now(l.id), ...(l.end ? { end: calledHere(l.end, l.id, now) } : {}), ...(l.was ? { was: l.was.map((w) => calledHere(w, l.id, now)) } : {}) })) } : {}),
    deliveries: theirs.deliveries.map((d) => { const s = streamOf(d), to = now(s); return to === s ? d : { ...d, stream: to, label: relabel(d.label, s, to) } }),
  }
}

/** What a decision says of the options, by the letters of here: the name of each one stays the one of that day. */
function calledHere<T extends End>(e: T, own: string, now: (s: string) => string): T {
  const t = e.there, to = (label: string, id: string | undefined): string => (id ? relabel(label, id, now(id)) : label)
  // Written before each one said its option: by the letter, that is the one of the copy.
  const of = (label: string, id?: string): string | undefined => id ?? (() => { const m = /^([A-Z]{1,2})\d+$/.exec(label); return m ? `${officialOf(own)}~o${m[1]}` : undefined })()
  return {
    ...e, ...(t ? { there: { ...t, ...(t.options ? { options: t.options.map(now) } : {}), ...(t.names ? { names: t.names.map((n) => ({ ...n, id: now(n.id), ...(n.label ? { label: to(n.label, n.id) } : {}) })) } : {}) } } : {}),
    ...(e.figures ? { figures: e.figures.map((f) => ({ ...f, label: to(f.label, of(f.label, f.option)), ...(f.option ? { option: now(f.option) } : {}) })) } : {}),
    ...(e.opinions ? { opinions: e.opinions.map((x) => ({ ...x, label: to(x.label, of(x.label, x.pick)), ...(x.pick ? { pick: now(x.pick) } : {}) })) } : {}),
  }
}

/** Where a version of an option is here, when a copy called it by another letter. */
export type Moved = ReadonlyMap<string, { stream: string; label: string }>
export function movedOptions(here: readonly Project[]): Moved {
  return new Map(here.flatMap((p) => p.deliveries.flatMap((d) => (isOption(streamOf(d)) ? [[d.id, { stream: streamOf(d), label: d.label }] as const] : []))))
}
/** What a copy says of a version of an option (a decision, where an issue was born, the side of a search), with the letter it has here. */
export function inItsPlace<T extends { deliveryId: string; stream?: string; label?: string }>(x: T, moved: Moved): T {
  const to = moved.get(x.deliveryId)
  return !to || !x.stream || !isOption(x.stream) || x.stream === to.stream ? x : { ...x, stream: to.stream, ...(x.label !== undefined ? { label: relabel(x.label, x.stream, to.stream) } : {}) }
}
/** The place somebody gave to an option, which is kept by its name. */
export function rowsInPlace(rows: readonly unknown[], moved: Moved): readonly unknown[] {
  return rows.map((x) => {
    const r = x as { id?: unknown; kind?: unknown; said?: Array<{ set?: { stream?: string; from?: string } }> } | null
    if (r?.kind !== 'position' || typeof r.id !== 'string' || !Array.isArray(r.said)) return x
    const s = r.said.find((y) => y?.set?.from && y.set.stream && moved.has(y.set.from))?.set, to = s && moved.get(s.from!)!.stream
    if (!s || !to || !isOption(s.stream!) || !lineParts(to) || to === s.stream || r.id !== `po:${s.stream}`) return x
    return { ...r, id: `po:${to}`, said: r.said.map((y) => (y?.set?.stream === s.stream ? { ...y, set: { ...y.set, stream: to } } : y)) }
  })
}
