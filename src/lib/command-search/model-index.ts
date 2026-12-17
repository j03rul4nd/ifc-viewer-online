// ─── command-search/model-index ──────────────────────────────────────────────
// The loaded models as a flat list to search: from the spatial trees the app
// already holds, so typing costs no parsing. Pure.

import type { SpatialElement, SpatialNode } from '../../types'
import type { ElementKind } from './ifc-words'
import { fold, queryTokens, tokens } from './match'

export interface ModelElement {
  modelId: string
  expressId: number
  globalId: string
  /** Upper case, as in the file (`IFCWALL`). */
  ifcClass: string
  name: string
  folded: string
  storey: string | null
  /** A piece of another element (a panel of a curtain wall): counted by class, not listed. */
  part: boolean
}

export interface Storey { modelId: string; expressId: number; name: string }
export interface ModelIndex { elements: ModelElement[]; storeys: Storey[]; byClass: Map<string, ModelElement[]> }

const cache = new WeakMap<object, ModelIndex>()

export function modelIndex(trees: Record<string, SpatialNode[]>): ModelIndex {
  const known = cache.get(trees)
  if (known) return known
  const elements: ModelElement[] = []
  const storeys: Storey[] = []
  for (const [modelId, roots] of Object.entries(trees)) {
    const add = (e: SpatialElement, storey: string | null, part: boolean): void => {
      elements.push({ modelId, expressId: e.expressId, globalId: e.globalId, ifcClass: e.ifcClass.toUpperCase(), name: e.name, folded: fold(e.name), storey, part })
      for (const p of e.parts ?? []) add(p, storey, true)
    }
    const walk = (n: SpatialNode, storey: string | null): void => {
      const cls = n.ifcClass.toUpperCase()
      let here = storey
      if (cls === 'IFCBUILDINGSTOREY') {
        here = n.name || n.longName || `#${n.expressId}`
        storeys.push({ modelId, expressId: n.expressId, name: here })
      } else if (cls === 'IFCSPACE') {
        const name = n.longName && n.longName !== n.name ? `${n.name} ${n.longName}` : n.name
        elements.push({ modelId, expressId: n.expressId, globalId: n.globalId, ifcClass: cls, name, folded: fold(name), storey, part: false })
      }
      for (const e of n.containedElements) add(e, here, false)
      for (const child of n.children) walk(child, here)
    }
    for (const r of roots) walk(r, null)
  }
  const byClass = new Map<string, ModelElement[]>()
  for (const e of elements) {
    const list = byClass.get(e.ifcClass)
    if (list) list.push(e); else byClass.set(e.ifcClass, [e])
  }
  const index = { elements, storeys, byClass }
  cache.set(trees, index)
  return index
}

export const isGlobalId = (s: string): boolean => /^[0-3][0-9A-Za-z_$]{21}$/.test(s.trim())

/** Elements by name, GlobalId or `#number`: at most `limit`, and how many there are. */
export function findElements(index: ModelIndex, query: string, limit = 6): { hits: ModelElement[]; total: number } {
  const raw = query.trim()
  if (raw.length < 2) return { hits: [], total: 0 }
  if (isGlobalId(raw)) {
    const hits = index.elements.filter((e) => e.globalId === raw)
    return { hits: hits.slice(0, limit), total: hits.length }
  }
  const id = /^#(\d+)$/.exec(raw)
  if (id) {
    const hits = index.elements.filter((e) => e.expressId === Number(id[1]))
    return { hits: hits.slice(0, limit), total: hits.length }
  }
  const whole = fold(raw)
  const words = queryTokens(raw)
  const found: Array<{ e: ModelElement; rank: number }> = []
  for (const e of index.elements) {
    if (e.part || !e.folded) continue
    const at = e.folded.indexOf(whole)
    if (at >= 0) found.push({ e, rank: e.folded.length === whole.length ? 0 : at === 0 ? 1 : 2 })
    else if (words.length > 1 && words.every((w) => e.folded.includes(w))) found.push({ e, rank: 3 })
  }
  found.sort((a, b) => a.rank - b.rank || a.e.name.length - b.e.name.length)
  return { hits: found.slice(0, limit).map((f) => f.e), total: found.length }
}

/** Every element of these kinds, optionally on storeys with this name. */
export function elementsOf(index: ModelIndex, kinds: readonly ElementKind[], storey: string | null = null): ModelElement[] {
  const source = kinds.length ? kinds.flatMap((k) => k.classes.flatMap((c) => index.byClass.get(c) ?? [])) : index.elements
  return storey === null ? source : source.filter((e) => e.storey === storey)
}

const STOREY_WORDS = new Set(fold('storey story level floor planta plantas piso nivel pis nivell geschoss stockwerk ebene etage etage niveau piano livello andar nivel').split(' '))
const STOREY_CJK = /(\d+)\s*(?:階|层|楼|ชั้น)|ชั้น\s*(\d+)/
const numberIn = (words: readonly string[]): number | null => {
  for (const w of words) { const m = /^[a-z]{0,2}0*(\d{1,3})(?:og|o|a|e|er|th|nd|st|rd)?$/.exec(w); if (m) return Number(m[1]) }
  return null
}

/** The storey a question names: by its own name, or "planta 2" → the one numbered 2. */
export function storeyIn(index: ModelIndex, query: string): string | null {
  const names = [...new Set(index.storeys.map((s) => s.name))]
  const whole = ` ${tokens(query).join(' ')} `
  const exact = names.filter((n) => { const t = tokens(n).join(' '); return /\p{L}/u.test(t) && t.length > 1 && whole.includes(` ${t} `) })
    .sort((a, b) => b.length - a.length)[0]
  if (exact) return exact
  const words = tokens(query)
  const cjk = STOREY_CJK.exec(query)
  const at = words.findIndex((w) => STOREY_WORDS.has(w))
  const wanted = cjk ? Number(cjk[1] ?? cjk[2]) : at < 0 ? null : numberIn([words[at + 1] ?? '', words[at - 1] ?? ''])
  if (wanted === null) return null
  return names.find((n) => numberIn(tokens(n)) === wanted) ?? null
}
