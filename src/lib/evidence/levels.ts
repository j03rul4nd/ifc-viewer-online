// ─── The levels of a project ─────────────────────────────────────────────────
// Pure. A level is of the project and not of a file: it has its own id, and the
// names that each file, and each old record, call it by. What was saved with a
// name finds its level here, and is never written again.
//   - Between files, name and height only propose: one is the other when somebody
//     says so. What was joined before there were levels stays joined.
//   - A level that no file has any more is still there, with its photos.

import { floorsOf, type CountedStorey, type Floor } from './plan'
import type { Row, Telling } from './rows'
import { valueOf } from './rows'

export interface LevelKey { /** Discipline of the file; '' is the project's own chain. Null: written in a record before there were levels. */ stream: string | null; key: string; z: number | null }
export interface Level {
  use: 'level' | 'piece'
  name: string
  /** For the ones with no height. */
  order: number | null
  /** Null: nobody knows it. */
  z: number | null
  /** Building or piece that has it. */
  in: string | null
  /** Joined to another: followed when it is read. */
  into: string | null
  /** Levels that somebody said are not this one. */
  not?: string[]
  /** For one with no height: beside which one it goes. */
  next?: { to: string; side: 'over' | 'under' }
  /** Below ground, where the place of a phone is the last one of the street. Not said: by its height. */
  under?: boolean
  /** Taken off the list. While something is on it, it is still there. */
  off?: true
  keys: LevelKey[]
}

/** Two disciplines write the height of one floor with some difference: the bare slab, or the finished one. */
export const NEAR_FLOOR_M = 0.4
/** A floor lower than this is taken as below ground, while nobody says another thing. */
export const UNDER_M = -1
/** The same floor of the same file, exported again. */
const SAME_M = 0.05

function hash(s: string): string {
  let a = 0xdeadbeef, b = 0x41c6ce57
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677) }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909)
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36)
}
/** The same in two tabs and in two computers. */
export const levelId = (projectId: string, text: string, stream = ''): string => `lv${hash(`${projectId}\n${text}\n${stream}`)}`

const plain = (s: string): string => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\p{L}\p{N}.+-]+/gu, '')
const words = (s: string): string[] => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').match(/\p{L}+|\p{N}+/gu) ?? []
/** The floor whose name is in the name of a file. Two that fit as well as each other: none. */
export function namedIn<F extends { key: string; name: string }>(file: string, floors: readonly F[]): F | null {
  const f = words(file.replace(/\.[a-z0-9]{2,5}$/i, '')), fits = floors.flatMap((x) => { const w = words(x.name); return w.join('').length > 1 && /\p{L}/u.test(w.join('')) && f.some((_, i) => w.every((y, k) => f[i + k] === y)) ? [{ x, n: w.join('').length }] : [] }).sort((a, b) => b.n - a.n)
  return fits.length && fits[0].n !== fits[1]?.n ? fits[0].x : null
}
/** An old text is a name, or a name and its height when two had the same. */
const nameIn = (key: string): string => key.replace(/\|-?\d+(\.\d+)?$/, '')

export interface LevelFile { stream: string; storeys: readonly CountedStorey[] }
/** A floor to be drawn. `key` is the id of its level. */
export interface LevelFloor extends Floor {
  /** Every level that is this one. */
  ids: string[]
  /** What it is called in a record, for the code of before levels. */
  text: string
  /** A file had it, or a record says it, and no file has it now. */
  gone?: true
  /** Nobody knows its height. `z` is only for the order: nothing is cut, measured nor looked at with it. */
  unknown?: true
  /** Made by a person. */
  made?: true
  /** Below ground: the place that a phone says is not used. */
  under?: true
  /** A photo, a plan or a zone is on it: it cannot be off the list. */
  held?: true
}
export type Asked =
  /** Same name and nearly the same height, in two files: drawn together while nobody says no. */
  | { ask: 'same'; a: string; b: string; streams: [string, string]; names: [string, string]; dz: number }
  /** Other name or farther: apart until somebody says yes. */
  | { ask: 'near'; a: string; b: string; streams: [string, string]; names: [string, string]; dz: number }
  /** A name is gone from a file and there is a new one at its height. */
  | { ask: 'renamed'; a: string; b: string; streams: [string, string]; names: [string, string]; dz: number }

/** A person made it, and did not take it off again. The ones that a file has are not of anybody. */
export const hasMade = (rows: readonly Row[]): boolean => rows.some((r) => r.kind === 'level' && (r as Row<'level'>).said.some((x) => x.from === 'person' && !x.undone && 'use' in x.set) && !valueOf(r as Row<'level'>)?.off)

export interface Levels {
  floors: LevelFloor[]
  asked: Asked[]
  /** To be kept, so that a height is known when its file is not here any more. */
  tell: Telling<'level'>[]
  /** The floor of a record. 'two': it may be on two, and it is not chosen. */
  resolve(ref: { text: string; level?: string }): string | 'two'
}

/** A level that a person makes. Its name is its key too, so the code of before reads it in the photos. */
export const newLevel = (id: string, name: string, z: number | null, next?: Level['next']): Telling<'level'> => ({ id, kind: 'level', set: { use: 'level', name, z, in: null, keys: [{ stream: null, key: name, z }], ...(next ? { next } : {}) } })

const blank = (name: string, z: number | null): Level => ({ use: 'level', name, order: null, z, in: null, into: null, keys: [] })

/** `used`: the old texts that some record has, also the ones that were undone. */
export function levelsOf(projectId: string, rows: readonly Row[], files: readonly LevelFile[], used: ReadonlySet<string>, /** Of them, the names and levels that count now: one that no file has is only shown for these. */ live: ReadonlySet<string> = used): Levels {
  const all = new Map<string, Level>(), saved = new Map<string, Level>()
  for (const r of rows) if (r.kind === 'level') { const v = valueOf(r as Row<'level'>); if (v) { const l = { ...blank('', null), ...v, keys: (v.keys ?? []).map((k) => ({ ...k })) }; all.set(r.id, l); saved.set(r.id, { ...l, keys: l.keys.map((k) => ({ ...k })) }) } }
  const made = new Set(rows.flatMap((r) => (r.kind === 'level' && (r as Row<'level'>).said.some((x) => x.from === 'person' && !x.undone && 'use' in x.set) ? [r.id] : [])))
  const first = !all.size, old = floorsOf(files.map((f) => f.storeys)), mine: Array<Map<CountedStorey, string>> = files.map(() => new Map())
  const add = (id: string, k: LevelKey): void => { const l = all.get(id)!, at = l.keys.find((x) => x.stream === k.stream && x.key === k.key); if (!at) l.keys.push(k); else if (at.z === null && k.z !== null) at.z = k.z; if (l.z === null && k.z !== null) l.z = k.z }
  const holds = (l: Level, stream: string | null, key: string): boolean => l.keys.some((k) => k.stream === stream && k.key === key)

  // The first time, and with something said already: what is joined today is one level.
  if (first && used.size) for (const f of old) {
    const id = levelId(projectId, f.key)
    all.set(id, blank(f.name, f.z)); add(id, { stream: null, key: f.key, z: f.z })
    f.of.forEach((s, k) => { if (s) { add(id, { stream: files[k].stream, key: s.key, z: s.z }); mine[k].set(s as CountedStorey, id) } })
  }
  // The names that records have and nobody knows yet.
  for (const text of used) if (![...all.values()].some((l) => holds(l, null, text))) {
    const known = [...all].filter(([, l]) => l.keys.some((k) => k.key === text))
    if (known.length || files.some((f) => f.storeys.some((s) => s.key === text))) continue
    const id = levelId(projectId, text); if (!all.has(id)) all.set(id, blank(nameIn(text), null)); add(id, { stream: null, key: text, z: null })
  }
  // Each storey of each file to its level.
  files.forEach((f, k) => {
    for (const s of f.storeys) {
      if (mine[k].has(s)) continue
      const own = [...all].find(([, l]) => holds(l, f.stream, s.key))?.[0]
        // Known only by a record, when its file could not be read.
        ?? [...all].find(([, l]) => holds(l, null, s.key) && l.keys.every((x) => x.stream === null) && (l.z === null || Math.abs(l.z - s.z) <= NEAR_FLOOR_M || l.keys.length > 1))?.[0]
      const id = own ?? (all.has(levelId(projectId, s.key)) ? levelId(projectId, s.key, f.stream) : levelId(projectId, s.key))
      if (!all.has(id)) all.set(id, blank(s.name, s.z))
      add(id, { stream: f.stream, key: s.key, z: s.z }); mine[k].set(s, id)
    }
  })

  /** Following what somebody joined. */
  const end = (id: string): string => { const seen = new Set<string>(); let at = id; while (!seen.has(at)) { seen.add(at); const to = all.get(at)?.into; if (!to || !all.has(to)) return at; at = to } return [...seen].sort()[0] }
  const groups = new Map<string, Set<string>>(); for (const id of all.keys()) { const e = end(id), g = groups.get(e); if (g) g.add(id); else groups.set(e, new Set([id])) }
  const groupOf = (id: string): string => [...groups].find(([, g]) => g.has(id))![0]
  const refused = (a: string, b: string): boolean => { const A = groups.get(a)!, B = groups.get(b)!; return [...A].some((x) => all.get(x)!.not?.some((y) => B.has(y))) || [...B].some((x) => all.get(x)!.not?.some((y) => A.has(y))) }
  /** The storeys of today in a group, by file. */
  const has = (g: string): Array<{ k: number; s: CountedStorey }> => mine.flatMap((m, k) => [...m].flatMap(([s, id]) => (groups.get(g)!.has(id) ? [{ k, s }] : [])))

  const asked: Asked[] = [], pairs: Array<{ a: string; b: string; ka: number; kb: number; sa: CountedStorey; sb: CountedStorey; dz: number; same: boolean }> = []
  for (let i = 0; i < files.length; i++) for (let j = i + 1; j < files.length; j++) for (const [sa, ia] of mine[i]) for (const [sb, ib] of mine[j]) {
    const dz = sb.z - sa.z; if (Math.abs(dz) > NEAR_FLOOR_M || groupOf(ia) === groupOf(ib)) continue
    pairs.push({ a: ia, b: ib, ka: i, kb: j, sa, sb, dz, same: !!plain(sa.name) && plain(sa.name) === plain(sb.name) })
  }
  pairs.sort((p, q) => Number(q.same) - Number(p.same) || Math.abs(p.dz) - Math.abs(q.dz))
  // Floors that are one already are one thing to ask about, not one for each file.
  const taken = new Set<string>(), put = new Set<string>()
  for (const p of pairs) {
    const a = groupOf(p.a), b = groupOf(p.b), ka = `${p.a}>${p.kb}`, kb = `${p.b}>${p.ka}`
    if (a === b || refused(a, b) || taken.has(ka) || taken.has(kb)) continue
    // Never two of one file in a floor: that file says that they are two.
    const A = has(a), B = has(b); if (A.some((x) => B.some((y) => y.k === x.k))) continue
    taken.add(ka); taken.add(kb)
    if (!p.same) { const two = [a, b].sort().join('|'); if (put.has(two)) continue; put.add(two) }
    asked.push({ ask: p.same ? 'same' : 'near', a: p.a, b: p.b, streams: [files[p.ka].stream, files[p.kb].stream], names: [p.sa.name, p.sb.name], dz: Math.round(p.dz * 1000) / 1000 })
    if (p.same) { for (const x of groups.get(b)!) groups.get(a)!.add(x); groups.delete(b) }
  }

  const floors: LevelFloor[] = []
  for (const [g, ids] of groups) {
    const now = has(g), best = [...now].sort((a, b) => b.s.n - a.s.n || a.k - b.k)[0], L = all.get(end(best ? mine[best.k].get(best.s)! : g))!, texts = [...ids].flatMap((i) => all.get(i)!.keys.filter((k) => k.stream === null).map((k) => k.key))
    const on = [...ids].some((i) => live.has(i)) || texts.some((t) => live.has(t)), mineToo = [...ids].some((i) => made.has(i))
    if (!on && (all.get(end(g))!.off || (!now.length && !mineToo))) continue
    const main = best ? mine[best.k].get(best.s)! : g, was = best && old.find((f) => f.of[best.k] === best.s)
    // A name that a person wrote is the one; if not, the one of the level that the others were joined to. It does not change when another file comes, grows or goes; only when its own file calls it another thing.
    const today = now.filter((x) => L.keys.some((k) => k.stream === files[x.k].stream))
    const wrote = [...ids].map((i) => rows.find((r) => r.id === i)).flatMap((r) => (r ? r.said.filter((s) => s.from === 'person' && !s.undone && 'name' in s.set) : [])).slice(-1)[0]
    const known = best?.s.z ?? L.z ?? [...ids].map((i) => all.get(i)!.z).find((z) => z !== null) ?? null
    floors.push({ key: main, name: (wrote?.set as Partial<Level> | undefined)?.name ?? (today.some((x) => x.s.name === L.name) ? L.name : today[0]?.s.name || L.name || best?.s.name || ''), z: known ?? 0, of: files.map((_, k) => now.find((x) => x.k === k)?.s ?? null), ids: [...ids], text: texts[0] ?? was?.key ?? best?.s.key ?? L.name, ...(now.length || mineToo ? {} : { gone: true as const }), ...(known === null ? { unknown: true as const } : {}), ...(mineToo ? { made: true as const } : {}), ...(on ? { held: true as const } : {}) })
  }
  // Without a height: beside the one that somebody said, and if nobody did, after all the others.
  const byKey = (a: LevelFloor, b: LevelFloor): number => a.z - b.z || (a.key < b.key ? -1 : 1), up = floors.filter((f) => !f.unknown).sort(byKey), left = floors.filter((f) => f.unknown).sort(byKey)
  const nextOf = (f: LevelFloor): Level['next'] => f.ids.map((i) => all.get(i)!.next).find(Boolean)
  for (let moved = true; moved;) {
    moved = false
    for (const f of [...left]) {
      const n = nextOf(f), to = n ? up.findIndex((x) => x.ids.includes(n.to)) : -1; if (to < 0) continue
      up.splice(n!.side === 'over' ? to + 1 : to, 0, f); left.splice(left.indexOf(f), 1); moved = true
    }
  }
  floors.splice(0, floors.length, ...up, ...left)
  floors.forEach((f, i) => { if (f.unknown) f.z = i ? floors[i - 1].z + 1e-6 : (floors.find((x) => !x.unknown)?.z ?? 0) - 1 })
  for (const f of floors) if (f.ids.map((i) => all.get(i)!.under).find((x) => x !== undefined) ?? f.z <= UNDER_M) f.under = true

  // A name that is gone, and a new one at its height in the same file.
  for (const f of floors) if (f.gone) for (const i of f.ids) for (const key of all.get(i)!.keys) {
    const k = files.findIndex((x) => x.stream === key.stream); if (k < 0 || key.z === null) continue
    const s = files[k].storeys.find((x) => Math.abs(x.z - key.z!) <= SAME_M), b = s && mine[k].get(s)
    if (b && groupOf(b) !== groupOf(i) && !refused(groupOf(b), groupOf(i)) && !asked.some((q) => q.ask === 'renamed' && q.a === i)) asked.push({ ask: 'renamed', a: i, b, streams: [files[k].stream, files[k].stream], names: [nameIn(key.key), s!.name], dz: Math.round((s!.z - key.z) * 1000) / 1000 })
  }

  const tell = [...all].flatMap(([id, l]): Telling<'level'>[] => {
    const was = saved.get(id)
    if (was && was.keys.length === l.keys.length && was.keys.every((k, n) => k.z === l.keys[n].z)) return []
    return [{ id, kind: 'level', set: was ? { keys: l.keys, ...(was.z === null && l.z !== null ? { z: l.z } : {}) } : { use: l.use, name: l.name, order: l.order, z: l.z, in: l.in, keys: l.keys } }]
  })
  const byId = new Map(floors.flatMap((f) => f.ids.map((i) => [i, f.key] as const)))
  return {
    floors, asked, tell,
    resolve: ({ text, level }) => {
      if (level && byId.has(level)) return byId.get(level)!
      const from = [...all].filter(([, l]) => holds(l, null, text)), l = from.length ? from : [...all].filter(([, x]) => x.keys.some((k) => k.key === text)), to = [...new Set(l.flatMap(([i]) => byId.get(i) ?? []))]
      return to.length === 1 ? to[0] : to.length ? 'two' : levelId(projectId, text)
    },
  }
}
