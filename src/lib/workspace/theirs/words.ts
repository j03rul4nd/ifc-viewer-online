// ─── The words of a company ──────────────────────────────────────────────────
// The one place a sentence of ours goes through before its values are put in
// (docs/YOURS.md): what people wrote is never here, so it cannot be changed. With
// no words of theirs it gives back what it was given, and brings nothing.

type Turn = (lang: string, key: string, said: string) => string
let turn: Turn | null = null
let at = 0
const subs = new Set<() => void>()

/** `key`: the sentence in English. `said`: the same in `lang`, with its values still to be put in. */
export const own = (lang: string, key: string, said: string): string => (turn ? turn(lang.slice(0, 2), key, said) : said)
export const setTurn = (t: Turn | null): void => { if (t === turn) return; turn = t; at++; subs.forEach((f) => f()) }
export const hasTurn = (): boolean => turn !== null
/** It changes when the words do. */
export const wordsTurn = (): number => at
export const onWords = (f: () => void): (() => void) => { subs.add(f); return () => { subs.delete(f) } }
/** The same said with our words: the search finds a thing by both. */
export function asOurs<T>(f: () => T): T { const had = turn; turn = null; try { return f() } finally { turn = had } }
