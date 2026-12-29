// ─── Layers and devices of a scene ────────────────────────────────────────────
// They are saved without keys. When the scene opens, the key of the very same
// source is taken from what this browser has; if it is not here, it is said.
//
// Pure: it is given what there is.

import { keylessUrl } from '../scene-doc/scene-show'

type Obj = Record<string, unknown>
const isObj = (v: unknown): v is Obj => !!v && typeof v === 'object' && !Array.isArray(v)

/** Every address of it, by where it is. */
function urls(v: unknown, at = '', out: Array<[string, string]> = []): Array<[string, string]> {
  if (typeof v === 'string') { if (/^(https?|wss?|mqtts?):\/\//i.test(v)) out.push([at, v]) } else if (Array.isArray(v)) v.forEach((x, i) => urls(x, `${at}/${i}`, out)); else if (isObj(v)) for (const [k, x] of Object.entries(v)) if (k !== 'text') urls(x, `${at}/${k}`, out)
  return out
}
/** It had a key in some address. */
export const hasKey = (v: unknown): boolean => urls(v).some(([, u]) => keylessUrl(u) !== u)

/** The same one with the keys that this browser knows for the same addresses. */
export function withKeys<T>(v: T, known: readonly unknown[]): { value: T; found: boolean } {
  const of = new Map<string, string>()
  for (const [, u] of known.flatMap((k) => urls(k))) { const bare = keylessUrl(u); if (bare !== u) of.set(bare, u) }
  let found = false
  const walk = (x: unknown): unknown => {
    if (typeof x === 'string') { const k = of.get(x); if (k) { found = true; return k } return x }
    if (Array.isArray(x)) return x.map(walk)
    return isObj(x) ? Object.fromEntries(Object.entries(x).map(([k, y]) => [k, walk(y)])) : x
  }
  return { value: walk(v) as T, found }
}

/** What a layer is, whatever it looks like: the same one is not loaded twice. */
export function layerKey(l: unknown): string {
  const o = isObj(l) ? l : {}, text = typeof o.text === 'string' ? `${o.text.length}:${o.text.slice(0, 200)}` : ''
  return JSON.stringify([o.name, o.preset, urls({ s: o.source, f: o.feed, u: o.fetchUrl }).map(([k, u]) => [k, keylessUrl(u)]), isObj(o.source) ? o.source.type : null, urls(o).length ? '' : text])
}
