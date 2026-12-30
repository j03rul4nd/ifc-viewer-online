// The words of a page as somebody reads them. One program writes "TOTAL: 1.081,74 €"
// in one piece, another in two, another letter by letter: here what goes together
// in a line is one phrase, and each letter of it knows where it is, so that what is
// marked in the paper is only the amount. Pure.

import type { Word } from './pdf-words'

export interface Run extends Word { page: number; /** The same text without accents and in small letters: letter by letter, as long as `t`. */ b: string; /** Where each letter begins, and where the last one ends. */ xs: number[] }

/** Each letter by itself, so that what is found in one is in the same place in the other. */
export const flat = (s: string): string => Array.from({ length: s.length }, (_, i) => (/\s/.test(s[i]) ? ' ' : s[i].normalize('NFD')[0]?.toLowerCase()[0] ?? s[i])).join('')
/** How wide a letter is beside the others: a comma is not a figure. */
const wide = (c: string): number => (/[ijltf.,:;'’|!()\s·I-]/.test(c) ? 0.3 : /[mwMW%]/.test(c) ? 0.9 : /[A-ZÀ-Ý&]/.test(c) ? 0.7 : 0.556)
const lettersOf = (w: Word): number[] => { const k = Array.from({ length: w.t.length }, (_, i) => wide(w.t[i])), all = k.reduce((a, b) => a + b, 0) || 1; let x = w.x; return k.map((v) => { const at = x; x += (v / all) * w.w; return at }) }

/** The part of a run that has the value, near enough to be marked. */
export function partOf(r: Run, from: number, long = r.t.length - from): Run {
  const raw = r.t.slice(from, from + long), skip = raw.length - raw.trimStart().length, a = from + skip, t = raw.trim(), z = a + t.length
  const x = r.xs[a] ?? r.x + r.w, end = r.xs[z] ?? r.x + r.w; return { ...r, x, w: Math.max(0, end - x), t, b: r.b.slice(a, z), xs: r.xs.slice(a, z + 1) }
}

/** Some programs leave a hole after a thin letter, and the reader of PDF takes it for a space: "I VA", "Albar án". Only into one of these words, and only when no part of it is one. */
const WHOLE = new Set('iva vat tva mwst cif nif total totale base imponible imposable imponibile tributavel liquido importe import importo montant valor albaran albara entrega nota factura facture fattura fatura rechnung rechnungsbetrag rechnungsdatum lieferschein lieferdatum livraison bon invoice delivery note credit credito abono avoir gutschrift gutschriftsbetrag remessa transporte trasporto documento guia fecha data date datum numero pagar pagare descuento desconto sconto remise rabatt discount subtotal gesamtbetrag gesamt netto nettobetrag brutto pedido incluido incluida incluso inclosa esclusa excluding including venciment vencimiento vencimento scadenza echeance'.split(' '))
function mend(r: Run): Run {
  const l = [...r.b.matchAll(/[^ ]+/g)].map((m) => ({ w: m[0], at: m.index })); if (l.length < 2) return r
  const holes = new Set<number>()
  for (let i = 0; i < l.length; i++) for (let n = Math.min(4, l.length - i); n > 1; n--) {
    const bits = l.slice(i, i + n), word = bits.map((x) => x.w).join('').replace(/[:.,;)]+$/, ''); if (!(WHOLE.has(word) || (n === 2 && /^d[ei]$/.test(word))) || bits.some((x) => WHOLE.has(x.w.replace(/[:.,;)]+$/, '')))) continue
    for (const x of bits.slice(1)) holes.add(x.at - 1); i += n - 1; break
  }
  if (!holes.size) return r
  const keep = (_: unknown, k: number): boolean => !holes.has(k); return { ...r, t: r.t.split('').filter(keep).join(''), b: r.b.split('').filter(keep).join(''), xs: r.xs.filter(keep) }
}

const mid = (w: Word): number => w.y + w.h / 2
export const sameLine = (a: Word, b: Word): boolean => Math.abs(mid(a) - mid(b)) < Math.max(a.h, b.h) * 0.6

/** What is written in one go, however many pieces it came in. */
export function phrasesOf(pages: ReadonlyArray<readonly Word[]>): Run[] {
  return pages.flatMap((words, i) => {
    const l = words.map((w) => ({ ...w, t: w.t.normalize('NFC') })).filter((w) => w.t.trim()); if (!l.length) return []
    // The usual width of a letter in this page: how much a space is, whatever the sheet measures.
    const each = l.map((w) => w.w / w.t.length / Math.max(w.h, 1e-6)).sort((a, b) => a - b), letter = each[Math.floor(each.length / 2)] || 0.35
    const lines: Array<typeof l> = []
    for (const w of [...l].sort((a, b) => mid(a) - mid(b))) { const last = lines[lines.length - 1], of = last?.[0]; if (of && Math.abs(mid(of) - mid(w)) < Math.min(of.h, w.h) * 0.5) last.push(w); else lines.push([w]) }
    return lines.flatMap((line) => {
      const out: Run[] = []
      for (const w of line.sort((a, b) => a.x - b.x)) {
        const was = out[out.length - 1], one = Math.max(letter * Math.min(w.h, was?.h ?? w.h), Math.min(w.w / w.t.length, letter * w.h * 1.4)), gap = was ? w.x - was.x - was.w : Infinity, alike = !!was && Math.max(was.h, w.h) < Math.min(was.h, w.h) * 1.35, xs = lettersOf(w)
        if (was && alike && gap > -one * 0.6 && gap < one * 1.1) {
          const space = gap > one * 0.28 && !/\s$/.test(was.t) && !/^\s/.test(w.t)
          was.xs = [...was.xs.slice(0, -1), ...(space ? [was.x + was.w] : []), ...xs, w.x + w.w]; was.t += (space ? ' ' : '') + w.t
          const top = Math.min(was.y, w.y); was.h = Math.max(was.y + was.h, w.y + w.h) - top; was.y = top; was.w = w.x + w.w - was.x
        } else out.push({ ...w, page: i + 1, b: '', xs: [...xs, w.x + w.w] })
      }
      // Several spaces are one, and the letters keep where they are.
      return out.map((r) => { let t = ''; const xs: number[] = []; for (let k = 0; k < r.t.length; k++) { const c = /\s/.test(r.t[k]) ? ' ' : r.t[k]; if (c === ' ' && (!t || t.endsWith(' '))) continue; t += c; xs.push(r.xs[k]) } while (t.endsWith(' ')) { t = t.slice(0, -1); xs.pop() } const end = r.x + r.w, x = xs[0] ?? r.x; return mend({ ...r, t, x, w: end - x, b: flat(t), xs: [...xs, end] }) }).filter((r) => r.t)
    })
  })
}
