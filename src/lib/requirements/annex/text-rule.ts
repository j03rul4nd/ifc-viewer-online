// ─── A sentence of the document, as the start of a rule ──────────────────────
// Somebody marks "Las puertas deberán indicar su resistencia al fuego (EI 60,
// EI 90)". What can be told from the words goes into the form: doors, fire
// resistance, those two values. The rest is left empty for the person, who sees
// the sentence above the form all the time. Nothing here is saved by itself.

import { ELEMENTS, PROPERTIES } from '../../ids/ids-say-words'

export interface Told { classes: string[]; needs: Array<{ set: string; name: string; values: string[] }> }

const fold = (s: string): string => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
const escape = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
/** The word in one or in many, as far as it can be told without a dictionary: puerta, puertas; Tür, Türen; door, doors. */
const stem = (w: string): string => { const t = fold(w).trim(); return t.length > 4 ? t.replace(/(en|es|s|e|i|a|o)$/, '') : t }

const LATIN = /^[\x20-\x7e]+$/
function rows(sheet: Record<string, string>): Array<[string, RegExp[]]> {
  return Object.entries(sheet).map(([name, all]) => [name, [...new Set(all.split('|').map((w) => w.replace(/\s*\(.*\)/, '')))].flatMap((w): RegExp[] => {
    const parts = fold(w).split(' ')
    // Two words or more are looked for in order; a short one alone says too little.
    if (!LATIN.test(fold(w))) return w.length > 1 ? [new RegExp(escape(fold(w)))] : []
    if (parts.length === 1 && parts[0].length < 4) return []
    return [new RegExp(`\\b${parts.map((p) => escape(stem(p))).join('\\p{L}{0,3}\\s+')}\\p{L}{0,3}\\b`, 'u')]
  })])
}
let elements: ReturnType<typeof rows> | null = null, properties: ReturnType<typeof rows> | null = null

/** EI 60, REI 120, EI2 90-C5. */
const ratings = (s: string): string[] => [...new Set([...s.matchAll(/\b(?:REI|EI[12]?|RE|EW|R|E) ?-?\d{2,3}(?:-C\d)?\b/g)].map((m) => m[0]))]

export function toldBy(text: string): Told {
  elements ??= rows(ELEMENTS); properties ??= rows(PROPERTIES)
  const t = fold(text), classes = new Set<string>()
  for (const m of text.matchAll(/\bIfc[A-Z][A-Za-z]{2,40}\b/g)) if (!/^Ifc(Property|Rel|Quantity|Classification)/.test(m[0])) classes.add(m[0])
  // "Project", "site" or "storey" in a sentence are seldom what the rule is about: those only by their name in IFC.
  for (const [name, l] of elements) if (!/StandardCase$|^Ifc(Project|Site|Building|BuildingStorey|Zone|System)$/.test(name) && l.some((re) => re.test(t))) classes.add(name)
  const sets = [...new Set([...text.matchAll(/\b(?:[PQ](?:set|to)_[A-Za-z]\w*|\d{2}_\p{Lu}{2,5}_\p{Lu}[\p{Lu}\d_]{2,})\b/gu)].map((m) => m[0]))]
  const numbered = [...new Set([...text.matchAll(/\b\d{2}_(?:\p{Lu}{2,5}_)?\d{2}_[\p{L}][\p{L}\d._]{2,60}\b/gu)].map((m) => m[0]))]
  const names = new Set<string>(numbered)
  for (const k of Object.keys(PROPERTIES)) if (new RegExp(`\\b${escape(k)}\\b`).test(text)) names.add(k)
  for (const [name, l] of properties) if (l.some((re) => re.test(t))) names.add(name)
  const values = ratings(text), set = sets.length === 1 ? sets[0] : ''
  return { classes: [...classes].slice(0, 12), needs: [...names].slice(0, 12).map((name) => ({ set, name, values: name === 'FireRating' ? values : [] })) }
}
