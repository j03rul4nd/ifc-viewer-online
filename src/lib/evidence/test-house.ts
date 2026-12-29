// A house of boxes, for the tests: the plan and what each photo sees are known by hand.

import type { ReadFile } from '../workspace/round-clash/read'

export interface Box { g: string; c?: string; /** x, y and z of the project, from corner to corner. */ from: [number, number, number]; to: [number, number, number]; s?: string; z?: number | null }

const FACES = [[0, 1, 3], [0, 3, 2], [4, 7, 5], [4, 6, 7], [0, 5, 1], [0, 4, 5], [2, 3, 7], [2, 7, 6], [0, 2, 6], [0, 6, 4], [1, 7, 3], [1, 5, 7]]
export function houseOf(boxes: readonly Box[]): ReadFile {
  const positions: number[] = [], offsets = [0], origins: number[] = []
  for (const { from: a, to: b } of boxes) {
    // Scene axes: y up, and the y of the project towards -z.
    const o = [a[0], a[2], -a[1]], corner = (k: number): number[] => [(k & 1 ? b[0] : a[0]) - o[0], (k & 4 ? b[2] : a[2]) - o[1], -(k & 2 ? b[1] : a[1]) - o[2]]
    for (const f of FACES) for (const k of f) positions.push(...corner(k))
    offsets.push(positions.length); origins.push(...o)
  }
  return {
    elements: boxes.map((b) => ({ g: b.g, n: b.g, c: b.c ?? 'IFCWALL', t: '', s: b.s ?? 'Ground', z: b.z === undefined ? 0 : b.z, group: -1 })),
    positions: Float32Array.from(positions), offsets: Uint32Array.from(offsets), origins: Float64Array.from(origins), noShape: [],
  }
}

/** 10 by 6 metres, with a wall across at x = 6 that leaves a passage of one metre by the north, and a window in the east. */
export const ROOM: Box[] = [
  { g: 'south', from: [0, 0, 0], to: [10, 0.2, 3] }, { g: 'north', from: [0, 5.8, 0], to: [10, 6, 3] },
  { g: 'west', from: [0, 0.2, 0], to: [0.2, 5.8, 3] }, { g: 'middle', from: [6, 0.2, 0], to: [6.2, 4.8, 3] },
  { g: 'east-1', from: [9.8, 0.2, 0], to: [10, 2, 3] }, { g: 'window', c: 'IFCWINDOW', from: [9.85, 2, 0.8], to: [9.9, 4, 2.2] }, { g: 'east-2', from: [9.8, 4, 0], to: [10, 5.8, 3] },
  { g: 'slab', c: 'IFCSLAB', from: [0, 0, -0.3], to: [10, 6, 0] },
  { g: 'neighbour', from: [14, 0, 0], to: [14.2, 6, 3] },
]
