// How what was let go comes to rest: from where it is, with the speed it had.

/** Speed is kept and dies out: never more than a small step beyond its place. */
export function settle(from: number, speed: number, t: number, w = 26): number { const v = Math.max(-1600, Math.min(1600, speed)); return (from + (v + w * from) * t) * Math.exp(-w * t) }
