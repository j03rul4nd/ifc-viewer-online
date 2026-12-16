// Loads the precomputed Wukang Mansion prisms (scripts/iso/data/wukang-prisms.json,
// written by extract-wukang.mjs) as metres, with element class and storey.
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import type { Vec2 } from './iso-render'

export interface Element {
  id: number
  cls: string
  storey: number
  z0: number
  z1: number
  pts: Vec2[]
  cx: number
  cy: number
}

export interface Model { storeys: { name: string; elev: number }[]; els: Element[] }

let cached: Model | null = null

export function loadWukang(): Model {
  if (cached) return cached
  const here = dirname(fileURLToPath(import.meta.url))
  const raw = JSON.parse(readFileSync(join(here, 'data', 'wukang-prisms.json'), 'utf8')) as {
    storeys: { name: string; elev: number }[]
    els: (string | number)[][]
  }
  const els = raw.els.map((e, id) => {
    const nums = e.slice(4) as number[]
    const pts: Vec2[] = []
    for (let i = 0; i < nums.length; i += 2) pts.push([nums[i] / 100, nums[i + 1] / 100])
    const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length
    const cy = pts.reduce((s, p) => s + p[1], 0) / pts.length
    return { id, cls: e[0] as string, storey: e[1] as number, z0: (e[2] as number) / 100, z1: (e[3] as number) / 100, pts, cx, cy }
  })
  cached = { storeys: raw.storeys, els }
  return cached
}
