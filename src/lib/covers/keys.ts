// ─── The name of each picture ─────────────────────────────────────────────────
// The same file twice is one picture; another version of it is another one. Pure.

/** Goes up when the drawing changes: the ones made before are made again. */
export const COVER_LOOK = 10

/** The hour of the day of a project, from its id: the same one for ever. */
export const hourOf = (id: string): 0 | 1 | 2 | 3 => { let n = 7; for (let i = 0; i < id.length; i++) n = (n * 31 + id.charCodeAt(i)) % 9973; return (n % 4) as 0 | 1 | 2 | 3 }

/** 53 bits of a text, in 11 letters: enough to tell apart the pictures of one computer. */
export function short(s: string): string {
  let a = 0xdeadbeef, b = 0x41c6ce57
  for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = Math.imul(a ^ c, 2654435761); b = Math.imul(b ^ c, 1597334677) }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909); b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909)
  return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36)
}

export interface KeyParts { kind: string; /** SHA-256 of each file, in the order they are drawn. */ prints: readonly string[]; /** What is painted, cut or moved. */ focus?: string; theme: string; /** The view that a person chose. */ view?: string }
export const keyOf = (p: KeyParts): string => [COVER_LOOK, p.kind, p.prints.length > 2 ? short(p.prints.join()) + `x${p.prints.length}` : p.prints.join('+'), p.focus ? short(p.focus) : '', p.theme, p.view ? short(p.view) : ''].join('|')
export const lookOfKey = (key: string): number => Number(key.split('|')[0])
