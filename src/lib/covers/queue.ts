// ─── One thing at a time ──────────────────────────────────────────────────────
// What a person points at goes first, then what is on the screen, then clips.
// Between one and the next, the page breathes. Pure: `rest` comes from outside.

/** `BIG`: the cover of the page itself, before the small ones of its lists. */
export const ASKED = 0, BIG = 1, SEEN = 2, SOON = 3, LATER = 4
export type Rank = typeof ASKED | typeof BIG | typeof SEEN | typeof SOON | typeof LATER

const holds = new Set<() => boolean>()
/** Work that the person asked for and fills the memory: big covers wait for its end. */
export const holdCovers = (f: () => boolean): void => { holds.add(f) }
export const held = (): boolean => [...holds].some((f) => f())

interface Job { /** It gave its place to one that is waited for: it starts again after it. */ yields?: boolean; key: string; rank: Rank; /** What it costs, in bytes to read: of the same rank, the cheap ones first. */ cost: number; n: number; run: (signal: AbortSignal) => Promise<void>; stop: AbortController; end: () => void; done: Promise<void> }
export interface Turn { /** Resolves when it ran, failed or was taken out. */ done: Promise<void>; /** To a better place; never to a worse one. */ hurry: (r: Rank) => void; /** Out of the queue. What is being made is finished, unless `now`. */ leave: (now?: boolean) => void }

export function createQueue(/** `best`: the first one that waits now, for a long rest to end when a person asks for something. */ rest: (rank: Rank, best: () => Rank | undefined) => Promise<void>): { add: (key: string, rank: Rank, run: Job['run'], cost?: number) => Turn; size: () => number } {
  const waiting = new Map<string, Job>()
  let going: Job | null = null, n = 0, on = false
  const next = (): Job | undefined => { let b: Job | undefined; for (const j of waiting.values()) if (!b || j.rank < b.rank || (j.rank === b.rank && (j.rank === ASKED ? j.n > b.n : j.cost < b.cost || (j.cost === b.cost && j.n < b.n)))) b = j; return b }
  async function work(): Promise<void> {
    if (on) return
    on = true
    try {
      for (let j = next(); j; j = next()) {
        await rest(j.rank, () => next()?.rank)
        // While it rested, somebody may have asked for another one, or this one may have gone.
        const k = next(); if (!k) break
        waiting.delete(k.key); going = k
        try { await k.run(k.stop.signal) } catch { /* whoever asked knows; the others go on */ }
        going = null
        if (k.yields) { k.yields = false; k.stop = new AbortController(); if (!waiting.has(k.key)) { waiting.set(k.key, k); continue } }
        k.end()
      }
    } finally { on = false }
  }
  /** A clip that nobody asked for does not keep a photo waiting. */
  const yieldTo = (r: Rank): void => { if (going && !going.yields && going.rank >= SOON && r <= SEEN) { going.yields = true; going.stop.abort() } }
  return {
    size: () => waiting.size + (going ? 1 : 0),
    add(key, rank, run, cost = 0) {
      let j = waiting.get(key) ?? (going?.key === key ? going : undefined)
      if (!j) { let end = (): void => undefined; const done = new Promise<void>((r) => { end = r }); j = { key, rank, cost, n: n++, run, stop: new AbortController(), end, done }; waiting.set(key, j); yieldTo(rank); void work() } else if (rank < j.rank) { j.rank = rank; j.n = n++ }
      const mine = j
      return { done: mine.done, hurry: (r) => { if (r < mine.rank) { mine.rank = r; mine.n = n++ } }, leave: (now) => { if (waiting.get(key) === mine) { waiting.delete(key); mine.end() } else if (now && going === mine) { mine.yields = false; mine.stop.abort() } } }
    },
  }
}
