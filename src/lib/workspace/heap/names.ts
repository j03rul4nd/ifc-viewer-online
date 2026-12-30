// ─── The names of the files of a ZIP ─────────────────────────────────────────
// A ZIP that does not say that its names are UTF-8 has them in the letters of
// the computer that made it, and "Señalización" came out as "Se¤alizaci¢n".

/** From 0x80, the letters of Windows in the west of Europe when it makes a ZIP (code page 850). The ones of 437 that are letters are the same. */
const OEM = 'ÇüéâäàåçêëèïîìÄÅÉæÆôöòûùÿÖÜø£Ø×ƒáíóúñÑªº¿®¬½¼¡«»░▒▓│┤ÁÂÀ©╣║╗╝¢¥┐└┴┬├─┼ãÃ╚╔╩╦╠═╬¤ðÐÊËÈıÍÎÏ┘┌█▄¦Ì▀ÓßÔÒõÕµþÞÚÛÙýÝ¯´\u00ad±‗¾¶§÷¸°¨·¹³²■\u00a0'
const oem = (b: Uint8Array): string => Array.from(b, (c) => (c < 0x80 ? String.fromCharCode(c) : OEM[c - 0x80])).join('')
/** What a name seldom has: drawings of boxes, a capital inside a word, or the letters that only Iceland uses. */
const odd = (s: string): number => (s.match(/[^\x00-\x7f\p{L}\p{M}ªº°·]/gu)?.length ?? 0) + (s.match(/\p{Ll}[^\x00-\x7f\P{Lu}]|[þÞðÐı]/gu)?.length ?? 0)
const attempt = (b: Uint8Array, as: string): string | null => { try { return new TextDecoder(as, { fatal: true }).decode(b) } catch { return null } }
/** Where Windows is not in western letters, by the language of whoever opens it. */
const EAST: Readonly<Record<string, string>> = { ja: 'shift_jis', zh: 'gbk', th: 'windows-874' }

export function nameOf(b: Uint8Array, saysUtf8: boolean, lang = ''): string {
  if (saysUtf8) return new TextDecoder().decode(b)
  const own = attempt(b, 'utf-8'), there = EAST[lang.slice(0, 2)], east = there ? attempt(b, there) : null
  // Two Chinese signs of Windows can also be read as UTF-8, of letters that nobody there uses: theirs take three bytes.
  if (own !== null && (east === null || /^[\x00-\x7f]*$|[\u0800-\uffff]/.test(own))) return own
  if (east !== null) return east
  const a = oem(b), w = attempt(b, 'windows-1252')
  return w !== null && odd(w) < odd(a) ? w : a
}

/** A place inside the ZIP, that cannot leave it: no "..", no disk, no signs that are not seen. */
export const safePath = (p: string): string => p.replace(/\\/g, '/').replace(/[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]/g, '').split('/').filter((s) => s && s !== '.' && s !== '..' && !/^[a-z]:$/i.test(s)).join('/')
export const baseOf = (p: string): string => p.slice(p.lastIndexOf('/') + 1)

/** What the systems leave behind and nobody sent. */
export function isJunk(path: string): boolean {
  const parts = path.split('/'), name = parts[parts.length - 1]
  return parts.some((s) => s === '__MACOSX' || (s.startsWith('.') && s !== '.' && s !== '..')) || /^(thumbs\.db|ehthumbs\.db|desktop\.ini|icon\r)$/i.test(name) || name.startsWith('~$')
}
