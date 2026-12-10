// Collects element ids across several class queries, keeping each id once.
// web-ifc can return the same entity for a class and its subtype (e.g.
// IfcBeam / IfcBeamStandardCase), which made per-element rules emit twice.
export function uniqueIdsAcrossTypes<T>(
  typeIds: readonly T[],
  idsFor: (typeId: T) => Iterable<number>,
): Array<{ typeId: T; id: number }> {
  const seen = new Set<number>()
  const out: Array<{ typeId: T; id: number }> = []
  for (const typeId of typeIds) {
    for (const id of idsFor(typeId)) {
      if (seen.has(id)) continue
      seen.add(id)
      out.push({ typeId, id })
    }
  }
  return out
}
