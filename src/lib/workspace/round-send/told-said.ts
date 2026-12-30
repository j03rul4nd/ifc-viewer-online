// What the window said before the yes (../projects/told), in words. The minutes
// and the page of the options say it with these same ones, as it was known that
// day. Pure.

import { mayRest, type PieceThen, type Told, type TouchThen } from '../projects/told'
import { classText } from './minutes-words'
import { versionText } from './name'
import { and, type Tr } from './strings'

/** `most`: pieces that are written by their name; the rest are counted. */
export function toldLines(tr: Tr, t: Told | undefined, o: { /** The version that counted. */ base: string; lang: string; most?: number }): string[] {
  if (!t) return []
  const num = (n: number): string => n.toLocaleString(o.lang), out: string[] = [], label = o.base, { touch: a, from: f, lacks: l } = t
  if (a && !a.known) out.push(tr('What it changes for the other disciplines was not known.'))
  else if (a) {
    const list = (what: TouchThen['what'], rests?: boolean): string => a.rows.filter((r) => r.what === what && (rests === undefined || mayRest(r.c) === rests)).map((r) => `${classText(tr, r.c)} (${[num(r.n), versionText(tr, r.side)].join(', ')})`).join(', ')
    const frees = list('frees'), stops = list('stops', false), rests = list('stops', true), unlike = list('unlike'), into = list('crosses'), said = [rests && tr('It no longer touches: {{list}}. To be checked: that it did not rest there.', { list: rests }), frees && tr('It leaves free: {{list}}.', { list: frees }), a.gone && tr('Clashes of {{label}} that it does not have: {{n}}.', { label, n: num(a.gone) }), stops && tr('It stops touching: {{list}}.', { list: stops }), unlike && tr('It does not match any more: {{list}}.', { list: unlike }), into && tr('It goes into: {{list}}.', { list: into }), a.finish && tr('Finishes that only stop touching: {{n}}.', { n: num(a.finish) }), a.whole && tr('All of it is in another place.')].filter((x): x is string => !!x)
    out.push(...said, ...(a.unsure === 'part' || a.more ? [tr('Not everything it touches could be looked at.')] : a.unsure === 'loose' ? [tr('Nobody had said if the models were well placed.')] : said.length ? [] : [tr('It touches the same pieces of the others as {{label}}.', { label })]))
  }
  if (f) out.push(f.doubt ? tr('It was compared with {{label}}. The name of its file said an older one.', f) : f.told ? tr('It was made from {{label}}.', f) : tr('It came when {{label}} was the current one.', f))
  if (l && !l.known) out.push(tr('It was not known if it lacked something of the last versions.'))
  else if (l) {
    const most = o.most ?? l.pieces.length, since = and(l.since, o.lang), one = (x: PieceThen): string => [x.n || classText(tr, x.c), x.z].filter(Boolean).join(', ')
    const some = (text: string, of: (x: PieceThen) => boolean, n: number): void => { if (!n) return; const all = l.pieces.filter(of), shown = all.slice(0, most).map(one), rest = n - shown.length; out.push(tr(text, { label: since, n: num(n), list: `${shown.join('; ')}${rest > 0 ? `${shown.length ? '; ' : ''}${tr('and {{n}} more', { n: num(rest) })}` : ''}` })) }
    const back = (x: PieceThen): boolean => x.option === 'lacks' && x.did === 'removed'
    some('{{label}} had taken this out, and it comes back ({{n}}): {{list}}.', back, l.back)
    some('It does not have this, that changed in {{label}} ({{n}}): {{list}}.', (x) => x.option === 'lacks' && !back(x), l.lacks - l.back)
    some('It changed in {{label}} and in the option, each in its way ({{n}}): {{list}}.', (x) => x.option === 'differs', l.differs)
    some('It changed in {{label}}, and the option took it out ({{n}}): {{list}}.', (x) => x.option === 'gone', l.gone)
    if (l.unknown) out.push(tr('Of what changed in {{label}}, nobody could tell if it has it: {{n}}.', { label: since, n: num(l.unknown) }))
    if (l.moved) out.push(tr('The whole model was moved in {{label}}, and the option was not.', { label: since }))
    if (l.cut) out.push(tr('There were too many changes to look at all of them: there may be more.'))
    if (!(l.lacks + l.differs + l.gone + l.unknown) && !l.moved && !l.cut) out.push(tr('It has all that changed in {{label}}.', { label: since }))
  }
  return out
}
