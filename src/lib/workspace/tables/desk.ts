// ─── Where the tables are looked at ───────────────────────────────────────────
// Everything heavy: opening the file and the copies of the model, looking for
// the column, joining. It runs in its own thread (../../../workers/tables.worker)
// and what goes back to the screen is small. It keeps the last ones it opened.

import { gunzipJson } from '../../compare/baseline-store'
import type { ModelSnapshot } from '../../compare/types'
import type { TableJoin } from '../../evidence/types'
import { bestKey, changesOf, type Changes } from './changes'
import { propose, type Fit, type Proposal } from './find'
import { headOf, namesOf } from './head'
import { joinWith, rowsFor, type Joined } from './join'
import { leafOf, type Leaf, type LeafAsk } from './leaf'
import { indexModels, type ModelIndex } from './model-index'
import { readTable } from './read'
import { NotTable } from './sheet'
import type { By, Key, Sheet, Table } from './types'

export interface FileRef { id: string; name: string }
interface Asked { comma: boolean; /** Versions whose copy is looked at. */ copies: readonly string[]; zones: ReadonlyArray<{ id: string; name: string }> }
export interface LookAsk extends Asked { file: FileRef; sheet?: number; /** Row of the headings said by a person. */ head?: number; /** The column that is joined, or the one that a person is trying. */ key?: TableJoin | { column: number; by: By } | null }
export interface RowsAsk { comma: boolean; file: FileRef; key: TableJoin; copy: string; guid: string; zones: Asked['zones'] }
export interface Version extends FileRef { key: TableJoin | null }
export interface ChangesAsk extends Asked { before: Version; after: Version; sheet?: string }

export type Why = 'gone' | 'old' | 'locked' | 'broken' | 'big' | 'other'
/** What goes to the screen of a join: only the first rows that are not found. */
export type Summary = Omit<Joined, 'rowsOf' | 'missing' | 'repeated' | 'several'> & { missing: { n: number; unsaved: number; first: Joined['missing'] }; repeated: { n: number; first: Joined['repeated'] }; several: { n: number; elements: number; first: Joined['several'] } }
export interface Look {
  sheets: Array<{ name: string; rows: number }>
  hidden: string[]; more: number; macros: boolean
  sheet: number
  head: number
  names: string[]
  /** The first rows under the headings, as they are. `none`: columns whose formula has no saved value. */
  rows: Array<{ row: number; cells: string[]; none: number[]; is: 'in' | 'out' | 'apart' | null }>
  /** Rows of the sheet, and the ones that were read; the same of its columns. */
  total: number; read: number; columns: number; wide: number
  /** Formulas with no saved value in all the sheet. */
  unsaved: number
  /** Elements of the copies that were here to look at. 0: nothing can be said. */
  elements: number
  fits: Fit[]; tie: Fit | null; little: boolean
  /** The one it is told with. */
  key: Fit | null
  joined: Summary | null
}
export interface RowsOfElement { /** Its columns with something in them, without the one that names the element. */ rows: Array<{ row: number; cells: Array<{ name: string; value: string | null }> }>; more: number; /** Of how many elements they are, when its name is not only its own. */ shared: number }
export type Difference = Changes & { sheet: string; column: string }

export const SHOWN = 60, LISTED = 200, ROWS_OF = 3
const FEW = 3

export interface Desk {
  /** The bytes of a file, or the copy of a version as it is kept. Null: it is not here. */
  give: (what: 'file' | 'copy', id: string, blob: Blob | null) => void
  look: (a: LookAsk) => Promise<Look>
  /** Every row that is not found, with all its cells, under the headings. */
  lost: (a: LookAsk) => Promise<string[][]>
  rows: (a: RowsAsk) => Promise<RowsOfElement | null>
  changes: (a: ChangesAsk) => Promise<Difference | 'no-sheet' | 'no-column'>
  /** The table as it is, a piece at a time. */
  leaf: (a: LeafAsk) => Promise<Leaf>
}

export function createDesk(): Desk {
  const files = new Map<string, Blob | null>(), copies = new Map<string, Blob | null>(), tables = new Map<string, Promise<Table>>(), models = new Map<string, Promise<ModelIndex>>(), joins = new Map<string, { sheet: Sheet; key: Key; joined: Joined; ix: ModelIndex }>()
  /** Only the last few of each: a table and a model are many megabytes. */
  const keep = <T>(m: Map<string, T>, k: string, make: () => T): T => { const had = m.get(k); if (had !== undefined) { m.delete(k); m.set(k, had); return had } const v = make(); m.set(k, v); while (m.size > FEW) m.delete(m.keys().next().value!); return v }
  const open = (f: FileRef, comma: boolean): Promise<Table> => keep(tables, `${f.id}|${comma}`, async () => { const b = files.get(f.id); if (!b) throw new Error('gone'); return readTable(new Uint8Array(await b.arrayBuffer()), f.name, comma) })
  const model = (ids: readonly string[], zones: Asked['zones']): Promise<ModelIndex> => keep(models, `${ids.join()}|${zones.map((z) => `${z.id}:${z.name}`).join()}`, async () => {
    const l: Array<{ d: string; elements: ModelSnapshot['elements'] }> = []
    for (const d of ids) { const b = copies.get(d), s = b ? await gunzipJson<ModelSnapshot>(b).catch(() => null) : null; if (Array.isArray(s?.elements)) l.push({ d, elements: s.elements }) }
    return indexModels(l, zones)
  })

  async function told(a: LookAsk): Promise<{ t: Table; at: number; s: Sheet; ix: ModelIndex; p: Proposal; key: Fit | null; joined: Joined | null }> {
    const [t, ix] = await Promise.all([open(a.file, a.comma), model(a.copies, a.zones)])
    const said = a.key && 'sheet' in a.key ? placeOf(t, a.key) : null
    let at = said?.sheet ?? a.sheet ?? 0, p = propose(t.sheets[at] ?? EMPTY, ix, said?.head ?? a.head)
    // Nobody has chosen a sheet: the first one may be the cover, and it opens by the one that names more elements.
    if (!said && a.sheet === undefined) for (let i = 1; i < t.sheets.length; i++) { const q = propose(t.sheets[i], ix); if ((q.best?.distinct ?? 0) > (p.best?.distinct ?? 0)) { at = i; p = q } }
    const s = t.sheets[at] ?? EMPTY, pick = said ?? (a.key && !('sheet' in a.key) ? a.key : null)
    const key = pick ? p.fits.find((f) => f.column === pick.column && f.by === pick.by) ?? { column: pick.column, by: pick.by, name: namesOf(s, p.head)[pick.column] ?? '', hit: 0, distinct: 0 } : p.best
    return { t, at, s, ix, p, key, joined: key && ix.things.length ? joinWith(s, { head: p.head, column: key.column, by: key.by }, ix) : null }
  }

  return {
    give: (what, id, blob) => {
      const m = what === 'file' ? files : copies; if (m.get(id) === blob) return
      m.set(id, blob)
      if (what === 'copy') { models.clear(); joins.clear() } else for (const k of [...tables.keys()]) if (k.startsWith(`${id}|`)) tables.delete(k)
    },
    async look(a) {
      const { t, at, s, ix, p, key, joined } = await told(a), none = new Map<number, number[]>()
      for (const [r, c] of s.unsaved) { const l = none.get(r); if (l) l.push(c); else none.set(r, [c]) }
      const out = new Set(joined?.missing.map((m) => m.row)), apart = new Set(joined?.apart.map((x) => x.row)), rows: Look['rows'] = []
      for (let i = p.head; i < s.rows.length && rows.length < SHOWN; i++) if (s.rows[i].length) rows.push({ row: i + 1, cells: s.rows[i], none: none.get(i) ?? [], is: !joined ? null : apart.has(i + 1) ? 'apart' : out.has(i + 1) ? 'out' : 'in' })
      return {
        sheets: t.sheets.map((x) => ({ name: x.name, rows: x.total })), hidden: t.hidden, more: t.more, macros: t.macros, sheet: at, head: p.head, names: namesOf(s, p.head), rows, total: s.total, read: s.rows.length, columns: s.columns, wide: s.wide,
        unsaved: s.unsaved.length, elements: [...ix.count.values()].reduce((x, y) => x + y, 0), fits: p.fits, tie: p.tie, little: joined ? joined.matched < joined.rows / 2 : p.little, key, joined: joined && summary(joined),
      }
    },
    async leaf(a) { return leafOf(await open(a.file, a.comma), a) },
    async lost(a) { const { s, p, joined } = await told(a), names = namesOf(s, p.head); return [names, ...(joined?.missing ?? []).map((m) => names.map((_, c) => s.rows[m.row - 1][c] ?? ''))] },
    async rows(a) {
      const id = JSON.stringify([a.file.id, a.comma, a.key, a.copy, a.zones]); let j = joins.get(id)
      if (!j) {
        const [t, ix] = await Promise.all([open(a.file, a.comma), model([a.copy], a.zones)]), at = placeOf(t, a.key); if (!at) return null
        const sheet = t.sheets[at.sheet], key: Key = { head: at.head, column: at.column, by: at.by }; j = keep(joins, id, () => ({ sheet, key, ix, joined: joinWith(sheet, key, ix) }))
      }
      const { sheet, key, joined, ix } = j, got = rowsFor(joined, key, ix, a.guid); if (!got.rows.length) return null
      const names = namesOf(sheet, key.head), none = new Set(sheet.unsaved.map(([r, c]) => `${r}|${c}`))
      return { more: Math.max(0, got.rows.length - ROWS_OF), shared: got.shared, rows: got.rows.slice(0, ROWS_OF).map((r) => ({ row: r + 1, cells: names.flatMap((name, c): RowsOfElement['rows'][number]['cells'] => (c === key.column ? [] : none.has(`${r}|${c}`) ? [{ name, value: null }] : sheet.rows[r][c]?.trim() ? [{ name, value: sheet.rows[r][c].trim() }] : [])) })) }
    },
    async changes(a) {
      const [x, y, ix] = await Promise.all([open(a.before, a.comma), open(a.after, a.comma), model(a.copies, a.zones)])
      const own = a.after.key && placeOf(y, a.after.key), was = a.before.key && placeOf(x, a.before.key)
      const at = own ? own.sheet : Math.max(0, a.sheet === undefined ? 0 : y.sheets.findIndex((s) => s.name === a.sheet)), after = y.sheets[at], before = x.sheets.length === 1 && y.sheets.length === 1 ? x.sheets[0] : x.sheets.find((s) => s.name === after?.name)
      if (!after || !before) return 'no-sheet'
      const joinedBefore = was && x.sheets[was.sheet] === before ? was : null, heads = { before: joinedBefore?.head ?? headOf(before.rows), after: own?.head ?? headOf(after.rows) }
      // By the column that is joined; else by the one of the older; else by the one that fits the model; else by one that both have.
      const across = (k: Key, from: Sheet, to: Sheet, head: number): Key | null => { const c = namesOf(to, head).indexOf(namesOf(from, k.head)[k.column]); return c < 0 ? null : { head, column: c, by: k.by } }
      const pair = (): [Key, Key] | null => {
        for (const k of [own, joinedBefore === null ? null : across(joinedBefore, before, after, heads.after), fitOf(propose(after, ix))]) { const b = k && (joinedBefore?.by === k.by ? joinedBefore : across(k, after, before, heads.before)); if (k && b) return [b, k] }
        return bestKey({ sheet: before, head: heads.before }, { sheet: after, head: heads.after })
      }
      const keys = pair(); if (!keys) return 'no-column'
      return { ...changesOf({ ...keys[0], sheet: before }, { ...keys[1], sheet: after }), sheet: after.name, column: namesOf(after, keys[1].head)[keys[1].column] }
    },
  }
}

const EMPTY: Sheet = { name: '', rows: [], total: 0, wide: 0, columns: 0, unsaved: [] }
const fitOf = (p: Proposal): Key | null => (p.best ? { head: p.head, column: p.best.column, by: p.best.by } : null)
/** Null: the file does not have that sheet or that column. */
function placeOf(t: Table, j: TableJoin): (Key & { sheet: number }) | null {
  const sheet = t.sheets.findIndex((s) => s.name === j.sheet); if (sheet < 0) return null
  const column = namesOf(t.sheets[sheet], j.head).indexOf(j.column); return column < 0 ? null : { sheet, head: j.head, column, by: j.by }
}
function summary({ rowsOf: _, ...j }: Joined): Summary {
  return { ...j, missing: { n: j.missing.length, unsaved: j.missing.filter((m) => m.unsaved).length, first: j.missing.slice(0, LISTED) }, repeated: { n: j.repeated.length, first: j.repeated.slice(0, LISTED) }, several: { n: j.several.length, elements: Math.max(0, ...j.several.slice(0, 10_000).map((s) => s.elements)), first: j.several.slice(0, LISTED) } }
}
export const whyOf = (e: unknown): Why => (e instanceof NotTable ? e.why : e instanceof Error && e.message === 'gone' ? 'gone' : 'broken')
