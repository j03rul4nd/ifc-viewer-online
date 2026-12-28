// ─── Editing a property of ONE element ────────────────────────────────────────
// Exporters share property lines: in the Duplex sample a single
// IfcPropertySingleValue says LoadBearing for 35 slabs, beams and walls.
// Writing the new value into that line would change all of them, so an edit
// is copied on write. What is shared, from the inside out:
//
//   property   in several sets (or inside a shared IfcComplexProperty)
//   set        in several IfcRelDefinesByProperties, or on a type object
//   relation   with several elements
//
// Each level is written in place only when everyone who reads it asked for the
// same thing; otherwise the edited elements get a copy and leave the shared
// line. A set that comes from the type is never changed: the element gets a set
// of the same name holding the edited property, which overrides the type's.
//
// All edits of one export are planned together, on their final values. That
// makes the result independent of their order, keeps the file compact (35
// elements given the same value still share one line) and touches each
// relation once.

import {
  IFCCOMPLEXPROPERTY, IFCEXTENDEDMATERIALPROPERTIES, IFCMATERIALPROPERTIES, IFCPROFILEPROPERTIES,
  IFCPROPERTYSET, IFCPROPERTYSINGLEVALUE, IFCRELDEFINESBYPROPERTIES, IFCRELDEFINESBYTYPE,
  IFCRELOVERRIDESPROPERTIES, type IfcAPI,
} from 'web-ifc'
import { retypedText, valueTypeFor } from '../lib/ifc-value'
import {
  copyLine, encodeRawArgs, idsOfType, nextId, nominalValue, ownerHistoryFor, rawArgs, readLine, ref, refsIn,
  schemaOf, STRING_TAG, writeLine, writeRaw, type WrittenLines,
} from './export-lines'
import type { EditDiff } from '../types'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyLine = any
type PropertyDiff = Extract<EditDiff, { type: 'SET_PROPERTY' }>
export type OnSkip = (diff: EditDiff, err: unknown) => void
/** The lines among `ids` whose text a rewrite would lose (findLossyLines). */
export type FindLossy = (ids: Iterable<number>) => ReadonlySet<number>

// ── Who reads what ───────────────────────────────────────────────────────────

interface Rel { id: number; type: number; elements: number[]; sets: number[]; /** IFCPROPERTYSETDEFINITIONSET((…)) */ typed: boolean }

interface PropertyIndex {
  rels: Rel[]
  relsOfSet: Map<number, Rel[]>
  setsOfElement: Map<number, Set<number>>
  /** Set or complex property → the properties it lists. */
  children: Map<number, number[]>
  complex: Set<number>
  /** Property → the sets and complex properties listing it. */
  parents: Map<number, number[]>
  /** Set → type objects listing it. */
  typesOfSet: Map<number, number[]>
  typesOfElement: Map<number, number[]>
  /** Properties a material or a profile lists too. */
  elsewhere: Set<number>
  /** GlobalIds of the sets and relations in the file. */
  guids: Set<string>
}

const push = <K, V>(map: Map<K, V[]>, key: K, value: V): void => {
  const list = map.get(key)
  if (list) list.push(value)
  else map.set(key, [value])
}

/** IFC2x3 door and window styles are type objects without "Type" in the name. */
const TYPE_OBJECT = /type$|^ifc(door|window)style$|^ifctype(object|product|process|resource)$/i

/** The property sets a relation assigns, whichever way the file writes them. */
function definitions(arg: AnyLine): { sets: number[]; typed: boolean } {
  if (arg && !Array.isArray(arg) && Array.isArray(arg.value)) return { sets: refsIn(arg.value), typed: true }
  return { sets: refsIn(arg), typed: false }
}

function buildIndex(api: IfcAPI, modelId: number): PropertyIndex {
  const ix: PropertyIndex = {
    rels: [], relsOfSet: new Map(), setsOfElement: new Map(), children: new Map(), complex: new Set(), parents: new Map(),
    typesOfSet: new Map(), typesOfElement: new Map(), elsewhere: new Set(), guids: new Set(),
  }
  const guid = (args: AnyLine[]): void => { if (typeof args[0]?.value === 'string') ix.guids.add(args[0].value) }

  for (const type of [IFCRELDEFINESBYPROPERTIES, IFCRELOVERRIDESPROPERTIES]) {
    for (const id of idsOfType(api, modelId, type)) {
      const args = rawArgs(api, modelId, id)
      guid(args)
      const rel: Rel = { id, type, elements: refsIn(args[4]), ...definitions(args[5]) }
      ix.rels.push(rel)
      for (const set of rel.sets) {
        push(ix.relsOfSet, set, rel)
        for (const el of rel.elements) {
          const sets = ix.setsOfElement.get(el)
          if (sets) sets.add(set)
          else ix.setsOfElement.set(el, new Set([set]))
        }
      }
    }
  }
  const holds = (id: number, props: number[]): void => {
    ix.children.set(id, props)
    for (const p of new Set(props)) push(ix.parents, p, id)
  }
  for (const id of idsOfType(api, modelId, IFCPROPERTYSET)) {
    const args = rawArgs(api, modelId, id)
    guid(args)
    holds(id, refsIn(args[4]))
  }
  for (const id of idsOfType(api, modelId, IFCCOMPLEXPROPERTY)) {
    ix.complex.add(id)
    holds(id, refsIn(rawArgs(api, modelId, id)[3]))
  }
  for (const type of [IFCMATERIALPROPERTIES, IFCEXTENDEDMATERIALPROPERTIES, IFCPROFILEPROPERTIES]) {
    for (const id of idsOfType(api, modelId, type)) {
      for (const arg of rawArgs(api, modelId, id)) for (const p of refsIn(arg)) ix.elsewhere.add(p)
    }
  }
  for (const { typeID, typeName } of api.GetAllTypesOfModel(modelId)) {
    if (!TYPE_OBJECT.test(typeName)) continue
    for (const id of idsOfType(api, modelId, typeID)) {
      for (const set of refsIn(rawArgs(api, modelId, id)[5])) push(ix.typesOfSet, set, id)
    }
  }
  for (const id of idsOfType(api, modelId, IFCRELDEFINESBYTYPE)) {
    const args = rawArgs(api, modelId, id)
    const type = refsIn(args[5])[0]
    if (type !== undefined) for (const el of refsIn(args[4])) push(ix.typesOfElement, el, type)
  }
  return ix
}

/** What stands above a property: the sets it ends up in, and every complex property on the way. */
function above(ix: PropertyIndex, prop: number): { sets: Set<number>; complex: Set<number> } {
  const sets = new Set<number>(), complex = new Set<number>()
  const queue = [prop]
  for (let at = queue.pop(); at !== undefined; at = queue.pop()) {
    for (const parent of ix.parents.get(at) ?? []) {
      if (!ix.complex.has(parent)) sets.add(parent)
      else if (!complex.has(parent)) { complex.add(parent); queue.push(parent) }
    }
  }
  return { sets, complex }
}

/** Tells whether a property is in a second set, complex property or material: writing it changes that one too. */
export function sharedProperties(api: IfcAPI, modelId: number): (prop: number) => boolean {
  const ix = buildIndex(api, modelId)
  return (prop) => (ix.parents.get(prop)?.length ?? 0) > 1 || ix.elsewhere.has(prop)
}

// ── GlobalIds ────────────────────────────────────────────────────────────────

const GUID_CHARS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz_$'

/** 32-bit hash of `text`; different seeds give unrelated values. */
function hash32(text: string, seed: number): number {
  let h = 0x811c9dc5 ^ seed
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193)
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b)
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35)
  return (h ^ (h >>> 16)) >>> 0
}

/**
 * A GlobalId derived from what it is for, so exporting the same edits twice
 * gives the same file. Never one that is already in use.
 */
export function newGuid(seed: string, used: Set<string>): string {
  for (let n = 0; ; n++) {
    let bits = 0n
    for (let k = 1; k <= 4; k++) bits = (bits << 32n) | BigInt(hash32(`${n}|${seed}`, Math.imul(k, 0x9e3779b9)))
    let guid = ''
    // 22 digits of 6 bits hold 132 bits: the first one only takes 0 to 3.
    for (let k = 0; k < 22; k++) { guid = GUID_CHARS[Number(bits & 63n)] + guid; bits >>= 6n }
    if (!used.has(guid)) { used.add(guid); return guid }
  }
}

// ── The edits ────────────────────────────────────────────────────────────────

interface Edit {
  element: number
  prop: number
  value: AnyLine
  /** As it was typed. */
  text: string
  /** The value as text: two edits with the same key write the same thing. */
  key: string
  diffs: PropertyDiff[]
  /** The element's set (or sets, of one name) in which it was edited. */
  own: number[]
  /** Else the set of its type that does. */
  typeSet?: number
}

/** A value reduced to what the file would say, whichever way web-ifc spells it. */
function valueKey(v: AnyLine): string {
  if (v === null || v === undefined || v.value === null || v.value === undefined) return '$'
  const name = String(v.name ?? '').toUpperCase()
  if (name === 'IFCBOOLEAN' || name === 'IFCLOGICAL') {
    return `${name}:${v.value === true || v.value === 'T' ? 'T' : v.value === false || v.value === 'F' ? 'F' : 'U'}`
  }
  return `${name}:${String(v.value)}`
}

/** `diff`'s value as a NominalValue, keeping the type the property has. */
function valueOf(api: IfcAPI, modelId: number, diff: PropertyDiff, current: AnyLine): AnyLine {
  // The type the diff names (what the panel showed), else the one in the
  // file: an edit changes the value, never IFCBOOLEAN into IFCLABEL.
  const type = valueTypeFor(diff.valueType ?? current?.name, diff.psetName, diff.propName)
  return nominalValue(api, modelId, diff.newValue, type)
}

function readProperty(api: IfcAPI, modelId: number, id: number, written: WrittenLines): AnyLine {
  const line = readLine(api, modelId, id, written)
  if (line?.type !== IFCPROPERTYSINGLEVALUE) throw new Error(`#${id} is not an IfcPropertySingleValue`)
  return line
}

const lossyError = (id: number): Error =>
  new Error(`#${id} holds text the IFC reader cannot read back; rewriting it would blank that text`)

/**
 * Write every SET_PROPERTY of one export. Call it before any other edit: it
 * reads the relations as they are in the file. `deleted` names sets another
 * edit removes, which must not receive a property. Returns the edits skipped.
 */
export function applyPropertyEdits(
  api: IfcAPI,
  modelId: number,
  diffs: readonly PropertyDiff[],
  written: WrittenLines,
  options: { onSkip?: OnSkip; findLossy?: FindLossy; deleted?: ReadonlySet<number> } = {},
): number {
  if (diffs.length === 0) return 0
  let skipped = 0
  const skip = (diff: PropertyDiff, err: unknown): void => { skipped++; options.onSkip?.(diff, err) }
  const ix = buildIndex(api, modelId)

  // Every line these edits might rewrite or copy, checked before the first
  // write: a line written once no longer reads back whole.
  const candidates = new Set<number>()
  for (const d of diffs) {
    candidates.add(d.propExpressId)
    if (d.scope === 'all') continue
    const up = above(ix, d.propExpressId)
    for (const id of up.complex) candidates.add(id)
    for (const set of up.sets) {
      if (!ix.setsOfElement.get(d.expressId)?.has(set)) { if (ix.typesOfSet.has(set)) candidates.add(set); continue }
      candidates.add(set)
      for (const rel of ix.relsOfSet.get(set) ?? []) if (rel.elements.includes(d.expressId)) candidates.add(rel.id)
    }
  }
  const lossy = options.findLossy?.(candidates) ?? new Set<number>()

  const usersOf = usersFor(ix)
  const all = collectEdits(api, modelId, ix, diffs, written, lossy, options.deleted ?? new Set(), skip)

  // A fix of the property itself (text to boolean) is for everyone who reads
  // it. A value typed for one element stays on that element, in either order,
  // but takes the type the fix gives.
  for (const d of diffs) {
    if (d.scope !== 'all') continue
    try {
      const own = all.filter((e) => e.prop === d.propExpressId)
      const type = d.valueType
      const kept = own.filter((e) => type !== undefined && retypedText(e.text, type) === null)
      const users = usersOf(d.propExpressId)
      if (kept.length > 0 && users && coveredBy(users, kept)) {
        throw new Error(`"${kept[0].text}", typed for ${d.propName}, cannot be read as ${type}`)
      }
      if (lossy.has(d.propExpressId)) throw lossyError(d.propExpressId)
      const line = readProperty(api, modelId, d.propExpressId, written)
      line.NominalValue = valueOf(api, modelId, d, line.NominalValue)
      writeLine(api, modelId, line, written)
      for (const e of own) {
        const text = type === undefined ? null : retypedText(e.text, type)
        if (text === null) continue
        e.text = text
        e.value = nominalValue(api, modelId, text, type!.toUpperCase())
        e.key = valueKey(e.value)
      }
    } catch (err) { skip(d, err) }
  }
  // Edited and put back: nothing to write.
  const edits = all.filter((e) => e.key !== valueKey(readProperty(api, modelId, e.prop, written).NominalValue))
  const inPlace = settle(ix, edits, usersOf, lossy, skip)
  new Writer(api, modelId, ix, written, inPlace, options.deleted ?? new Set()).write(edits)
  return skipped
}

/** The final value of each property on each element, and where that element gets it from. */
function collectEdits(
  api: IfcAPI, modelId: number, ix: PropertyIndex, diffs: readonly PropertyDiff[], written: WrittenLines,
  lossy: ReadonlySet<number>, deleted: ReadonlySet<number>, skip: (d: PropertyDiff, err: unknown) => void,
): Edit[] {
  const edits = new Map<string, Edit>()
  for (const d of diffs) {
    if (d.scope === 'all') continue
    try {
      const id = `${d.expressId}|${d.propExpressId}|${d.psetName}`
      const line = readProperty(api, modelId, d.propExpressId, written)
      if (lossy.has(d.propExpressId)) throw lossyError(d.propExpressId)
      const before = edits.get(id)
      const value = valueOf(api, modelId, d, before ? before.value : line.NominalValue)
      if (before) {
        before.value = value
        before.text = d.newValue
        before.key = valueKey(value)
        before.diffs.push(d)
        continue
      }
      edits.set(id, {
        element: d.expressId, prop: d.propExpressId, value, text: d.newValue, key: valueKey(value), diffs: [d],
        ...source(api, modelId, ix, d, written, deleted),
      })
    } catch (err) { skip(d, err) }
  }
  return [...edits.values()]
}

function source(
  api: IfcAPI, modelId: number, ix: PropertyIndex, d: PropertyDiff, written: WrittenLines, deleted: ReadonlySet<number>,
): Pick<Edit, 'own' | 'typeSet'> {
  // One property line can sit in two sets of the same element: only the set
  // the edit names changes.
  let sets = above(ix, d.propExpressId).sets
  const mine = ix.setsOfElement.get(d.expressId)
  const types = ix.typesOfElement.get(d.expressId) ?? []
  const reads = (s: number): boolean => !!mine?.has(s) || !!ix.typesOfSet.get(s)?.some((t) => types.includes(t))
  const named = new Set([...sets].filter((s) => reads(s) && nameOf(api, modelId, s, written) === d.psetName))
  if (named.size > 0) sets = named
  const own = [...sets].filter((s) => mine?.has(s))
  if (own.length > 0) return { own }

  const typeSet = [...sets].find((s) => ix.typesOfSet.get(s)?.some((t) => types.includes(t)))
  if (typeSet !== undefined) {
    const target = ownSetNamed(api, modelId, ix, d.expressId, nameOf(api, modelId, typeSet, written), written, deleted)
    if (target !== undefined) {
      const top = topOf(ix, typeSet, d.propExpressId)
      const name = nameOf(api, modelId, top, written)
      if ((ix.children.get(target) ?? []).some((p) => nameOf(api, modelId, p, written) === name)) {
        throw new Error(`#${d.expressId} has its own ${d.propName}; the one of its type does not apply to it`)
      }
    } else if (schemaOf(api, modelId) === 'IFC2X3' && !ownerHistoryFor(api, modelId, d.expressId)) {
      throw new Error('IFC2x3 needs an OwnerHistory and the file has none')
    }
    return { own: [], typeSet }
  }

  // Not this element's. In place only if nobody else reads it either: a
  // property in no set, or one of the edited type object itself.
  const readers = [...sets].flatMap((s) => [...(ix.typesOfSet.get(s) ?? []), ...(ix.relsOfSet.get(s) ?? []).flatMap((r) => r.elements)])
  if (ix.elsewhere.has(d.propExpressId) || readers.some((r) => r !== d.expressId)) {
    throw new Error(`#${d.propExpressId} is not a property of #${d.expressId}`)
  }
  return { own: [] }
}

const nameOf = (api: IfcAPI, modelId: number, id: number, written: WrittenLines): string => {
  const name = readLine(api, modelId, id, written)?.Name?.value
  return typeof name === 'string' ? name : ''
}

/** The element's own set called `name`: where an override of a type property goes. */
function ownSetNamed(
  api: IfcAPI, modelId: number, ix: PropertyIndex, element: number, name: string, written: WrittenLines, deleted: ReadonlySet<number>,
): number | undefined {
  return [...(ix.setsOfElement.get(element) ?? [])]
    .find((s) => ix.children.has(s) && !deleted.has(s) && nameOf(api, modelId, s, written) === name)
}

/** The property listed in `set` itself through which `prop` is reached. */
function topOf(ix: PropertyIndex, set: number, prop: number): number {
  const { complex } = above(ix, prop)
  return ix.children.get(set)!.find((p) => p === prop || complex.has(p)) ?? prop
}

const reading = (element: number, set: number): string => `${element}|${set}`

/** True when `edits` change the property everywhere it is read. */
function coveredBy(users: ReadonlySet<string>, edits: readonly Edit[]): boolean {
  const edited = new Set(edits.flatMap((e) => e.own.map((s) => reading(e.element, s))))
  return users.size > 0 && [...users].every((u) => edited.has(u))
}

/** Every element and set of its own through which a property is read; null when a type or a material reads it too. */
function usersFor(ix: PropertyIndex): (prop: number) => Set<string> | null {
  const cache = new Map<number, Set<string> | null>()
  return (prop) => {
    let users = cache.get(prop)
    if (users !== undefined) return users
    const { sets } = above(ix, prop)
    users = ix.elsewhere.has(prop) || [...sets].some((s) => ix.typesOfSet.has(s)) ? null
      : new Set([...sets].flatMap((s) => (ix.relsOfSet.get(s) ?? []).flatMap((r) => r.elements.map((el) => reading(el, s)))))
    cache.set(prop, users)
    return users
  }
}

/**
 * Which property lines are rewritten in place, and with which value: those
 * every reader edits. An edit that needs a copy of a line the reader cannot
 * read whole is dropped here, which can leave a neighbour needing a copy too,
 * hence the loop.
 */
function settle(
  ix: PropertyIndex, edits: Edit[], usersOf: (prop: number) => Set<string> | null,
  lossy: ReadonlySet<number>, skip: (d: PropertyDiff, err: unknown) => void,
): Map<number, string> {
  for (;;) {
    const byProp = new Map<number, Edit[]>()
    for (const e of edits) push(byProp, e.prop, e)
    const inPlace = new Map<number, string>()
    for (const [prop, list] of byProp) {
      if (list.some((e) => e.typeSet !== undefined)) continue
      const users = usersOf(prop)
      const free = list.every((e) => e.own.length === 0) // in no set at all, or only its own type's
      if (free || (users && coveredBy(users, list))) inPlace.set(prop, list[free ? list.length - 1 : 0].key)
    }
    const damaged = lossy.size === 0 ? [] : edits.filter((e) => inPlace.get(e.prop) !== e.key && blocker(ix, e, lossy) !== undefined)
    if (damaged.length === 0) return inPlace
    for (const e of damaged) {
      edits.splice(edits.indexOf(e), 1)
      for (const d of e.diffs) skip(d, lossyError(blocker(ix, e, lossy)!))
    }
  }
}

/** A line that `e` would have to rewrite or copy, and that would lose text. */
function blocker(ix: PropertyIndex, e: Edit, lossy: ReadonlySet<number>): number | undefined {
  const lines = [...above(ix, e.prop).complex, ...(e.typeSet !== undefined ? [e.typeSet] : [])]
  for (const set of e.own) {
    lines.push(set, ...(ix.relsOfSet.get(set) ?? []).filter((r) => r.elements.includes(e.element)).map((r) => r.id))
  }
  return lines.find((id) => lossy.has(id))
}

// ── Writing ──────────────────────────────────────────────────────────────────

/** What one element changes in one set. */
interface SetChange { edits: Map<number, Edit>; added: Array<{ top: number; edits: Map<number, Edit> }> }

class Writer {
  private readonly copies = new Map<string, number>()

  constructor(
    private readonly api: IfcAPI, private readonly modelId: number, private readonly ix: PropertyIndex,
    private readonly written: WrittenLines, private readonly inPlace: Map<number, string>, private readonly deleted: ReadonlySet<number>,
  ) {}

  write(edits: readonly Edit[]): void {
    const changes = new Map<number, Map<number, SetChange>>()
    const change = (set: number, element: number): SetChange => {
      const bySet = changes.get(set) ?? new Map<number, SetChange>()
      changes.set(set, bySet)
      const c = bySet.get(element) ?? { edits: new Map(), added: [] }
      bySet.set(element, c)
      return c
    }
    // Type set → element → what it overrides.
    const overrides = new Map<number, Map<number, SetChange['added']>>()
    const override = (list: SetChange['added'], top: number, e: Edit): void => {
      let entry = list.find((a) => a.top === top)
      if (!entry) list.push(entry = { top, edits: new Map() })
      entry.edits.set(e.prop, e)
    }

    for (const e of edits) {
      if (e.typeSet !== undefined) {
        const top = topOf(this.ix, e.typeSet, e.prop)
        const target = ownSetNamed(this.api, this.modelId, this.ix, e.element, this.name(e.typeSet), this.written, this.deleted)
        if (target !== undefined) { override(change(target, e.element).added, top, e); continue }
        const byElement = overrides.get(e.typeSet) ?? new Map<number, SetChange['added']>()
        overrides.set(e.typeSet, byElement)
        const list = byElement.get(e.element) ?? []
        byElement.set(e.element, list)
        override(list, top, e)
      } else if (e.own.length === 0) {
        this.property(e)
      } else {
        for (const set of e.own) change(set, e.element).edits.set(e.prop, e)
      }
    }

    const replaced = new Map<number, Map<number, number>>() // element → set → its new set
    for (const [set, byElement] of changes) this.writeSet(set, byElement, replaced)
    this.writeRels(replaced)
    for (const [set, byElement] of overrides) this.writeOverrides(set, byElement)
  }

  private name(id: number): string { return nameOf(this.api, this.modelId, id, this.written) }

  /** The property line holding `e`'s value: the original when it is rewritten, else one copy per value. */
  private property(e: Edit): number {
    const same = this.inPlace.get(e.prop) === e.key
    const key = `${e.prop}|${e.key}`
    let id = this.copies.get(key)
    if (id === undefined) {
      const line = readLine(this.api, this.modelId, e.prop, this.written)
      id = same ? e.prop : nextId(this.api, this.modelId)
      this.copies.set(key, id)
      line.expressID = id
      line.NominalValue = e.value
      writeLine(this.api, this.modelId, line, this.written)
    }
    return id
  }

  /** `id` with the edits applied: itself when nothing below it changes, else a copy. */
  private rebuild(id: number, edits: Map<number, Edit>): number {
    const e = edits.get(id)
    if (e) return this.property(e)
    const children = this.ix.children.get(id)
    if (!children) return id
    const next = children.map((c) => this.rebuild(c, edits))
    if (next.every((c, i) => c === children[i])) return id
    const key = `${id}|${next.join()}`
    let copy = this.copies.get(key)
    if (copy === undefined) {
      const line = readLine(this.api, this.modelId, id, this.written)
      copy = nextId(this.api, this.modelId)
      this.copies.set(key, copy)
      line.expressID = copy
      line.HasProperties = next.map(ref)
      writeLine(this.api, this.modelId, line, this.written)
    }
    return copy
  }

  private writeSet(set: number, byElement: Map<number, SetChange>, replaced: Map<number, Map<number, number>>): void {
    const before = this.ix.children.get(set)!
    const groups = new Map<string, { props: number[]; elements: number[] }>()
    for (const [element, c] of byElement) {
      const props = [...before.map((p) => this.rebuild(p, c.edits)), ...c.added.map((a) => this.rebuild(a.top, a.edits))]
      const key = props.join()
      if (key === before.join()) continue // rewritten in place, further down
      const group = groups.get(key)
      if (group) group.elements.push(element)
      else groups.set(key, { props, elements: [element] })
    }
    const leaving = new Set([...groups.values()].flatMap((g) => g.elements))
    const everyone = !this.ix.typesOfSet.has(set) && (this.ix.relsOfSet.get(set) ?? []).every((r) => r.elements.every((el) => leaving.has(el)))
    const original = readLine(this.api, this.modelId, set, this.written)
    let first = everyone
    for (const { props, elements } of groups.values()) {
      const line = copyLine(original)
      line.HasProperties = props.map(ref)
      if (!first) {
        line.expressID = nextId(this.api, this.modelId)
        line.GlobalId = { type: STRING_TAG, value: this.guid('set', set, elements[0]) }
        for (const el of elements) {
          const sets = replaced.get(el) ?? new Map<number, number>()
          replaced.set(el, sets.set(set, line.expressID))
        }
      }
      writeLine(this.api, this.modelId, line, this.written)
      first = false
    }
  }

  /** Point each relation at the new sets: elements that no longer agree with the rest get a relation of their own. */
  private writeRels(replaced: Map<number, Map<number, number>>): void {
    if (replaced.size === 0) return
    for (const rel of this.ix.rels) {
      // A set that another edit of this export deletes gets no new relation: it would point at nothing.
      const own = rel.sets.filter((s) => !this.deleted.has(s))
      const groups = new Map<string, { sets: number[]; elements: number[] }>()
      for (const el of new Set(rel.elements)) {
        const sets = own.map((s) => replaced.get(el)?.get(s) ?? s)
        const key = sets.join()
        const group = groups.get(key)
        if (group) group.elements.push(el)
        else groups.set(key, { sets, elements: [el] })
      }
      const before = own.join()
      if ([...groups.keys()].every((k) => k === before)) continue

      const args = rawArgs(this.api, this.modelId, rel.id)
      const add = (elements: number[], set: number): void => {
        const copy = [...args]
        copy[0] = { type: STRING_TAG, value: this.guid('rel', rel.id, elements[0], set) }
        copy[4] = elements.map(ref)
        copy[5] = ref(set)
        writeRaw(this.api, this.modelId, nextId(this.api, this.modelId), rel.type, encodeRawArgs(copy))
      }
      // The relation stays with those who changed nothing, else with the first group.
      const stay = groups.get(before) ?? [...groups.values()][0]
      const kept = [...args]
      kept[4] = stay.elements.map(ref)
      // web-ifc cannot write IFCPROPERTYSETDEFINITIONSET((…)): one relation per set says the same.
      if (rel.typed) kept[5] = ref(stay.sets[0])
      else kept[5] = Array.isArray(args[5]) ? stay.sets.map(ref) : ref(stay.sets[0])
      writeRaw(this.api, this.modelId, rel.id, rel.type, encodeRawArgs(kept), this.written)
      if (rel.typed) for (const set of stay.sets.slice(1)) add(stay.elements, set)
      for (const group of groups.values()) {
        if (group !== stay) for (const set of group.sets) add(group.elements, set)
      }
    }
  }

  /** Sets of the same name on the elements, holding only what overrides the type. */
  private writeOverrides(typeSet: number, byElement: Map<number, SetChange['added']>): void {
    const groups = new Map<string, { props: number[]; elements: number[] }>()
    for (const [element, added] of byElement) {
      const props = added.map((a) => this.rebuild(a.top, a.edits))
      const key = [...props].sort((a, b) => a - b).join()
      const group = groups.get(key)
      if (group) group.elements.push(element)
      else groups.set(key, { props, elements: [element] })
    }
    for (const { props, elements } of groups.values()) {
      const owner = ownerHistoryFor(this.api, this.modelId, elements[0])
      const line = readLine(this.api, this.modelId, typeSet, this.written)
      line.expressID = nextId(this.api, this.modelId)
      line.GlobalId = { type: STRING_TAG, value: this.guid('override', typeSet, elements[0]) }
      line.OwnerHistory = owner
      line.HasProperties = props.map(ref)
      writeLine(this.api, this.modelId, line, this.written)
      writeRaw(this.api, this.modelId, nextId(this.api, this.modelId), IFCRELDEFINESBYPROPERTIES, [
        { type: STRING_TAG, value: this.guid('override-rel', typeSet, elements[0]) }, owner, null, null, elements.map(ref), ref(line.expressID),
      ])
    }
  }

  private guid(kind: string, ...ids: number[]): string {
    const part = (id: number): string => {
      const own = this.api.GetRawLineData(this.modelId, id)?.arguments?.[0]?.value
      return `${typeof own === 'string' ? own : ''}#${id}`
    }
    return newGuid([kind, ...ids.map(part)].join('|'), this.ix.guids)
  }
}
