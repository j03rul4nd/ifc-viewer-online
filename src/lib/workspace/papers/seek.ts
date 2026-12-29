// ─── Finding a paper by what it says (docs/PAPERS.md) ────────────────────────
// Pure. A word, an amount however it is typed ("1.081,74", "1081,74", "1081.74",
// or only how it begins) and a number without its signs ("AT2291"). One answer
// for the search of the papers and for the one of the whole workspace, and each
// thing found says where it was.

/** A text ready to be looked in: as it is written, in small letters, its amounts and its codes. */
export interface Ready { text: string; low: string; nums: string; codes: string }
/** What a paper says, page by page. `of`: how many it has, when not all of them were read. */
export interface Texts { pages: Ready[]; /** The sheets of a table. */ names?: string[]; of: number; cut: boolean }

const small = (s: string): string => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
/** "1 334,00" is one amount: its thousands are joined before it is cut in words. */
const joined = (s: string): string => s.replace(/(^|[^\d.,])(\d{1,3}(?:[ \u00a0\u202f]\d{3})+)(?=[.,]\d\d(?!\d))/g, (_, a: string, n: string) => a + n.replace(/\s/g, ''))
const tight = (s: string): string => s.replace(/[^\p{L}\p{N}]/gu, '')
/** An amount as one number with a point, whichever way it is written; also of one that is still being typed. '' when it is not one. */
export function plainAmount(s: string): string {
  const t = s.replace(/^[-−(]+|[)€£$-]+$/g, '').replace(/['’]/g, ''); if (!/^\d[\d.,]*$/.test(t)) return ''
  const last = Math.max(t.lastIndexOf('.'), t.lastIndexOf(',')); if (last < 0) return t
  const after = t.length - last - 1, signs = new Set(t.replace(/\d/g, ''))
  // One sign with three figures after it is of thousands; two different ones, the last is of the cents.
  if (signs.size === 1 && (after === 3 || (t.match(/[.,]/g) ?? []).length > 1)) return t.replace(/[.,]/g, '')
  return after <= 2 ? `${t.slice(0, last).replace(/[.,]/g, '')}.${t.slice(last + 1)}` : ''
}
/** `cells`: of a table, where an amount without cents is written without them. */
export function ready(text: string, cells = false): Ready {
  const t = text.normalize('NFC'), low = small(t), nums: string[] = [], codes: string[] = []
  for (const w of joined(low).split(/[\s:;()"“”«»|]+/)) { if (!/\d/.test(w)) continue; const n = /[.,]\d\d\D*$/.test(w) ? plainAmount(w.replace(/[.,]$/, '')) : ''; if (n.includes('.')) nums.push(n); else { if (cells && /^\d+$/.test(w)) nums.push(`${w}.00`); const c = tight(w); if (c.length > 2) codes.push(c) } }
  return { text: t, low, nums: ` ${nums.join(' ')} `, codes: ` ${codes.join(' ')} ` }
}

export interface Want { plain: string; num: string; code: string }
export const wantsOf = (query: string): Want[] => joined(small(query)).split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).map((w) => { const c = tight(w); return { plain: w, num: plainAmount(w), code: /\d/.test(c) && c.length > 3 ? c : '' } })
/** Where in it: the letter it begins at, or -1 when it is there written another way. Null: it is not. */
function at(r: Ready, w: Want): number | null {
  const i = r.low.indexOf(w.plain); if (i >= 0) return r.low.length === r.text.length ? i : -1
  if (w.num && r.nums.includes(` ${w.num}`)) return -1
  return w.code && (r.codes.includes(` ${w.code}`) || (w.code.length > 4 && r.codes.includes(w.code))) ? -1 : null
}

export type Where = 'name' | 'supplier' | 'number' | 'amount' | 'day' | 'label' | 'place' | 'folder' | 'came' | 'text'
export interface Field { in: Exclude<Where, 'text'>; r: Ready }
export interface Hit { /** Of each thing looked for, the first place that has it. */ in: Where[]; /** In its text: the page (from 1), its sheet, and the line that says it. */ page?: number; sheet?: string; line?: string; /** As it is written there, to look for it when the paper is open. */ as?: string }

/** The line around it, without its tail in the middle of a word. */
function around(r: Ready, w: Want, i: number): { line: string; as: string } {
  let from = i, as = w.plain; if (from < 0) { // Written another way: where the text has it.
    from = 0; for (const m of r.text.matchAll(/\S*\d\S*(?: \d{3}[.,]\d\d)?/g)) { const x = ready(m[0]); if (at(x, w) !== null) { from = m.index; as = m[0].replace(/^[(:]+|[);:,.]+$/g, ''); break } } }
  const line = r.text.lastIndexOf('\n', from) + 1, end = r.text.indexOf('\n', from), begin = Math.max(line, from - 40), start = begin === line ? line : Math.max(line, r.text.indexOf(' ', begin) + 1 || line)
  let l = r.text.slice(Math.min(start, from), end < 0 ? undefined : end); if (l.trim().length < 24 && end >= 0) l += ` ${r.text.slice(end + 1, end + 80).split('\n')[0]}`
  l = l.replace(/\s+/g, ' ').trim(); return { line: `${start > line ? '…' : ''}${l.length > 96 ? `${l.slice(0, 96).replace(/\s\S*$/, '')}…` : l}`, as }
}
/** All that is looked for has to be in it, in one place or in several. */
export function seek(fields: readonly Field[], text: Texts | null, wants: readonly Want[]): Hit | null {
  const places: Where[] = []; let hit: Pick<Hit, 'page' | 'sheet' | 'line' | 'as'> | null = null
  for (const w of wants) {
    const f = fields.find((x) => at(x.r, w) !== null); if (f) { if (!places.includes(f.in)) places.push(f.in); continue }
    const n = text ? text.pages.findIndex((p) => at(p, w) !== null) : -1; if (n < 0) return null
    if (!places.includes('text')) places.push('text')
    if (!hit) { const p = text!.pages[n]; hit = { page: n + 1, ...(text!.names?.[n] ? { sheet: text!.names[n] } : {}), ...around(p, w, at(p, w)!) } }
  }
  return { in: places, ...(hit ?? {}) }
}
