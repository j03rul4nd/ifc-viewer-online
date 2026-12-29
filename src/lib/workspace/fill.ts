/** The blanks of a sentence. A date that ends in a full stop ("4. Dez.", "p. ej.") does not end it with two.
 *  `lang`: half an hour is "0.5" in English and "0,5" in most of the others. */
export const fill = (text: string, vars?: Record<string, unknown>, lang?: string): string => (vars ? text.replace(/\{\{(\w+)\}\}(\.(?!\.))?/g, (_, k: string, dot = '') => { const x = vars[k], v = lang && typeof x === 'number' && !Number.isInteger(x) ? x.toLocaleString(lang, { maximumFractionDigits: 2 }) : String(x ?? ''); return /[^.]\.$/.test(v) ? v : v + dot }) : text)
