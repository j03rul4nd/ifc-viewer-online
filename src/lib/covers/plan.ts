// ─── Who gets a photo, a clip or nothing ──────────────────────────────────────
// A cover is worth a few seconds of a computer with nothing to do, and never a
// phone that stops. Pure: the numbers are in docs/COVERS.md.

const MB = 1024 * 1024
export const FULL_MB = 60, MOST_MB = 150, SMALL_MB = 40

export interface Machine {
  /** GB, as the browser says them (never more than 8). Not all of them say it. */
  memory?: number
  /** Only a finger: a phone or a tablet. */
  touch?: boolean
  /** No graphics card behind the canvas. */
  slow?: boolean
  /** The person asked for less data or less battery. */
  saving?: boolean
}
export interface Allowed { photo: boolean; clip: 'soon' | 'later' | 'never' }

export function allowed(bytes: number, m: Machine): Allowed {
  const small = m.slow || (m.memory !== undefined ? m.memory <= 4 : !!m.touch)
  if (!(bytes > 0)) return { photo: false, clip: 'never' }
  if (small) return { photo: bytes <= SMALL_MB * MB, clip: 'never' }
  return { photo: bytes <= MOST_MB * MB, clip: m.saving ? 'never' : bytes <= FULL_MB * MB ? 'soon' : bytes <= MOST_MB * MB ? 'later' : 'never' }
}

/**
 * Of a project with many files, the ones that fit in one picture. What is seen
 * from the street goes first, and what is inside the walls after it.
 */
export function together<T extends { bytes: number; services: boolean }>(files: readonly T[], room: number): { in: T[]; out: T[] } {
  const order = files.map((f, i) => ({ f, i })).sort((a, b) => Number(a.f.services) - Number(b.f.services) || a.f.bytes - b.f.bytes || a.i - b.i), take = new Set<T>()
  let sum = 0
  for (const { f } of order) if (sum + f.bytes <= room) { sum += f.bytes; take.add(f) }
  return { in: files.filter((f) => take.has(f)), out: files.filter((f) => !take.has(f)) }
}
