// Only for the tests. Node 22.15 inside jsdom gets three things wrong that every
// browser and later Node get right; each one is mended only where it is wrong.

// 1. `crypto.subtle.digest` refuses an ArrayBuffer made inside jsdom.
const subtle = globalThis.crypto?.subtle
if (subtle && !(await subtle.digest('SHA-256', new ArrayBuffer(1)).then(() => true, () => false))) {
  const real = subtle.digest.bind(subtle)
  Object.defineProperty(subtle, 'digest', {
    configurable: true, writable: true,
    value: (a: AlgorithmIdentifier, d: BufferSource) => real(a, d instanceof ArrayBuffer ? new Uint8Array(d) : d),
  })
}

// 2. What `TextEncoder` gives is not a `Uint8Array` of the page, and fflate takes it for a folder.
if (!(new TextEncoder().encode('') instanceof Uint8Array)) {
  const Real = TextEncoder
  globalThis.TextEncoder = class extends Real { encode(s?: string) { return new Uint8Array(super.encode(s)) } } as typeof TextEncoder
}

// 3. Windows-1252 is read as Latin-1: the euro sign and the curly quotes are lost.
if (new TextDecoder('windows-1252').decode(new Uint8Array([0x80])) !== '€') {
  const Real = TextDecoder, HIGH = '€\x81‚ƒ„…†‡ˆ‰Š‹Œ\x8dŽ\x8f\x90‘’“”•–—˜™š›œ\x9džŸ'
  globalThis.TextDecoder = class extends Real {
    decode(...a: Parameters<TextDecoder['decode']>) {
      const t = super.decode(...a)
      return this.encoding === 'windows-1252' ? t.replace(/[\x80-\x9f]/g, (c) => HIGH[c.charCodeAt(0) - 0x80]) : t
    }
  } as typeof TextDecoder
}

export {}
