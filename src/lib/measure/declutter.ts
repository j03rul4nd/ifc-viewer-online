// ─── declutter ────────────────────────────────────────────────────────────────
// Which value tags to show when there are more than the screen can hold. Tags
// over other tags cannot be read and each one costs the page work on every
// frame, so the ones that matter most keep their place and the rest wait until
// the view is close enough. Pure: boxes in, a verdict per box out.

export interface TagBox {
  /** Centre, in pixels. Null: off screen, nothing to decide. */
  at: { x: number; y: number } | null
  w: number
  h: number
  /** Higher wins. */
  rank: number
  /** Shown until now: it keeps its place against an equal, so tags do not flicker as the view turns. */
  shown: boolean
}

const CELL = 64
/** Tags may touch at the edges by this much and still be read. */
const SLACK = 3

/** True for each tag that stays. */
export function declutter(tags: readonly TagBox[]): boolean[] {
  const keep = new Array<boolean>(tags.length).fill(false)
  const order = tags.map((_, i) => i).sort((a, b) => tags[b].rank - tags[a].rank || Number(tags[b].shown) - Number(tags[a].shown) || a - b)
  const grid = new Map<string, number[]>()
  for (const i of order) {
    const t = tags[i]
    if (!t.at) continue
    const x0 = t.at.x - t.w / 2 + SLACK, x1 = t.at.x + t.w / 2 - SLACK
    const y0 = t.at.y - t.h / 2 + SLACK, y1 = t.at.y + t.h / 2 - SLACK
    const cells: string[] = []
    for (let cx = Math.floor(x0 / CELL); cx <= Math.floor(x1 / CELL); cx++) for (let cy = Math.floor(y0 / CELL); cy <= Math.floor(y1 / CELL); cy++) cells.push(`${cx},${cy}`)
    const hit = cells.some((c) => grid.get(c)?.some((j) => {
      const o = tags[j]
      return x0 < o.at!.x + o.w / 2 - SLACK && x1 > o.at!.x - o.w / 2 + SLACK && y0 < o.at!.y + o.h / 2 - SLACK && y1 > o.at!.y - o.h / 2 + SLACK
    }))
    if (hit) continue
    keep[i] = true
    for (const c of cells) { const list = grid.get(c); if (list) list.push(i); else grid.set(c, [i]) }
  }
  return keep
}

/** Near enough to a tag's size without asking the page to lay itself out. */
export function tagSize(text: string): { w: number; h: number } {
  const lines = text.split('\n')
  return { w: Math.max(...lines.map((l) => l.length)) * 6.6 + 30, h: lines.length * 15 + 8 }
}
