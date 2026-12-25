// ─── The colour of what is selected or under the pointer ──────────────────────
// Fragments keeps ONE highlight per element, so painting the selection covers
// whatever colour was there: the category palette, "colour by", a look, an issue.
// This keeps what it covered and puts it back, for one element or for thousands.
//
// Two things about the engine shape it:
//  - a highlight is MERGED with the one before it unless it names its properties
//    (`_explicitProps`), so ours names all four and a restore resets first;
//  - a material that "preserves the original" is stored once PER ELEMENT, in a
//    list that breaks the model at 65 535 entries. Everything painted here is a
//    flat one, stored once however many elements carry it.
//
// Changes run one after another and only the latest wanted state is painted:
// moving through a list quickly never leaves an old row lit.

export interface PaintDef {
  color?: { r: number; g: number; b: number }
  opacity?: number
  transparent?: boolean
  renderedFaces?: number
  preserveOriginalMaterial?: boolean
  _explicitProps?: string[]
}

export interface HighlightModel {
  highlight(ids: number[], material: PaintDef): Promise<unknown>
  resetHighlight(ids: number[]): Promise<unknown>
  getHighlight(ids: number[]): Promise<Array<PaintDef | undefined>>
  getHighlightItemIds(): Promise<number[]>
}

export type PaintKind = 'select' | 'hover'
export type SelectionGroups = ReadonlyMap<string, readonly number[]>

export interface SelectionPaintDeps {
  model(modelId: string): HighlightModel | undefined
  /** Ids that have geometry: an assembly becomes its parts. */
  expand(modelId: string, ids: readonly number[]): Promise<number[]>
  /** The colour of the moment; the theme may change it. */
  material(kind: PaintKind): PaintDef
  /** Who owns the colour of an element that was covered before we could look. */
  fallback?(modelId: string, id: number): PaintDef | null
  /** Resolves when the paint others have queued for the model is on it. */
  settled?(modelId: string): Promise<unknown> | undefined
  /** Elements per call: between two, a newer selection can take over. */
  batch?: number
}

export interface SelectionPaint {
  select(groups: SelectionGroups | null): void
  hover(at: { modelId: string; id: number } | null): void
  /** Is this drawn element part of the selection? */
  has(modelId: string, id: number): boolean
  /** Is any painted element of the model one of these? */
  touches(modelId: string, ids: { has(id: number): boolean }): boolean
  /** Others repainted the scene: put the selection back on top. */
  reassert(): void
  /** The model is gone. */
  forget(modelId: string): void
  /** Resolves when nothing is left to paint. */
  idle(): Promise<void>
}

const PROPS = ['color', 'opacity', 'transparent', 'renderedFaces'] as const
type Prop = (typeof PROPS)[number]

const sameColor = (a: PaintDef['color'], b: PaintDef['color']): boolean =>
  !!a && !!b && a.r === b.r && a.g === b.g && a.b === b.b

/** The same look, stored once: only what the definition really changes. */
export function flat(def: PaintDef | null | undefined): PaintDef | null {
  if (!def) return null
  const names = def.preserveOriginalMaterial ? def._explicitProps ?? [] : [...PROPS]
  const out: Record<string, unknown> = {}
  for (const p of PROPS) if (names.includes(p) && def[p] !== undefined) out[p] = def[p]
  if (Object.keys(out).length === 0) return null
  const explicit = def._explicitProps?.filter((p) => p in out)
  return { ...out, preserveOriginalMaterial: false, ...(explicit?.length ? { _explicitProps: explicit } : {}) } as PaintDef
}

const without = (def: PaintDef, props: Prop[]): PaintDef => {
  const out = { ...def, _explicitProps: def._explicitProps?.filter((p) => !props.includes(p as Prop)) }
  for (const p of props) delete out[p]
  return out
}

/**
 * What the element should wear without our paint, given what it wears now and
 * what we covered. `undefined`: it is not wearing our paint, leave it alone.
 */
export function uncovered(now: PaintDef | undefined, under: PaintDef | null, ours: readonly PaintDef[]): PaintDef | null | undefined {
  if (!now) return undefined
  const mine = ours.find((m) => sameColor(m.color, now.color) && m.opacity === now.opacity) ?? ours.find((m) => sameColor(m.color, now.color))
  if (mine) {
    if (now.opacity === mine.opacity) return under
    // The whole model was made see-through (or solid again) meanwhile.
    const base = without(under ?? { preserveOriginalMaterial: false }, ['opacity', 'transparent'])
    if (now.opacity === undefined) return flat({ ...base, preserveOriginalMaterial: false })
    return flat({
      ...base, opacity: now.opacity, transparent: now.transparent, preserveOriginalMaterial: false,
      _explicitProps: [...(base._explicitProps ?? PROPS.filter((p) => base[p] !== undefined)), 'opacity', 'transparent'],
    })
  }
  // Painted over since, by a call that merged with ours: keep its colour, drop our opacity.
  const left = ours.find((m) => m.opacity === now.opacity && m.renderedFaces === now.renderedFaces
    && (['opacity', 'transparent', 'renderedFaces'] as const).every((p) => now._explicitProps?.includes(p)))
  if (!left) return undefined
  const own = under && (['opacity', 'transparent', 'renderedFaces'] as const).filter((p) => under[p] !== undefined)
  const clean = without(now, ['opacity', 'transparent', 'renderedFaces'])
  for (const p of own ?? []) (clean as Record<string, unknown>)[p] = under![p]
  clean._explicitProps = [...(clean._explicitProps ?? []), ...(own ?? [])]
  return flat({ ...clean, preserveOriginalMaterial: false })
}

/** The highlight of each id, in order. An id without geometry answers undefined. */
async function readHighlights(model: HighlightModel, ids: number[]): Promise<Map<number, PaintDef>> {
  const out = new Map<number, PaintDef>()
  // The engine answers per drawn item and skips ids that have none, so a list is
  // only aligned when every id is known to be painted and has a single item.
  let painted = ids
  if (ids.length > 1) {
    const all = new Set(await model.getHighlightItemIds())
    painted = ids.filter((id) => all.has(id))
  }
  const read = async (part: number[]): Promise<void> => {
    if (part.length === 0) return
    const defs = await model.getHighlight(part)
    if (part.length > 1 && defs.length !== part.length) {
      const half = part.length >> 1
      await read(part.slice(0, half))
      await read(part.slice(half))
      return
    }
    part.forEach((id, i) => { const d = defs[i]; if (d) out.set(id, d) })
  }
  await read(painted)
  return out
}

export function createSelectionPaint(deps: SelectionPaintDeps): SelectionPaint {
  const batch = deps.batch ?? 4000
  let selected: SelectionGroups = new Map()
  let hovered: { modelId: string; id: number } | null = null
  /** Drawn ids of `selected`, once expanded. */
  let expanded: { of: SelectionGroups; ids: Map<string, Set<number>> } = { of: selected, ids: new Map() }
  const applied = new Map<string, Map<number, PaintKind>>()
  const under = new Map<string, Map<number, PaintDef | null>>()
  const stale = new Set<string>()
  const ours: PaintDef[] = []
  let dirty = false
  let running: Promise<void> | null = null

  const paintOf = (kind: PaintKind): PaintDef => {
    const m = deps.material(kind)
    // A copy: the theme edits its colours in place, and what we painted keeps the old one.
    const def: PaintDef = {
      ...m, color: m.color && ({ ...m.color } as PaintDef['color']),
      preserveOriginalMaterial: false, _explicitProps: [...PROPS],
    }
    if (!ours.some((o) => sameColor(o.color, def.color) && o.opacity === def.opacity)) ours.push(def)
    return def
  }

  const drawnIds = async (): Promise<Map<string, Set<number>>> => {
    const of = selected
    if (expanded.of !== of) {
      const ids = new Map<string, Set<number>>()
      for (const [modelId, list] of of) if (list.length) ids.set(modelId, new Set(await deps.expand(modelId, list)))
      expanded = { of, ids }
    }
    return expanded.ids
  }

  async function uncover(modelId: string, model: HighlightModel, ids: number[]): Promise<void> {
    const now = await readHighlights(model, ids)
    const covered = under.get(modelId)
    const reset: number[] = []
    const groups = new Map<string, { def: PaintDef; ids: number[] }>()
    for (const id of ids) {
      const target = uncovered(now.get(id), covered?.get(id) ?? null, ours)
      if (target === undefined) continue
      reset.push(id)
      const def = flat(target)
      if (!def) continue
      const key = JSON.stringify(def)
      const g = groups.get(key)
      if (g) g.ids.push(id); else groups.set(key, { def, ids: [id] })
    }
    if (reset.length) await model.resetHighlight(reset)
    for (const g of groups.values()) await model.highlight(g.ids, g.def)
    const a = applied.get(modelId)
    for (const id of ids) { a?.delete(id); covered?.delete(id) }
  }

  async function cover(modelId: string, model: HighlightModel, ids: number[], kind: PaintKind, look: boolean): Promise<void> {
    let a = applied.get(modelId)
    if (!a) applied.set(modelId, a = new Map())
    let covered = under.get(modelId)
    if (!covered) under.set(modelId, covered = new Map())
    const read = look ? ids : ids.filter((id) => !a.has(id))
    if (read.length) {
      const now = await readHighlights(model, read)
      for (const id of read) {
        const def = now.get(id)
        const known = covered.get(id)
        if (known === undefined && ours.some((m) => sameColor(m.color, def?.color))) {
          covered.set(id, flat(deps.fallback?.(modelId, id)))
          continue
        }
        const target = known === undefined ? undefined : uncovered(def, known, ours)
        covered.set(id, target === undefined ? flat(def) : target)
      }
    }
    await model.highlight(ids, paintOf(kind))
    for (const id of ids) a.set(id, kind)
  }

  async function reconcile(): Promise<void> {
    const drawn = await drawnIds()
    const h = hovered
    for (const modelId of new Set([...applied.keys(), ...drawn.keys(), ...(h ? [h.modelId] : [])])) {
      const model = deps.model(modelId)
      if (!model) { applied.delete(modelId); under.delete(modelId); stale.delete(modelId); continue }
      try {
        await deps.settled?.(modelId)
        const look = stale.delete(modelId)
        const have = applied.get(modelId) ?? new Map<number, PaintKind>()
        const sel = drawn.get(modelId)
        const isHover = (id: number): boolean => h?.modelId === modelId && h.id === id
        const gone = [...have.keys()].filter((id) => !sel?.has(id) && !isHover(id))
        const lit = sel ? (look ? [...sel] : [...sel].filter((id) => have.get(id) !== 'select')) : []
        for (let i = 0; i < gone.length; i += batch) {
          await uncover(modelId, model, gone.slice(i, i + batch))
          if (dirty) { if (look) stale.add(modelId); return }
        }
        for (let i = 0; i < lit.length; i += batch) {
          await cover(modelId, model, lit.slice(i, i + batch), 'select', look)
          if (dirty) { if (look) stale.add(modelId); return }
        }
        if (h && isHover(h.id) && !sel?.has(h.id) && (look || have.get(h.id) !== 'hover')) {
          await cover(modelId, model, [h.id], 'hover', look)
        }
        if (applied.get(modelId)?.size === 0) { applied.delete(modelId); under.delete(modelId) }
      } catch (e) {
        // A model closing under us, or a context just lost.
        console.debug('[Viewer] selection paint failed:', e instanceof Error ? e.message : e)
      }
    }
    if (applied.size === 0) ours.length = 0
  }

  function kick(): void {
    dirty = true
    if (running) return
    running = (async () => {
      // Let the callers of the same tick finish: a click selects and hovers at once.
      await Promise.resolve()
      while (dirty) { dirty = false; await reconcile() }
    })().catch((e: unknown) => {
      console.debug('[Viewer] selection paint failed:', e instanceof Error ? e.message : e)
    }).finally(() => { running = null; if (dirty) kick() })
  }

  return {
    select(groups) {
      if (!groups?.size && selected.size === 0) return
      selected = groups ?? new Map()
      kick()
    },
    hover(at) {
      if (at?.modelId === hovered?.modelId && at?.id === hovered?.id) return
      hovered = at
      kick()
    },
    has(modelId, id) {
      if (expanded.of === selected) return expanded.ids.get(modelId)?.has(id) ?? false
      return selected.get(modelId)?.includes(id) ?? false
    },
    touches(modelId, ids) {
      for (const id of applied.get(modelId)?.keys() ?? []) if (ids.has(id)) return true
      return false
    },
    reassert() {
      if (applied.size === 0 && selected.size === 0) return
      for (const modelId of applied.keys()) stale.add(modelId)
      kick()
    },
    forget(modelId) {
      applied.delete(modelId); under.delete(modelId); stale.delete(modelId)
      expanded.ids.delete(modelId)
      if (hovered?.modelId === modelId) hovered = null
      if (selected.has(modelId)) selected = new Map([...selected].filter(([id]) => id !== modelId))
    },
    async idle() { while (running) await running },
  }
}
