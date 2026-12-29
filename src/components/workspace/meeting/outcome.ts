// What was decided of one thing, in words: what happened, who has it and for when,
// with what there was before next to what there is. It is pasted and read another
// day: the days are in full.

import type { Outcome } from '../../../lib/workspace/meeting/decided'
import type { Result } from '../../../lib/workspace/meeting/kept'
import type { Card } from '../../../lib/workspace/links/rich'
import type { Project } from '../../../lib/workspace/projects/model'
import { comparedBlocks, optionsSaid } from '../../../lib/workspace/round-send/options-said'
import type { Tr } from '../../../lib/workspace/round-send/strings'
import { fullDay } from '../dates'
import type { Mt } from './strings'

/** The key of the point of some solutions begins so, and its chain follows. */
export const OPTION = 'o:'
export function resultText(m: Mt, r: Result, name: (id: string) => string): string {
  return [r.did, r.later && m('Afterwards it changed: {{what}}', { what: r.later }), r.ended && m('Finished'), r.again && m('Open again'), r.who && (r.who.length ? m('For {{who}}', { who: r.who.map(name).join(', ') }) : m('Nobody has it')), r.due !== undefined && (r.due ? m('For {{day}}', { day: fullDay(r.due) }) : m('Without a day')), r.over && m('It does not wait any more')].filter(Boolean).join(' · ')
}

export function outcomeText(m: Mt, o: Outcome, name: (id: string) => string): string {
  const names = (l: readonly string[]): string => l.map(name).join(', '), both = (now: string, was: string | undefined): string => (was === undefined ? now : m('{{now}} (before: {{was}})', { now, was }))
  return [
    o.made && m('New'), o.ended && m('Finished'), o.again && m('Open again'),
    both(names(o.e.who) || m('Nobody has it'), o.who && (names(o.who) || m('nobody'))), both(o.e.due ? fullDay(o.e.due) : m('Without a day'), o.due === undefined ? undefined : o.due ? fullDay(o.due) : m('no day')),
  ].filter(Boolean).join(' · ')
}

/** What was compared the last time that something was decided about the options of a chain, and what each one thought. */
export function optionParts(p: Project, stream: string, tr: Tr, lang: string): Array<{ title: string; cards: Card[] }> {
  const all = optionsSaid(p).filter((x) => x.of === stream), at = all.length ? all[all.length - 1].at : '', x = all.find((y) => y.at === at && (y.figures.length || y.opinions.length)), out: Array<{ title: string; cards: Card[] }> = []
  if (!x) return out
  for (const b of comparedBlocks(x, tr, lang, true, x.figures.some((f) => f.cost !== undefined))) {
    if (b.is === 'small-head') out.push({ title: b.text, cards: [] })
    else if (b.is === 'table') out[out.length - 1].cards = b.rows.map((r) => ({ name: r[0], facts: r.slice(1).flatMap((c, i) => (c === '—' ? [] : [`${b.head[i + 1]}: ${c}`])), url: '' }))
    else if (b.is === 'list') out[out.length - 1].cards = b.items.map((name) => ({ name, facts: [], url: '' }))
  }
  return out
}
