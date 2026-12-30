// One clip at a time in the whole page: the one that starts stops the other.

let now: (() => void) | null = null
export function take(stop: () => void): () => void { if (now !== stop) { now?.(); now = stop } return () => { if (now === stop) now = null } }
export const still = (): boolean => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches } catch { return true } }
/** A finger has no "over": there, the one in the middle of the screen plays. */
export const noHover = (): boolean => { try { return !matchMedia('(any-hover: hover)').matches } catch { return false } }
