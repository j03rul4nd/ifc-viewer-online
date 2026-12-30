// The sentences of the summary: one for each kind, and none for what did not
// come. Apart from the card, so the tests can count its words.

import { othersOf, type Tally } from '../../../../lib/workspace/heap/tally'
import type { IdsWrong } from '../../../../lib/ids/ids-open'
import type { Trouble } from '../../sections/round/session'
import type { Words } from './strings'

/** So many names are read at a glance: all of them are in "Put right". */
const NAMES = 3
export function namesOf({ t, lang }: Words, names: readonly string[]): string {
  const some = names.slice(0, NAMES).join(', '), n = names.length - NAMES
  return n > 0 ? t('{{names}} and {{n}} more', { names: some, n: new Intl.NumberFormat(lang).format(n) }) : some
}
/** "… what 2 of them are: a.bin, b.bin." */
const named = (sentence: string, names: string): string => (names ? `${sentence.replace(/[.。]$/, '')}: ${names}.` : sentence)
export type Way = 'photos' | 'plans' | 'documents' | 'use'
export interface Told { id: string; text: string; way?: Way }

/** What came in, and where it is. */
export function wentTo(w: Words, x: Tally, /** Rules and issues that are in use already. */ used = 0, /** The names of what nobody knows what it is. */ unknown: readonly string[] = []): Told[] {
  const { t, many } = w, out: Told[] = [], others = othersOf(x), join = (l: Array<string | false>): string => l.filter(Boolean).join(' · ')
  if (x.models) out.push({ id: 'models', text: many('{{n}} model, in as a version/{{n}} models, in as versions', x.models) })
  if (x.going) out.push({ id: 'going', text: many('{{n}} model, being read to go in as a version/{{n}} models, being read to go in as versions', x.going) })
  if (x.photos) out.push({ id: 'photos', text: many('{{n}} photo, with the photos of the site/{{n}} photos, with the photos of the site', x.photos), way: 'photos' })
  if (x.pdf + x.drawings) out.push({ id: 'plans', text: t('{{what}}, kept as documents', { what: join([x.pdf > 0 && many('{{n}} PDF', x.pdf), x.drawings > 0 && many('{{n}} drawing/{{n}} drawings', x.drawings)]) }), way: 'plans' })
  if (others) out.push({ id: 'documents', text: many('{{n}} document, with the ones of the project/{{n}} documents, with the ones of the project', others) + (x.videos ? ` (${many('{{n}} video/{{n}} videos', x.videos)})` : '') + (x.unknown ? `. ${named(many('It is not known what {{n}} of them is./It is not known what {{n}} of them are.', x.unknown), unknown.length ? namesOf(w, unknown) : '')}` : ''), way: 'documents' })
  if (x.rules + x.issues) {
    const n = x.rules + x.issues, what = join([x.rules > 0 && many('{{n}} file of rules (IDS)/{{n}} files of rules (IDS)', x.rules), x.issues > 0 && many('{{n}} file of issues (BCF)/{{n}} files of issues (BCF)', x.issues)])
    out.push({ id: 'use', text: used >= n ? t('{{what}}, kept and in use', { what }) : used ? t('{{what}}, kept. Not used yet: {{n}}', { what, n: new Intl.NumberFormat(w.lang).format(n - used) }) : t('{{what}}, kept and not used yet', { what }), way: 'use' })
  }
  return out
}

/** What is not in its place, by its name and with its reason: one sentence for each reason. */
export function amiss(w: Words, x: Tally, trouble: (why: Trouble) => string, rules: (why: IdsWrong) => string): string[] {
  const { t } = w, by = <T extends { name: string }>(l: readonly T[], key: (x: T) => string): Array<[string, string]> => { const m = new Map<string, string[]>(); for (const y of l) m.set(key(y), [...(m.get(key(y)) ?? []), y.name]); return [...m].map(([k, n]) => [k, namesOf(w, n)]) }
  const lost = by(x.no, (y) => (typeof y.why === 'string' ? y.why : `said:${y.why.said}`)).map(([why, names]) => {
    switch (why) {
      case 'empty': return t('Not kept: {{names}}. There is nothing in it.', { names })
      case 'big': return t('Not kept: {{names}}. It is too big for this browser.', { names })
      case 'damaged': return t('Not kept: {{names}}. It is damaged and does not open.', { names })
      case 'no-room': return t('Not kept: {{names}}. This browser has no space left.', { names })
      case 'unread': return t('Not kept: {{names}}. The computer did not let us read it.', { names })
      case 'said:stopped': return t('Not kept: {{names}}. It was stopped before it was a version.', { names })
      default: return t('Not kept: {{names}}. {{why}}', { names, why: trouble(why.slice(5) as Trouble) })
    }
  })
  const shut = by(x.closed, (y) => y.why).map(([why, names]) => {
    switch (why) {
      case 'locked': return t('Kept without opening it: {{names}}. It has a password.', { names })
      case 'damaged': return t('Kept without opening it: {{names}}. It is damaged or cut short: ask for it again.', { names })
      case 'deep': return t('Kept without opening it: {{names}}. It was a ZIP inside another inside another.', { names })
      case 'other': return t('Kept without opening it: {{names}}. Only ZIP files are opened here: open it on your computer and bring what is inside.', { names })
      case 'packed': return t('Kept without opening it: {{names}}. It is a compressed model: to make it a version, bring its .ifc.', { names })
      default: return t('Kept without opening it: {{names}}. It says it has too much inside for this computer.', { names })
    }
  })
  return [...lost, ...shut, ...(x.blind.length ? [t('Kept, but a DWG cannot be seen here: {{names}}. Save it as DXF or PDF to see it.', { names: namesOf(w, x.blind) })] : []), ...x.wrong.map((y) => t('{{name}} is kept, but it cannot be used to check. {{why}}', { name: y.name, why: rules(y.why) }))]
}

/** What needs nothing of anybody, and is counted so that the numbers add up. */
export function restOf(w: Words, x: Tally, /** The names of what came twice. */ twice: readonly string[] = []): string {
  const { many } = w
  return [
    x.same && many('{{n}} was repeated/{{n}} were repeated', x.same) + (twice.length ? ` (${namesOf(w, twice)})` : ''), x.had && many('{{n}} was here already/{{n}} were here already', x.had),
    x.junk && many('{{n}} system file left out/{{n}} system files left out', x.junk), x.out && many('{{n}} taken out by hand/{{n}} taken out by hand', x.out),
    x.left && many('{{n}} did not come in, because it was stopped/{{n}} did not come in, because it was stopped', x.left),
  ].filter(Boolean).join(' · ')
}
