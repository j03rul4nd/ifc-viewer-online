// ─── The lines of an IFC, one after another ──────────────────────────────────
// A piece of the file at a time: it is never whole in memory, and it is gone
// through once. Only what is asked for becomes text; the rest (points, faces,
// nine lines of ten) is skipped as bytes.

/** Up to `size` bytes from `at`; none at the end. */
export type Read = (at: number, size: number) => Uint8Array | Promise<Uint8Array>
export const PIECE = 8 * 1024 * 1024
/** One line longer than this is not of a program that works: it stops being looked for its end. */
const LONGEST = 64 * 1024 * 1024

const HASH = 0x23, QUOTE = 0x27, OPEN = 0x28, SEMI = 0x3b, SLASH = 0x2f, STAR = 0x2a
const latin = new TextDecoder('latin1')
export const textOf = (b: Uint8Array): string => latin.decode(b)

/** Where the statement that starts at `i` ends (its `;`), or -1 when it is not all here. */
function endOf(b: Uint8Array, i: number, n: number): number {
  let q = false
  for (; i < n; i++) {
    const c = b[i]
    if (c === QUOTE) q = !q
    else if (q) continue
    else if (c === SEMI) return i
    else if (c === SLASH && b[i + 1] === STAR) { let k = i + 2; while (k < n && !(b[k] === STAR && b[k + 1] === SLASH)) k++; if (k >= n) return -1; i = k + 1 }
  }
  return -1
}

/**
 * Calls `on` with each line `#id=KIND(args)`. `want` is asked once for each kind of line, with the first byte of its arguments: false, and none of its lines is given.
 * The arguments come as bytes that are only good during the call.
 */
export async function eachLine(read: Read, size: number, want: (kind: string, first: number) => boolean, on: (id: number, kind: string, args: Uint8Array) => void, told?: (share: number) => void): Promise<void> {
  const kinds = new Map<number, Array<{ name: string; bytes: Uint8Array; take: boolean }>>()
  let rest = new Uint8Array(0), at = 0
  const kindAt = (b: Uint8Array, from: number, to: number, first: number): { name: string; take: boolean } => {
    let h = to - from; for (let i = from; i < to; i++) h = (h * 31 + (b[i] & 0xdf)) | 0
    let l = kinds.get(h); if (!l) kinds.set(h, l = [])
    for (const k of l) { let same = k.bytes.length === to - from; for (let i = 0; same && i < k.bytes.length; i++) same = (k.bytes[i] & 0xdf) === (b[from + i] & 0xdf); if (same) return k }
    const bytes = b.slice(from, to), name = textOf(bytes).toUpperCase(), k = { name, bytes, take: want(name, first) }
    l.push(k); return k
  }
  while (at < size) {
    const more = await read(at, PIECE); if (!more.length) break
    at += more.length
    let b: Uint8Array = more
    if (rest.length) { b = new Uint8Array(rest.length + more.length); b.set(rest); b.set(more, rest.length) }
    let i = 0; const n = b.length
    for (;;) {
      const end = endOf(b, i, n)
      if (end < 0) break
      let k = i; while (k < end && b[k] <= 32) k++
      // A comment before the line.
      while (b[k] === SLASH && b[k + 1] === STAR) { k += 2; while (k < end && !(b[k] === STAR && b[k + 1] === SLASH)) k++; k += 2; while (k < end && b[k] <= 32) k++ }
      if (b[k] === HASH) {
        let id = 0; k++
        while (b[k] >= 48 && b[k] <= 57) id = id * 10 + b[k++] - 48
        while (k < end && (b[k] <= 32 || b[k] === 0x3d)) k++
        const from = k; while (k < end && b[k] !== OPEN && b[k] > 32) k++
        const to = k; while (k < end && b[k] !== OPEN) k++
        while (b[k + 1] <= 32) k++
        if (k < end && to > from) { const kind = kindAt(b, from, to, b[k + 1]); if (kind.take) { let z = end - 1; while (z > k && b[z] !== 0x29) z--; on(id, kind.name, b.subarray(k + 1, z)) } }
      }
      i = end + 1
    }
    rest = b.slice(i); if (rest.length > LONGEST) rest = new Uint8Array(0)
    told?.(Math.min(1, at / size))
  }
}

/** Some programs write other alphabets as they are, in UTF-8, and not as the norm says. */
export function plainText(raw: string): string {
  if (!/[\u0080-\u00ff]/.test(raw)) return raw
  try { return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(raw, (c) => c.charCodeAt(0))) } catch { return raw }
}
export const refOf = (a: string | undefined): number => (a && a.charCodeAt(0) === HASH ? Number(a.slice(1)) || 0 : 0)
export const refsOf = (a: string | undefined): number[] => (a ? (a.match(/#\d+/g) ?? []).map((x) => Number(x.slice(1))) : [])
/** `.PLANNED.` → `PLANNED`; nothing said → ''. */
export const wordOf = (a: string | undefined): string => (a && a.startsWith('.') ? a.slice(1, -1).toUpperCase() : '')
