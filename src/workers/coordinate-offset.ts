// web-ifc GetFlatMesh returns Y-up (three.js) coordinates: IFC X -> X,
// IFC Z (elevation) -> Y, IFC Y (northing) -> -Z. Map back to plan axes.
export interface PlanOffset { east: number; north: number }

export function planOffsetFromMeshCentre(cx: number, _cy: number, cz: number): PlanOffset {
  return { east: cx, north: cz === 0 ? 0 : -cz }
}

export function formatOffsetKm(v: number): string {
  return `${(v / 1000).toFixed(1)} km`
}
