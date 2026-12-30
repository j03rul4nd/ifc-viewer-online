// ─── Properties that look like a day or a phase ───────────────────────────────
// Only the ones that tell some elements from others: a "Phase Created" that says
// "New Construction" of every wall is not an order, and a day that is the same in
// two thousand elements is when somebody pressed a button.

import { parseStepString, splitStepArgs } from '../../ifc-header'
import { areDays } from './say-day'
import { plainText, refsOf } from './step'
import type { Clue } from './types'

const PHASE = /phase|\bfases?\b|stage|etapa|étape|etapp|tappa|abschnitt|\btakt|\bpour\b|sequen[cz]|séquence|secuencia|seqüència|sequência|阶段|施工段|工区|工期|フェーズ|段階|ระยะ|เฟส/i
const NOT_PHASE = /number|count|n[ºú°]|electric|three|demol/i
const DAY = /date|\bday\b|fecha|\bdata\b|datum|日期|日付|วันที่/i, LOOKS = /^\d{1,4}[-/.年]\s?\d{1,2}[-/.月]\s?\d{1,4}/
const MOST_PHASES = 200, MOST = 12
/** The names that are of building go first. */
const BUILD = /start|begin|erect|install|build|built|construct|cast|pour|mont|inicio|inici|ejecuci|execuci|début|beginn|einbau|inizio|posa|início|开始|安装|施工|架设|開始|เริ่ม/i

/** A list of numbers that grows without holding each one apart. */
export class Grow {
  private a = new Int32Array(1024); n = 0
  push(v: number): void { if (this.n === this.a.length) { const b = new Int32Array(this.n * 2); b.set(this.a); this.a = b } this.a[this.n++] = v }
  at(i: number): number { return this.a[i] }
  done(): Int32Array { return this.a.slice(0, this.n) }
}

export class ClueReader {
  private named = new Map<string, boolean>(); private props = new Map<number, { name: string; value: string }>()
  /** Set, how many, its properties… */
  private sets = new Grow(); private setNames = new Map<number, string>(); private ties = new Grow()

  prop(id: number, text: string): void {
    const a = splitStepArgs(text), raw = a[0]; let like = this.named.get(raw)
    if (like === undefined) { const n = parseStepString(plainText(raw)); this.named.set(raw, like = DAY.test(n) || (PHASE.test(n) && !NOT_PHASE.test(n))) }
    const m = /^\(?\s*(IFC\w+)\s*\((.*?)\)\s*\)?$/s.exec(a[2] ?? ''); if (!m) return
    if (/MEASURE$|BOOLEAN|LOGICAL/i.test(m[1]) && !/COUNT|DESCRIPTIVE/i.test(m[1])) return
    const value = m[1].toUpperCase() === 'IFCTIMESTAMP' ? new Date(Number(m[2]) * 1000).toISOString().slice(0, 10) : m[2].startsWith("'") ? parseStepString(plainText(m[2])).trim() : m[2].replace(/\.0*$/, '').trim()
    if (!value || (!like && !LOOKS.test(value))) return
    this.props.set(id, { name: parseStepString(plainText(raw)), value })
  }
  /** Its properties are looked at in the end: some programs write the set before them. */
  set(id: number, text: string): void {
    const a = splitStepArgs(text), l = refsOf(a[4]); if (!l.length) return
    this.sets.push(id); this.sets.push(l.length); for (const x of l) this.sets.push(x)
    this.setNames.set(id, a[2])
  }
  tie(text: string): void { const a = splitStepArgs(text), of = refsOf(a[4]); for (const s of refsOf(a[5])) { this.ties.push(s); this.ties.push(of.length); for (const x of of) this.ties.push(x) } }

  /** `at`: the place of an element by its number in the file. */
  done(at: ReadonlyMap<number, number>, things: number): Clue[] {
    if (!this.props.size) return []
    const inSet = new Map<number, number[]>()
    for (let i = 0; i < this.sets.n;) { const id = this.sets.at(i), n = this.sets.at(i + 1); for (let k = 0; k < n; k++) { const p = this.sets.at(i + 2 + k); if (this.props.has(p)) { const l = inSet.get(id); if (l) l.push(p); else inSet.set(id, [p]) } } i += 2 + n }
    const by = new Map<string, Clue & { ix: Map<string, number> }>()
    for (let i = 0; i < this.ties.n;) {
      const s = this.ties.at(i), n = this.ties.at(i + 1), l = inSet.get(s)
      if (l) for (let k = 0; k < n; k++) {
        const t = at.get(this.ties.at(i + 2 + k)); if (t === undefined) continue
        for (const p of l) {
          const { name, value } = this.props.get(p)!, set = parseStepString(plainText(this.setNames.get(s) ?? '')), key = `${set}\n${name}`
          let c = by.get(key); if (!c) by.set(key, c = { set, name, what: 'day', values: [], of: new Int32Array(things).fill(-1), ix: new Map() })
          let v = c.ix.get(value); if (v === undefined) { v = c.values.push(value) - 1; c.ix.set(value, v) }
          c.of[t] = v
        }
      }
      i += 2 + n
    }
    const out = [...by.values()].filter((c) => c.values.length > 1).flatMap(({ ix: _, ...c }): Clue[] => (areDays(c.values) ? [c] : PHASE.test(c.name) && !NOT_PHASE.test(c.name) && c.values.length <= MOST_PHASES ? [{ ...c, what: 'phase' }] : []))
    const has = (c: Clue): number => c.of.reduce((n, v) => n + Number(v >= 0), 0), rank = (c: Clue): number => (c.what === 'day' ? 2 : 0) + (BUILD.test(c.name) ? 1 : 0)
    return out.map((c) => ({ c, n: has(c), r: rank(c) })).sort((a, b) => b.r - a.r || b.n - a.n).slice(0, MOST).map((x) => x.c)
  }
}
