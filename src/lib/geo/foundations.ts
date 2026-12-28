// ─── foundations ──────────────────────────────────────────────────────────────
// What of a model is only there to hold it: piles, footings, pile caps. A bridge
// on twenty metres of piles is no more under the ground than a house on its
// footings, yet its box is, and by its box it was taken for a station: outlined on
// the street, with the tunnels of the map drawn round it and a light for its rooms.
//
// So its depth is counted from its lowest part that is not there to hold it up. A
// column or a pier may go down to its footing in the ground as well; a room that is
// down there has a floor or a wall under it, and so has a tunnel or a basement:
// those count as they did.
//
// PURE.

/** What only holds, by its class. IfcSlab stays out: a raft is the floor of a basement as well. */
export const FOUNDATION = /^IFC(PILE|FOOTING|DEEPFOUNDATION|CAISSONFOUNDATION|COLUMN|COLUMNSTANDARDCASE|BEARING)$/i
/** Parts of a works that hold it as a whole (IFC 4.3), whatever their pieces are. */
const WORKS_PART = /^IFCBRIDGEPART$/i
const HOLDS = /^(FOUNDATION|SUBSTRUCTURE|PIER|PIER_SEGMENT|ABUTMENT)$/i

export interface WorksSource {
  getItemsOfCategories(categories: RegExp[]): Promise<Record<string, number[]>>
  getItemsData?(ids: number[], config?: unknown): Promise<unknown[]>
  getRelations?(ids: number[]): Promise<Map<number, { data: Record<string, number[] | undefined> }>>
}

/** What stands in the piers, abutments and foundations of a bridge. Costs one question, and none more for a file without such parts. */
export async function foundationItems(model: WorksSource): Promise<Set<number>> {
  const out = new Set<number>()
  try {
    const parts = Object.values(await model.getItemsOfCategories([WORKS_PART])).flat()
    if (parts.length === 0 || !model.getItemsData || !model.getRelations) return out
    const read = await model.getItemsData(parts, { attributesDefault: false, attributes: ['PredefinedType'] }) as Array<{ PredefinedType?: { value?: unknown } } | undefined>
    let next = parts.filter((_, i) => HOLDS.test(String(read[i]?.PredefinedType?.value ?? '')))
    while (next.length > 0) {
      const inside = new Set<number>()
      for (const { data } of (await model.getRelations(next)).values()) for (const k of ['ContainsElements', 'IsDecomposedBy']) for (const id of data[k] ?? []) if (!out.has(id)) inside.add(id)
      for (const id of inside) out.add(id)
      next = [...inside]
    }
  } catch { /* its classes are left to say it */ }
  return out
}

/** How far the foundations of a model go under the rest of it. Fed with every part as it is read, in world metres. */
export class FoundationDepth {
  private low = Infinity
  private body = Infinity
  private cut = false

  constructor(private readonly items: ReadonlySet<number> = new Set()) {}

  add(ifcClass: string, localId: number, positions: ArrayLike<number>, m: ArrayLike<number>): void {
    let y = Infinity
    for (let i = 0; i + 2 < positions.length; i += 3) y = Math.min(y, m[1] * positions[i] + m[5] * positions[i + 1] + m[9] * positions[i + 2] + m[13])
    this.low = Math.min(this.low, y)
    if (!FOUNDATION.test(ifcClass) && !this.items.has(localId)) this.body = Math.min(this.body, y)
  }

  /** Not all of it was read: what is missing could be its basement. */
  incomplete(): void { this.cut = true }

  /** Metres from its lowest point up to its lowest part that is not foundation. 0 for a file of foundations alone: those are under the ground. */
  get liftM(): number {
    return this.cut || !Number.isFinite(this.body) ? 0 : Math.max(0, this.body - this.low)
  }
}
