// "(-?\d+[a-zA-Z]? .+|[Tt]ejado)" says nothing to most people; "12 …, Tejado"
// does. Every example is asked to the same pattern before it is shown; what
// cannot be followed gives none, and the pattern itself is shown as before.
// "…" stands for any text, and is a value the pattern accepts too. Pure.

import { matchValue } from './ids-value'

const MOST = 4, DIGITS = '1234567890', UPPER = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', LOWER = UPPER.toLowerCase(), ANY = UPPER + LOWER + DIGITS + ' -_./'
class Unknown extends Error {}
/** What a sign can be, in the order it is offered; '…' for any. */
type Chars = string

export function examplesOf(pattern: string): string[] | null {
  let i = 0
  const s = pattern
  const escaped = (): Chars => {
    const c = s[i++]
    if (c === undefined) throw new Unknown()
    if (c === 'd') return DIGITS
    if (c === 'w' || c === 'i' || c === 'c') return UPPER + LOWER + DIGITS
    if (c === 's') return ' '
    if (c === 'S') return UPPER + LOWER + DIGITS
    if (/[A-Za-z0-9]/.test(c)) throw new Unknown()
    return c
  }
  const set = (): Chars => {
    const not = s[i] === '^'
    let out = ''
    if (not) i++
    for (let first = true; first || s[i] !== ']'; first = false) {
      if (i >= s.length || s[i] === '[') throw new Unknown()
      if (s[i] === '\\') { i++; out += escaped(); continue }
      const a = s[i++]
      if (s[i] !== '-' || s[i + 1] === ']' || s[i + 1] === undefined) { out += a; continue }
      i++
      const b = s[i] === '\\' ? s[++i] : s[i]; i++
      if (b < a) throw new Unknown()
      const whole = [DIGITS, UPPER, LOWER].find((x) => x.includes(a) && x.includes(b))
      if (!whole) throw new Unknown()
      out += [...whole].filter((c) => c >= a && c <= b).join('')
    }
    i++
    if (!not) { if (!out) throw new Unknown(); return out }
    const rest = [...ANY].filter((c) => !out.includes(c)).join('')
    if (!rest) throw new Unknown()
    return rest
  }
  const times = (): [number, number] => {
    const c = s[i]
    let r: [number, number] = [1, 1]
    if (c === '?') { i++; r = [0, 1] } else if (c === '*') { i++; r = [0, Infinity] } else if (c === '+') { i++; r = [1, Infinity] } else if (c === '{') {
      const m = /^\{(\d+)(,(\d*))?\}/.exec(s.slice(i))
      if (!m) throw new Unknown()
      i += m[0].length; r = [Number(m[1]), m[2] ? (m[3] ? Number(m[3]) : Infinity) : Number(m[1])]
    } else return r
    // A second one makes it lazy or possessive: not written by people.
    if (/[?+*{]/.test(s[i] ?? '')) throw new Unknown()
    if (r[0] > 40) throw new Unknown()
    return r
  }
  /** The first whole one, and then one with each thing that could be otherwise. */
  const join = (parts: string[][]): string[] => {
    const first = parts.map((p) => p[0])
    return [...new Set([first.join(''), ...parts.flatMap((p, k) => p.slice(1).map((x) => [...first.slice(0, k), x, ...first.slice(k + 1)].join('')))])]
  }
  const branch = (): string[] => {
    const parts: string[][] = []
    while (i < s.length && s[i] !== '|' && s[i] !== ')') {
      const c = s[i++]
      if (c === '(') {
        if (s[i] === '?') { if (s[i + 1] !== ':') throw new Unknown(); i += 2 }
        const inner = either()
        if (s[i++] !== ')') throw new Unknown()
        const [a] = times()
        parts.push(a ? inner.map((x) => x.repeat(a)) : ['', ...inner])
      } else if (c === '.') { const [a, b] = times(); parts.push(b === Infinity ? ['…'] : a ? [ANY.slice(0, a)] : ['']) } else {
        const of = c === '\\' ? escaped() : c === '[' ? set() : c
        if (c !== '\\' && c !== '[' && /[\]{}*+?^$]/.test(c)) throw new Unknown()
        const [a, b] = times(), n = b === Infinity ? Math.max(a, of.length > 1 ? 2 : a) : a
        parts.push([Array.from({ length: n }, (_, k) => of[k % of.length]).join('')])
      }
    }
    return parts.length ? join(parts) : ['']
  }
  const either = (): string[] => {
    const out = [branch()]
    while (s[i] === '|') { i++; out.push(branch()) }
    // One of each before a second of any.
    return [...new Set([...out.map((x) => x[0]), ...out.flatMap((x) => x.slice(1))])]
  }
  try {
    const all = either()
    if (i < s.length) return null
    const good = all.filter((x) => x.trim() && matchValue(x, { restriction: { base: 'xs:string', pattern } }).matched).slice(0, MOST)
    return good.length ? good : null
  } catch (e) { if (e instanceof Unknown) return null; throw e }
}

/** Written as a pattern, and it accepts one thing or a few that are already said: "Uniclass", "Tejado|Azotea". */
export const exactOf = (pattern: string): string[] | null => (/^[^\\[\](){}.*+?^$]+$/.test(pattern) ? pattern.split('|') : null)
