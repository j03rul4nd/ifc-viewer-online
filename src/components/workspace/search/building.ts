// "Cuántas ventanas hay", answered with the pieces of the models that are here:
// the current version of each discipline, each on its own line. Two disciplines are
// never added up (the same wall can be in both), and a model that was not read is
// said to be unknown: nothing found is not the same as none.

import type { ModelSnapshot } from '../../../lib/compare/types'
import { isSiteOn } from '../../../lib/evidence/flag'
import { newest } from '../../../lib/workspace/projects/lines'
import type { Delivery, Project } from '../../../lib/workspace/projects/model'
import { rereadMissing } from '../../../lib/workspace/round/reread'
import { builtIn } from '../../../lib/workspace/round-built/check'
import { floorsOf } from '../../../lib/workspace/round-built/pieces'
import { DENSE } from '../../../lib/workspace/help/filler'
import { noun } from '../sections/round/review/say'
import { roundT, type Rt } from '../sections/round/strings'
import { chainText } from '../sections/round/words'
import { sitePath } from '../sections/site/path'
import { buildingT } from './building-strings'
import { floorNumber } from './floor'
import { fold } from './fuzzy'
import type { SearchItem } from './items'
import { reading } from './reading'
import { kindOf, kindsAsked, type Asked } from './kinds'

/** `n`: the ones that the list of what is built has, with the same number. `more`: the ones that go inside a piece of another kind, and that list does not name. */
interface Count { /** The identifiers of those, to know which ones are built. */ ids: string[]; n: number; more: number; /** Of the classes of this kind, the one with most: the list goes by class. */ c: string }
/** `n`: the number of the storey. `of`: a room, with the storey that it is on; what is in it is written as being in the room. */
interface Floor { name: string; n: number | null; storey: boolean; of?: string; kinds: Map<string, Count> }
export interface Tally { floors: Floor[]; /** Pieces that do not say what they are. */ unsaid: number; /** Something of the file could not be read. */ part: boolean }

export function tallyOf(s: ModelSnapshot): Tally {
  const floors = new Map<string, Map<string, Map<string, number>>>(), its = new Map<string, string[]>(), more = new Map<string, Map<string, number>>(), seen = new Set<string>(), order: string[] = []
  const add = (floor: string, c: string, n: number): void => { const k = kindOf(c), f = floors.get(floor) ?? new Map<string, Map<string, number>>(), of = f.get(k) ?? new Map<string, number>(); of.set(c, (of.get(c) ?? 0) + n); f.set(k, of); floors.set(floor, f) }
  const plus = (floor: string, k: string): void => { const f = more.get(floor) ?? new Map<string, number>(); f.set(k, (f.get(k) ?? 0) + 1); more.set(floor, f) }
  const whole = new Map<string, string>()
  for (const f of floorsOf(s)) { order.push(f.name); for (const { c, pieces } of f.kinds) {
    const k = kindOf(c), at = `${k}|${f.name}`, ids = its.get(at) ?? []; its.set(at, ids); add(f.name, c, pieces.length)
    for (const p of pieces) { ids.push(p.g); for (const g of p.ids) whole.set(g, k) }
  } }
  let unsaid = 0
  // A piece can be of a room, of the building or of the site: only what the file calls a storey is a floor.
  const storeys = new Set<string>(), rooms = new Map<string, string | null>()
  for (const e of s.elements) {
    const k = kindOf(e.ifcClass)
    if (/BUILDINGSTOREY$/i.test(e.ifcClass)) storeys.add(e.name ?? '')
    // Two rooms with one name on two floors: it is not known on which one it is.
    if (k === 'SPACE' && e.name && e.storey) rooms.set(e.name, rooms.has(e.name) && rooms.get(e.name) !== e.storey ? null : e.storey)
    if (k === 'SPACE') { add(e.storey ?? '', 'IFCSPACE', 1); continue }
    if (/PROXY$/i.test(e.ifcClass)) unsaid++
    // Its identifier twice, or a part of a piece of another kind.
    const again = !e.globalId || seen.has(e.globalId); if (e.globalId) seen.add(e.globalId)
    if (again || whole.get(e.globalId!) !== k) plus(e.storey ?? '', k)
  }
  return {
    floors: [...new Set([...order, ...floors.keys(), ...more.keys(), ...storeys])].map((name) => {
      const kinds = new Map<string, Count>()
      for (const [k, of] of floors.get(name) ?? []) { const l = [...of].sort((a, b) => b[1] - a[1]); kinds.set(k, { ids: its.get(`${k}|${name}`) ?? [], n: l.reduce((n, x) => n + x[1], 0), more: 0, c: l[0][0] }) }
      for (const [k, n] of more.get(name) ?? []) { const had = kinds.get(k); if (had) had.more = n; else kinds.set(k, { ids: [], n: 0, more: n, c: `IFC${k}` }) }
      const storey = !storeys.size || storeys.has(name), of = storey ? null : rooms.get(name)
      return { name, n: storey ? floorNumber(name) : null, storey, ...(of ? { of } : {}), kinds }
    }), unsaid, part: s.unreadable > 0,
  }
}

export interface Model { project: Project; delivery: Delivery; /** Null: it was not read here, and nothing is known of it. */ tally: Tally | null }
const kept = new Map<string, Tally>()
/** The models that count today. Counted once each; `open`: the project of the page, which goes first. */
export async function modelsOf(projects: readonly Project[], open: string | null): Promise<Model[]> {
  const live = projects.filter((p) => !p.archived), own = live.some((p) => !p.example), out: Model[] = [], without: Delivery[] = []
  // The example is only of who has nothing else, or is looking at it.
  const of = live.filter((p) => !own || !p.example || p.id === open).sort((a, b) => Number(b.id === open) - Number(a.id === open) || b.updated.localeCompare(a.updated))
  for (const project of of) for (const delivery of newest(project)) {
    let tally = kept.get(delivery.id) ?? null
    if (!tally) { const s = await reading(delivery.id); if (s) kept.set(delivery.id, tally = tallyOf(s)); else without.push(delivery) }
    out.push({ project, delivery, tally })
  }
  if (without.length) void rereadMissing(without).catch(() => undefined)
  return out
}

const big = (s: string): string => s.charAt(0).toLocaleUpperCase() + s.slice(1), words = (s: string): string => ` ${fold(s).replace(/[^\p{L}\p{N}\p{M}]+/gu, ' ').trim()} `
const cut = (q: string, name: string): string | null => { const w = words(name), t = words(q); if (w.trim().length < 3) return null; if (DENSE.test(name)) return fold(q).includes(fold(name)) ? fold(q).replace(fold(name), ' ') : null; return t.includes(w) ? t.replace(w, ' ') : null }
/** How many lines: more is a list, and that is in the project. */
const MOST = 8

export interface Question extends Asked { /** Asked by their name: the only ones that are looked in. */ of: ReadonlySet<string> | null; /** A storey by its own name, without a number: "Azotea". */ storey: string | null }
/** What of the models is asked, or null when it is a question of something else. `models`: for the names of their projects and storeys. */
export function questionOf(query: string, lang: string, models: readonly Model[]): Question | null {
  if (!kindsAsked(query, lang)) return null
  let q = query, of: Set<string> | null = null, storey: string | null = null
  // "Casa del muro" is a project, and not a wall. When nothing else is asked, it is the project that is looked for.
  for (const p of new Map(models.map((m) => [m.project.id, m.project])).values()) { const rest = cut(q, p.name); if (rest === null) continue; if (!kindsAsked(rest, lang)) return null; q = rest; (of ??= new Set()).add(p.id) }
  let asked = kindsAsked(q, lang)!
  if (!asked.floor) for (const name of new Set(models.flatMap((m) => m.tally?.floors.filter((f) => f.storey).map((f) => f.name) ?? []))) { const rest = cut(q, name), a = rest === null ? null : kindsAsked(rest, lang); if (a && !a.left) { storey = name; asked = a; break } }
  return asked.left ? null : { ...asked, of, storey }
}

/** By version: what was said to be built. Null: nobody has said anything. 'blocked': it could not be read, which is not the same. */
export type Said = ReadonlyMap<string, Awaited<ReturnType<typeof builtIn>>>
export const saidOf = async (models: readonly Model[]): Promise<Said> => new Map(await Promise.all(models.map(async (m) => [m.delivery.id, m.tally ? await builtIn(m.project, m.delivery).catch(() => 'blocked' as const) : null] as const)))

/** `busy`: the versions that are being read now. `said`: for a question of which ones are built. */
export function answerOf(a: Question, all: readonly Model[], open: string | null, lang: string, busy: ReadonlySet<string> = new Set(), said?: Said): SearchItem[] {
  // Not `t`: with that name its texts were taken for ones of the catalogue of the workspace.
  const say = (text: string, vars?: Record<string, unknown>): string => buildingT(lang, text, vars), r = ((text: string, vars?: Record<string, unknown>) => roundT(lang, text, vars)) as Rt, num = (n: number): string => n.toLocaleString(lang)
  const models = all.filter((m) => !a.of || a.of.has(m.project.id)), out: SearchItem[] = []
  const line = (key: string, label: string, hint: string[], path: string): SearchItem => ({ key: `model:${key}`, kind: 'building', label, hint: hint.filter(Boolean).join(' · '), target: { type: 'path', path } })
  if (!models.length) return [line('none', say('There is no model here to look in'), [say('Open Projects and bring one')], 'projects')]
  const named = (m: Model): string => [chainText(r, m.project, m.delivery), m.delivery.label].filter(Boolean).join(' · '), alone = (m: Model): boolean => models.filter((x) => x.project.id === m.project.id).length === 1
  const where = (m: Model): string => `${m.project.name} (${alone(m) ? m.delivery.label : named(m)})`, isFloor = (f: Floor): boolean => (a.storey !== null ? f.name === a.storey : !a.floor || f.n === a.floor.n), floored = !!a.floor || a.storey !== null
  /** Its place in the list of what is built; its project, for what that list does not have. */
  const pathOf = (m: Model, its: readonly Count[], floor: string | null): string => {
    const top = [...its].sort((x, y) => y.n - x.n)[0], p = m.project.id; if (!top?.n || /SPACE$/.test(top.c) || !isSiteOn()) return `projects/${p}`
    return `${sitePath(p)}?view=built&d=${encodeURIComponent(m.delivery.id)}&kind=${top.c.toUpperCase()}${floor ? `&floor=${encodeURIComponent(floor)}` : ''}`
  }
  for (const k of a.kinds) {
    const some: SearchItem[] = [], none: Array<{ m: Model; item: SearchItem }> = [], what = (n: number): string => noun(lang, [`IFC${k}`], n)
    for (const m of models) {
      const p = m.project; if (!m.tally) continue
      const floors = m.tally.floors.filter(isFloor)
      if (!floors.length && floored) {
        const names = m.tally.floors.filter((f) => f.storey && f.name).map((f) => f.name)
        none.push({ m, item: line(`${m.delivery.id}|${k}`, say('{{where}} has no floor with that name', { where: where(m) }), names.length ? [say('Its floors: {{list}}', { list: names.slice(0, 6).join(', ') + (names.length > 6 ? '…' : '') })] : [], pathOf(m, m.tally.floors.flatMap((f) => f.kinds.get(k) ?? []), null)) }); continue
      }
      // Each storey that is called that is a line of its own; without one, all of them together.
      const groups = floored ? floors.map((f) => [f]) : [floors]
      for (const g of groups) {
        const inRooms = floored ? m.tally.floors.filter((f) => f.of === g[0].name).reduce((x, f) => { const c = f.kinds.get(k); return x + (c ? c.n + c.more : 0) }, 0) : 0
        const its = g.flatMap((f) => f.kinds.get(k) ?? []), n = its.reduce((x, c) => x + c.n, 0), more = its.reduce((x, c) => x + c.more, 0), floor = floored ? g[0].name : null
        const partly = m.tally.part ? say('Part of the model could not be read: there can be more') : ''
        if (!n && !more && !inRooms) { none.push({ m, item: line(`${m.delivery.id}|${k}|${floor ?? ''}`, floor === null ? say('There are no {{what}} in {{where}}', { what: what(2), where: where(m) }) : say('There are no {{what}} on “{{floor}}” in {{where}}', { what: what(2), floor, where: where(m) }), [partly || (m.tally.unsaid ? say('{{n}} pieces do not say what they are: some could be these', { n: num(m.tally.unsaid) }) : '')], `projects/${p.id}`) }); continue }
        const spoken = a.done && n ? said?.get(m.delivery.id) : undefined, ids = its.flatMap((c) => c.ids), stateOf = (s: 'done' | 'part'): number => (spoken && spoken !== 'blocked' ? ids.filter((g) => spoken.of.get(g)?.state === s).length : 0), half = stateOf('part')
        const count = spoken && spoken !== 'blocked' ? say('{{n}} of {{of}} pieces built', { n: num(stateOf('done')), of: num(n) }) : num(n || more || inRooms)
        const told = spoken === null ? say('Nobody has said which ones are built') : spoken === 'blocked' ? say('What was said to be built could not be read') : half ? say('{{n}} half built', { n: num(half) }) : ''
        some.push(line(`${m.delivery.id}|${k}|${floor ?? ''}`, `${big(what(2))}${floor === null ? '' : ` · ${floor}`}: ${count}`, [told, named(m), p.name, n && more ? say('{{n}} more inside other pieces', { n: num(more) }) : '', n + more && inRooms ? say('{{n}} more in its rooms', { n: num(inRooms) }) : '', partly],
          pathOf(m, its, floor)))
      }
    }
    // Of the project that is open, also that it has none; of the others, only when nobody has them.
    const here = none.filter((x) => x.m.project.id === open), had = new Set(some.map((x) => x.key.split('|')[0])), mine = models.some((m) => m.project.id === open && had.has(`model:${m.delivery.id}`))
    out.push(...(mine ? [] : here.map((x) => x.item)), ...some.slice(0, MOST), ...(some.length ? [] : none.filter((x) => x.m.project.id !== open).map((x) => x.item).slice(0, MOST)))
    if (some.length > MOST) out.push(line(`rest|${k}`, say('{{n}} more models have them', { n: some.length - MOST }), [], 'projects'))
  }
  const unread = models.filter((m) => !m.tally)
  for (const m of unread.slice(0, 3)) out.push(line(`${m.delivery.id}|unknown`, say('It is not known in {{where}}', { where: where(m) }), [say(busy.has(m.delivery.id) ? 'Its model is being read. Wait a moment.' : 'Its model has not been read here. Open the project.')], `projects/${m.project.id}`))
  return out
}
