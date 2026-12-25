// ─── scene-rails ──────────────────────────────────────────────────────────────
// Rails whose height a scene knows: a model of an underground station says where
// its tracks are, and the map, which has no depths, only guesses. `view.rails`
// in a scene, `?rails=` in a link.
//
// PURE.

export interface SceneRails {
  /** Mapped OpenStreetMap ways, `w123`. */
  ways: string[]
  /** Top of the rails, scene metres (Y up), like the camera and the section. */
  y: number
  /** Length of one car, metres. Left out, 20; a small-profile metro has shorter, narrower ones. */
  carM?: number
}

const WAY = /^w\d{1,15}$/
const MAX_WAYS = 60

/** One entry, or null when it names no way or no height. */
export function cleanRails(v: unknown): SceneRails | null {
  if (!v || typeof v !== 'object') return null
  const o = v as Record<string, unknown>
  const ways = Array.isArray(o.ways) ? o.ways.filter((w): w is string => typeof w === 'string' && WAY.test(w)).slice(0, MAX_WAYS) : []
  if (ways.length === 0 || typeof o.y !== 'number' || !Number.isFinite(o.y)) return null
  return { ways, y: o.y, ...(typeof o.carM === 'number' && o.carM >= 8 && o.carM <= 30 ? { carM: o.carM } : {}) }
}

/** `-15.8,16.6,w1,w2;…`: height, car length (0 when not given), ways. */
export const railsToParam = (rails: ReadonlyArray<SceneRails>): string =>
  rails.map((r) => [+r.y.toFixed(3), r.carM ?? 0, ...r.ways].join(',')).join(';')

export function parseRails(v: string | null): SceneRails[] {
  return (v ?? '').split(';').slice(0, 20).flatMap((part) => {
    const [y, carM, ...ways] = part.split(',').map((x) => x.trim())
    const r = y ? cleanRails({ y: Number(y), carM: Number(carM), ways }) : null
    return r ? [r] : []
  })
}
