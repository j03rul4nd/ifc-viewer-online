// ─── Some of the models of a project, by their name ───────────────────────────
// "Structure and Installations, 2 of 5 models". A model is its chain (streamOf):
// a group holds for the next version too. By discipline and by building they are
// worked out each time; the ones made by hand are kept with the project (./store).
// It knows nothing of who asks: the days, comparing, the rules, the issues. Pure.

export interface ModelOf {
  stream: string
  /** As the project calls it. */
  name: string
  /** What it is of, as a code ('S', 'M'); '' when nobody knows. And how it is said. */
  trade: string; tradeName: string
  /** The building or part it is of; '' when the project does not say. */
  place: string
}
/** Kept: one row of the project for each one. */
export interface GroupSaid { name: string; streams: string[]; /** It was taken away: saying it again brings it back. */ gone: boolean }
export interface ModelGroup { id: string; by: 'discipline' | 'place' | 'hand'; name: string; /** The ones that are here now, in the order of the models. */ streams: string[]; /** Of one made by hand: models that the project does not have now. */ lost: number }

/** One that has a single model, or all of them, says nothing that its models do not say; by hand it is kept as somebody made it. */
export function groupsOf(models: readonly ModelOf[], hand: ReadonlyArray<{ id: string } & Partial<GroupSaid>> = []): ModelGroup[] {
  const by = (kind: 'discipline' | 'place', key: (m: ModelOf) => string, name: (m: ModelOf) => string): ModelGroup[] => {
    const m = new Map<string, ModelOf[]>(); for (const x of models) { const k = key(x); if (k) { const l = m.get(k); if (l) l.push(x); else m.set(k, [x]) } }
    return [...m].filter(([, l]) => l.length > 1 && l.length < models.length).map(([k, l]) => ({ id: `${kind}:${k}`, by: kind, name: name(l[0]), streams: l.map((x) => x.stream), lost: 0 }))
  }
  const has = new Set(models.map((m) => m.stream))
  return [
    ...hand.flatMap((g): ModelGroup[] => { if (g.gone || !g.name || !g.streams?.length) return []; const here = models.flatMap((m) => (g.streams!.includes(m.stream) ? [m.stream] : [])); return [{ id: g.id, by: 'hand', name: g.name, streams: here, lost: g.streams.filter((s) => !has.has(s)).length }] }),
    ...by('discipline', (m) => m.trade, (m) => m.tradeName || m.trade), ...by('place', (m) => m.place, (m) => m.place),
  ]
}

const alike = (a: readonly string[], b: ReadonlySet<string>): boolean => a.length === b.size && a.every((x) => b.has(x))
export type Chosen = { is: 'all' | 'none' } | { is: 'group'; group: ModelGroup } | { is: 'some'; models: ModelOf[] }
/** How what is chosen is called: all of them, a group that has just those, or one by one. */
export function chosenOf(models: readonly ModelOf[], groups: readonly ModelGroup[], on: ReadonlySet<string>): Chosen {
  const l = models.filter((m) => on.has(m.stream)); if (!l.length) return { is: 'none' }
  if (l.length === models.length) return { is: 'all' }
  const set = new Set(l.map((m) => m.stream)), g = groups.find((x) => alike(x.streams, set))
  return g ? { is: 'group', group: g } : { is: 'some', models: l }
}
/** Pressing a group leaves it alone; again, the ones that there were come back. */
export function pressGroup(g: Pick<ModelGroup, 'streams'>, on: ReadonlySet<string>, before: ReadonlySet<string> | null, models: readonly ModelOf[]): { on: Set<string>; before: Set<string> | null } {
  if (!alike(g.streams, on)) return { on: new Set(g.streams), before: new Set(on) }
  const back = before && [...before].filter((s) => models.some((m) => m.stream === s))
  return { on: new Set(back?.length && !alike(back, on) ? back : models.map((m) => m.stream)), before: null }
}
/** A name that nobody has yet, whatever its capitals. */
export const freeName = (groups: readonly ModelGroup[], name: string, but?: string): boolean => !!name.trim() && !groups.some((g) => g.id !== but && g.name.trim().toLowerCase() === name.trim().toLowerCase())
