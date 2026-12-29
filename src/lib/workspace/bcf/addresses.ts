// The addresses that came written in the BCF of an issue: pages and documents
// that are outside. They are shown and never opened by us, nor asked for.

import type { Kept } from './kept'
import { attrOf, kid, kids, readXml, textOf } from './xml'

/** `url`: only when it can be opened by pressing it. `text`: what its author called it. */
export interface Address { to: string; url?: string; text?: string }

const safe = (to: string): string | undefined => { try { const u = new URL(to); return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : undefined } catch { return undefined } }
export function addressesIn(k: Pick<Kept, 'markup' | 'v'> | undefined): Address[] {
  if (!k) return []
  const s = k.markup, t = kid(readXml(s), 'Topic'), v3 = k.v === '3.0', out = new Map<string, Address>()
  const say = (to: string, text = ''): void => { const x = to.trim().slice(0, 2000), url = x && safe(x); if (x && !out.has(x)) out.set(x, { to: x, ...(url ? { url } : {}), ...(text.trim() ? { text: text.trim().slice(0, 200) } : {}) }) }
  for (const n of v3 ? kids(kid(t, 'ReferenceLinks'), 'ReferenceLink') : kids(t, 'ReferenceLink')) say(textOf(s, n))
  for (const n of v3 ? kids(kid(t, 'DocumentReferences'), 'DocumentReference') : kids(t, k.v === '2.0' ? 'DocumentReferences' : 'DocumentReference')) {
    const about = textOf(s, kid(n, 'Description')), to = textOf(s, kid(n, v3 ? 'Url' : 'ReferencedDocument'))
    if (v3 || ['true', '1'].includes(attrOf(s, n, 'isExternal')) || /^[a-z][a-z\d+.-]+:/i.test(to)) say(to, about)
  }
  return [...out.values()]
}
