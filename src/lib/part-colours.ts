// The colour of each PIECE of a fragments model. An item can be made of several (a frame and
// its glass), and `getItemsMaterialDefinition` only says which colours an item has, not which
// piece wears which. Each piece names its sample, and the sample its material.

export interface PartColour { /** sRGB, 0 to 255; `a` is the opacity. */ r: number; g: number; b: number; a: number }

interface Source {
  getSamples?(ids?: Iterable<number>): Promise<Map<number, { material: number }>>
  getMaterials?(ids?: Iterable<number>): Promise<Map<number, PartColour>>
}

/** How to look a piece up; null for a library or a file that cannot say. */
export async function partColours(model: unknown): Promise<((part: { sampleId?: number }) => PartColour | null) | null> {
  const m = model as Source
  if (!m.getSamples || !m.getMaterials) return null
  try {
    const [samples, materials] = await Promise.all([m.getSamples(), m.getMaterials()])
    if (samples.size === 0 || materials.size === 0) return null
    return ({ sampleId }) => (sampleId === undefined ? null : materials.get(samples.get(sampleId)?.material ?? -1) ?? null)
  } catch { return null }
}
