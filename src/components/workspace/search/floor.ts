// Which floor somebody means, and which one a storey of a model is. "Planta baja",
// "EG", "Level 0" and "RDC" are the same one; the model can be in another language
// than the person, so all the words are together.

import { fold } from '../../../lib/command-search/fold'

const set = (s: string): ReadonlySet<string> => new Set(fold(s).split(' '))
const FLOOR = set('floor level storey story planta plantas piso pisos nivel altura pis nivell étage niveau geschoss stock stockwerk etage ebene og obergeschoss piano livello andar pavimento lvl')
/** Whole names that are a number by themselves. The basements go down: -1. */
const NAMED: ReadonlyArray<[RegExp, number]> = [
  [/\b(ground floor|ground level|ground|planta baja|piso bajo|pb|planta baixa|baixos|rez.de.chauss[a-z]*|rdc|erdgeschoss|eg|parterre|piano terra|pt|res.do.chao|r c|terreo)\b|底层|首层|ชั้นล่าง/, 0],
  [/\b(basement|sotano|soterrani|sous.sol|kellergeschoss|keller|untergeschoss|ug|seminterrato|interrato|cave|subsolo|garage level)\b|地下室|地下|ชั้นใต้ดิน/, -1],
]
const NTH = `first primer primera primero premier première erstes erster ersten erste primo prima primeiro primeira|second segunda segundo segon segona deuxième zweites zweiter zweiten zweite secondo seconda|third tercera tercero tercer troisième drittes dritter dritten dritte terzo terza terceiro terceira|fourth cuarta cuarto quart quarta quatrième viertes vierter vierten vierte quarto|fifth quinta quinto cinquè cinquena cinquième fünftes fünfter fünften fünfte|sixth sexta sexto sisè sisena sixième sechstes sechster sechsten sechste sesto sesta`.split('|').map(set)
const HAN = '一二三四五六七八九十', THAI = ['หนึ่ง', 'สอง', 'สาม', 'สี่', 'ห้า', 'หก', 'เจ็ด', 'แปด', 'เก้า', 'สิบ']
const DENSE = /(?:(地下|ใต้ดิน)\s*)?(?:([\d]+|[一二三四五六七八九十])\s*(?:階|阶|层|層|楼)|ชั้น(?:ที่)?\s*(\d+|หนึ่ง|สอง|สาม|สี่|ห้า|หก|เจ็ด|แปด|เก้า|สิบ))/

const clean = (s: string): string => fold(s).normalize('NFKC').replace(/[’'´`]/g, ' ')
const wordsOf = (s: string): string[] => s.split(/[^\p{L}\p{N}\p{M}+-]+/u).filter(Boolean)
const nth = (w: string): number | null => { const i = NTH.findIndex((s) => s.has(w)); return i < 0 ? null : i + 1 }
/** "1", "1ª", "1er", "01", "2nd", "-1". */
const digits = (w: string): number | null => { const m = /^([+-]?)0*(\d{1,3})(?:a|o|r|er|ere|e|eme|st|nd|rd|th|n|on|t|og|f|fl)?$/.exec(w); return m ? Number(m[2]) * (m[1] === '-' ? -1 : 1) : null }
/** "OG1", "P01", "L2", "N1", "R+1", "1OG". */
const joined = (w: string): number | null => { const m = /^(og|ug|p|l|n|r\+|lv|lvl|pl|niv|level|planta|s)-?0*(\d{1,2})$/.exec(w); return m ? Number(m[2]) * (m[1] === 'ug' || m[1] === 's' ? -1 : 1) : null }

export interface Floor { /** 0 is the ground floor, -1 the first one under it. */ n: number; /** As it was written. */ said: string }
/** The floor in a question, and the question without it. A number alone is not a floor. */
export function floorIn(query: string): { floor: Floor | null; rest: string } {
  const q = clean(query), dense = DENSE.exec(q)
  if (dense) { const s = dense[2] ?? dense[3], n = /\d/.test(s) ? Number(s) : HAN.includes(s) ? HAN.indexOf(s) + 1 : THAI.indexOf(s) + 1; return { floor: { n: dense[1] ? -n : n, said: dense[0].trim() }, rest: q.replace(dense[0], ' ') } }
  for (const [re, n] of NAMED) {
    const m = re.exec(q); if (!m) continue
    // "Ground" alone can be the ground of the site; next to its word it is the floor. "Pt" is only for the names of storeys.
    if (m[0] === 'pt' || m[0] === 'r c') continue
    const number = n < 0 ? /^\D{0,3}-?(\d)\b/.exec(q.slice(m.index + m[0].length)) : null
    return { floor: { n: number ? -Number(number[1]) : n, said: m[0] }, rest: wordsOf(q.replace(m[0] + (number?.[0] ?? ''), ' ')).filter((w) => !FLOOR.has(w)).join(' ') }
  }
  const w = wordsOf(q), at = w.findIndex((x) => FLOOR.has(x))
  if (at < 0) { const i = w.findIndex((x) => /^(og|ug|r\+)\d/.test(x) && joined(x) !== null); return i < 0 ? { floor: null, rest: q } : { floor: { n: joined(w[i])!, said: w[i] }, rest: w.filter((_, k) => k !== i).join(' ') } }
  for (const k of [at + 1, at - 1, at + 2]) {
    const n = w[k] === undefined ? null : digits(w[k]) ?? nth(w[k]); if (n === null) continue
    return { floor: { n, said: k < at ? `${w[k]} ${w[at]}` : `${w[at]} ${w[k]}` }, rest: w.filter((_, i) => i !== k && i !== at && !(k === at + 2 && i === at + 1)).join(' ') }
  }
  return { floor: null, rest: q }
}

/** The number of a storey by its name; null when the name does not say it. */
export function floorNumber(name: string): number | null {
  const q = clean(name).replace(/[_/]/g, ' ').replace(/[+-]?\d+[.,]\d+\s*m?\b/g, ' '), w = wordsOf(q)
  const under = NAMED[1][0].exec(q); if (under) { const n = w.map(digits).find((x) => x !== null && x !== 0); return n ? -Math.abs(n) : -1 }
  if (NAMED[0][0].test(q)) return 0
  const dense = DENSE.exec(q); if (dense) return floorIn(q).floor!.n
  for (const f of [joined, digits, nth]) for (const x of w) { const n = f(x); if (n !== null) return n }
  return null
}
