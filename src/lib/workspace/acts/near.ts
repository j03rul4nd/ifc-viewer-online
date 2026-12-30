// How alike two words are, for who types with mistakes. Nothing else is read
// with it: the search of the workspace has it from the first moment.

/** How many letters are different, up to `most`. */
export function apart(a: string, b: string, most = 2): number {
  if (Math.abs(a.length - b.length) > most) return most + 1
  let was = Array.from({ length: b.length + 1 }, (_, k) => k), older: number[] = []
  for (let i = 1; i <= a.length; i++) {
    const now = [i]
    for (let j = 1; j <= b.length; j++) {
      now[j] = Math.min(was[j] + 1, now[j - 1] + 1, was[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
      // Two letters the other way round are one mistake.
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) now[j] = Math.min(now[j], older[j - 2] + 1)
    }
    if (Math.min(...now) > most) return most + 1
    older = was; was = now
  }
  return was[b.length]
}
/** A mistake of typing: one letter in a word of four, two in a long one. */
export const almost = (a: string, b: string): boolean => a === b || (Math.min(a.length, b.length) >= 4 && a[0] === b[0] && apart(a, b, Math.min(a.length, b.length) >= 8 ? 2 : 1) <= (Math.min(a.length, b.length) >= 8 ? 2 : 1))
