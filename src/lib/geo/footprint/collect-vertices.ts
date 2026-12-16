/**
 * Ground-projected triangles from the loaded meshes, for project-footprint.ts.
 *
 * Library-agnostic on purpose: the caller adapts its fragments meshes to
 * `FootprintMeshSource` (positions, optional index, world matrix, IFC class),
 * so this stays pure and runs in a worker. It walks the meshes twice, one mesh
 * at a time — the first pass finds the lowest structural vertex, the second
 * emits only triangles that reach within `bandM` of it — so nothing is ever
 * copied whole: the output is 6 floats per kept triangle, and above
 * `maxVertices` triangles are strided down so a city-block model cannot blow the
 * iOS memory budget.
 */

export interface FootprintMeshSource {
  /** Upper-case IFC class, e.g. 'IFCSLAB'. Missing = unknown. */
  ifcClass?: string
  /** xyz triples, local to the mesh. */
  positions: ArrayLike<number>
  index?: ArrayLike<number> | null
  /** Column-major 4x4 local→world (three.js `matrixWorld.elements`). Missing = identity. */
  matrixWorld?: ArrayLike<number>
}

export interface CollectOptions {
  /** Classes that define the plan. */
  classes?: ReadonlyArray<string>
  /** Height band above the lowest structural vertex, metres (world Y up). */
  bandM?: number
  /** Above this many triangle vertices, stride the triangles down to it. */
  maxVertices?: number
}

export const FOOTPRINT_CLASSES = ['IFCSLAB', 'IFCWALL', 'IFCWALLSTANDARDCASE', 'IFCCOLUMN', 'IFCFOOTING']

function worldY(m: ArrayLike<number> | undefined, x: number, y: number, z: number): number {
  return m ? m[1] * x + m[5] * y + m[9] * z + m[13] : y
}

function triCount(mesh: FootprintMeshSource): number {
  return mesh.index ? Math.floor(mesh.index.length / 3) : Math.floor(mesh.positions.length / 9)
}

/**
 * `meshes` is called twice and must yield the same sequence each time (a
 * generator over the scene is fine; no array of copies is needed).
 */
export function collectFootprintTriangles(
  meshes: () => Iterable<FootprintMeshSource>,
  options: CollectOptions = {},
): Float32Array {
  const classes = new Set((options.classes ?? FOOTPRINT_CLASSES).map((c) => c.toUpperCase()))
  const bandM = options.bandM ?? 1.5
  const maxVertices = options.maxVertices ?? 2_000_000

  // Pass 1: lowest structural vertex, and how many triangles qualify.
  let minY = Infinity
  let structural = false
  for (const mesh of meshes()) {
    if (!mesh.ifcClass || !classes.has(mesh.ifcClass.toUpperCase())) continue
    structural = true
    const p = mesh.positions
    for (let i = 0; i + 2 < p.length; i += 3) {
      const y = worldY(mesh.matrixWorld, p[i], p[i + 1], p[i + 2])
      if (y < minY) minY = y
    }
  }
  const useAll = !structural || !Number.isFinite(minY)
  const ceiling = useAll ? Infinity : minY + bandM
  const accept = (mesh: FootprintMeshSource): boolean =>
    useAll || (!!mesh.ifcClass && classes.has(mesh.ifcClass.toUpperCase()))

  let total = 0
  for (const mesh of meshes()) if (accept(mesh)) total += triCount(mesh)
  const stride = total * 3 > maxVertices ? Math.ceil((total * 3) / maxVertices) : 1

  let out = new Float32Array(Math.min(Math.ceil(total / stride), 1 << 16) * 6 || 6)
  let len = 0
  let seen = 0
  const v = [0, 0, 0, 0, 0, 0, 0, 0, 0]
  for (const mesh of meshes()) {
    if (!accept(mesh)) continue
    const p = mesh.positions
    const idx = mesh.index
    const m = mesh.matrixWorld
    const count = triCount(mesh)
    for (let t = 0; t < count; t++) {
      if (seen++ % stride !== 0) continue
      let low = Infinity
      for (let k = 0; k < 3; k++) {
        const vi = idx ? idx[t * 3 + k] : t * 3 + k
        const x = p[vi * 3], y = p[vi * 3 + 1], z = p[vi * 3 + 2]
        if (m) {
          v[k * 3] = m[0] * x + m[4] * y + m[8] * z + m[12]
          v[k * 3 + 1] = m[1] * x + m[5] * y + m[9] * z + m[13]
          v[k * 3 + 2] = m[2] * x + m[6] * y + m[10] * z + m[14]
        } else {
          v[k * 3] = x; v[k * 3 + 1] = y; v[k * 3 + 2] = z
        }
        if (v[k * 3 + 1] < low) low = v[k * 3 + 1]
      }
      if (low > ceiling) continue
      if (len + 6 > out.length) {
        const grown = new Float32Array(out.length * 2)
        grown.set(out)
        out = grown
      }
      out[len++] = v[0]; out[len++] = v[2]
      out[len++] = v[3]; out[len++] = v[5]
      out[len++] = v[6]; out[len++] = v[8]
    }
  }
  return out.subarray(0, len)
}
