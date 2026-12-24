// ─── Short marks ─────────────────────────────────────────────────────────────
// What a link and an answer say instead of a long id, so that they stay short.
// Not a secret and not a signature: two of them could be the same by chance, so
// they only choose among what is already in this browser.

/** FNV-1a, 32 bits, 7 characters. */
export function mark(s: string): string {
  let h = 0x811c9dc5
  for (const b of new TextEncoder().encode(s)) h = Math.imul(h ^ b, 0x01000193) >>> 0
  return h.toString(36).padStart(7, '0')
}
export const isMark = (v: unknown): v is string => typeof v === 'string' && /^[0-9a-z]{7}$/.test(v)
/** Of an issue: its number goes beside it, so fewer characters are enough. */
export const issueMark = (guid: string): string => mark(guid).slice(-5)
