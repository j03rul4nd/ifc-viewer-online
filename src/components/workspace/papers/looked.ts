// Which papers are what is looked for, where each one says it, and what could not
// be looked in or compared: a paper that is not in the list is never just missing.

import { useMemo } from 'react'
import { hitOf, isEmpty, leftOut, pass, type Filter, type Item, type Term } from '../../../lib/workspace/papers/items'
import type { Texts } from '../../../lib/workspace/papers/seek'
import { useTexts, type TextsNow } from '../../../lib/workspace/papers/texts-now'
import { fmtInt } from '../ui'
import type { Model, Paper } from './model'
import { useY, type Yt } from './strings'
import { whereText } from './words'

export interface Note { text: string; /** Pressed, it shows them. */ show?: (f: Filter) => Filter }
export interface Looked { has: (x: Paper) => boolean; /** Said under its name. */ where: (x: Paper) => string | undefined; /** What to look for in it when it is opened. */ term: (x: Paper) => string; notes: Note[]; /** What a filter leaves out is why there is nothing. */ why: boolean }
const NONE: Model['papers'] = []
const only = (k: 'bare' | 'net' | 'dayless' | 'mute', off: ReadonlyArray<Term['k']>, text = true) => (f: Filter): Filter => ({ text: text ? f.text : '', terms: [...f.terms.filter((t) => !off.includes(t.k)), { k }] })

/** What of the text of the papers was not looked in, said with how many. */
export function missed(y: Yt, list: ReadonlyArray<{ id: string; name: string; file: string; mute?: true }>, now: TextsNow): Note[] {
  const read = list.map((i) => ({ i, r: now.of({ id: i.id, name: i.file }) })), mute = read.filter((x) => x.i.mute || x.r?.none === 'letters').length, shut = read.filter((x) => !x.i.mute && x.r?.none && x.r.none !== 'letters').length, cut = read.filter((x) => x.r?.texts?.cut)
  return [
    ...(now.left ? [{ text: y('Still reading what they say: {{n}} left', { n: fmtInt(now.left) }) }] : []),
    ...(mute ? [{ text: y('Pictures and files without words to look in: {{n}}', { n: fmtInt(mute) }), show: only('mute', [], false) }] : []),
    ...(shut ? [{ text: y('Could not be opened to look in them: {{n}}', { n: fmtInt(shut) }) }] : []),
    ...cut.slice(0, 2).map(({ i, r }) => ({ text: r!.texts!.pages.length < r!.texts!.of ? y('{{name}}: only its first {{n}} pages of {{of}} were looked in', { name: i.name, n: fmtInt(r!.texts!.pages.length), of: fmtInt(r!.texts!.of) }) : y('{{name}}: it is very long, and only its first part was looked in', { name: i.name }) })),
    ...(cut.length > 2 ? [{ text: y('{{n}} more are very long, and only their first part was looked in', { n: fmtInt(cut.length - 2) }) }] : []),
  ]
}

export function useLooked(m: Model | null, f: Filter, me: string, names: ReadonlyMap<string, string>): Looked {
  const y = useY(), now = useTexts(m?.papers ?? NONE), q = f.text.trim()
  return useMemo(() => {
    const text = (i: Item): Texts | null => now.of({ id: i.id, name: i.file })?.texts ?? null, list = m?.list.map((x) => x.i) ?? []
    const out = leftOut(list, f, me, names, text), none = out.bare + out.net + out.dayless > 0
    // One that is found by its name is there: of the others, the ones that nobody could look in.
    const rest = q ? list.filter((i) => !hitOf(i, q, names, text(i))) : []
    return {
      has: (x) => pass(x.i, f, me, names, text(x.i)),
      where: (x) => { const h = q ? hitOf(x.i, q, names, text(x.i)) : null; return h && h.in.length ? whereText(y, h) : undefined },
      term: (x) => (q ? hitOf(x.i, q, names, text(x.i))?.as ?? '' : ''),
      why: !isEmpty(f) && none,
      notes: [
        ...(out.net ? [{ text: y('They only say it without taxes: {{n}}', { n: fmtInt(out.net) }), show: only('net', ['min', 'max']) }] : []),
        ...(out.bare ? [{ text: y('Without an amount: {{n}}', { n: fmtInt(out.bare) }), show: only('bare', ['min', 'max']) }] : []),
        ...(out.dayless ? [{ text: y('Without a date: {{n}}', { n: fmtInt(out.dayless) }), show: only('dayless', ['from', 'to']) }] : []),
        ...(q ? missed(y, rest, now) : []),
      ],
    }
  }, [m, f, me, names, now, q, y])
}
