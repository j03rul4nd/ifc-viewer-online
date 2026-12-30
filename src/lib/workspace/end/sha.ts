// ─── SHA-256 a piece at a time ───────────────────────────────────────────────
// The one of the browser wants the whole file in memory, and a model can be of
// hundreds of MB. FIPS 180-4; checked against another one in parts.test.ts.

const K = new Uint32Array(64), START = new Uint32Array(8)
{ // The first bits of the roots of the first primes, as the norm defines them.
  const part = (x: number): number => ((x - Math.floor(x)) * 0x100000000) >>> 0
  for (let n = 2, i = 0; i < 64; n++) { let prime = true; for (let d = 2; d * d <= n; d++) if (n % d === 0) { prime = false; break } if (!prime) continue; if (i < 8) START[i] = part(Math.sqrt(n)); K[i++] = part(Math.cbrt(n)) }
}

export class Sha256 {
  private h = START.slice()
  private w = new Uint32Array(64)
  private rest = new Uint8Array(64)
  private n = 0
  private size = 0

  add(b: Uint8Array): this {
    this.size += b.length; let i = 0
    if (this.n) { i = Math.min(64 - this.n, b.length); this.rest.set(b.subarray(0, i), this.n); this.n += i; if (this.n < 64) return this; this.block(this.rest, 0); this.n = 0 }
    for (; i + 64 <= b.length; i += 64) this.block(b, i)
    this.rest.set(b.subarray(i)); this.n = b.length - i
    return this
  }
  /** At the end, once. */
  hex(): string {
    const bits = this.size * 8, tail = new Uint8Array(this.n < 56 ? 64 - this.n : 128 - this.n), v = new DataView(tail.buffer)
    tail[0] = 0x80; v.setUint32(tail.length - 8, Math.floor(bits / 0x100000000)); v.setUint32(tail.length - 4, bits >>> 0); this.add(tail)
    return Array.from(this.h, (x) => x.toString(16).padStart(8, '0')).join('')
  }
  private block(b: Uint8Array, at: number): void {
    const w = this.w, s = this.h
    for (let i = 0; i < 16; i++, at += 4) w[i] = (b[at] << 24) | (b[at + 1] << 16) | (b[at + 2] << 8) | b[at + 3]
    for (let i = 16; i < 64; i++) { const x = w[i - 15], y = w[i - 2]; w[i] = w[i - 16] + w[i - 7] + (((x >>> 7) | (x << 25)) ^ ((x >>> 18) | (x << 14)) ^ (x >>> 3)) + (((y >>> 17) | (y << 15)) ^ ((y >>> 19) | (y << 13)) ^ (y >>> 10)) }
    let a = s[0], c1 = s[1], c = s[2], d = s[3], e = s[4], f = s[5], g = s[6], h = s[7]
    for (let i = 0; i < 64; i++) {
      const t = (h + (((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7))) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0, u = ((((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10))) + ((a & c1) ^ (a & c) ^ (c1 & c))) | 0
      h = g; g = f; f = e; e = (d + t) | 0; d = c; c = c1; c1 = a; a = (t + u) | 0
    }
    s[0] += a; s[1] += c1; s[2] += c; s[3] += d; s[4] += e; s[5] += f; s[6] += g; s[7] += h
  }
}
