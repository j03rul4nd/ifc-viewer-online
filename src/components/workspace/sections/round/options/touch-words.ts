// What an option does to the pieces of the other disciplines, in a few words.

import { classText } from '../viewer/clash-strings'
import { mayRest } from '../../../../../lib/workspace/projects/told'
import { fmtInt } from '../../../ui'
import type { Touch, TouchRow } from './facts'
import type { Ot } from './strings'

/** `lines`: what is known. `notes`: what goes with it. `again`: looking for its clashes would tell. */
export interface TouchSaid { /** What somebody has to look at before saying yes: said first, and with a colour. */ watch: string[]; lines: string[]; notes: string[]; /** Said once where the clashes already say it. */ loose?: string; again?: true }
export function touchText(o: Ot, t: Touch, lang: string, base: string, name: (side: TouchRow['side']) => string): TouchSaid {
  if (!t.known) return t.why === 'nobody' ? { watch: [], lines: [o('It is not known: it is seen when its clashes are looked for.')], notes: [], again: true }
    : t.why === 'other' ? { watch: [], lines: [o('It is not known: it was measured with a version that is not the current one any more.')], notes: [], again: true }
      : { watch: [], lines: [t.why === 'no-file' ? o('It is not known: the model of {{label}} is not in this browser.', { label: base }) : o('It is not known: one of the two files could not be read.')], notes: [] }
  const list = (what: TouchRow['what'], rests?: boolean): string => t.rows.filter((r) => r.what === what && (rests === undefined || mayRest(r.c) === rests)).map((r) => `${fmtInt(r.n)} ${classText(lang, r.c, r.n === 1 ? 'label' : 2)} (${name(r.side)})`).join(', ')
  const frees = list('frees'), stops = list('stops', false), rests = list('stops', true), unlike = list('unlike'), crosses = list('crosses')
  const lines = [frees && o('It leaves free: {{list}}', { list: frees }), !!t.gone && o('Clashes of {{label}} that it does not have: {{n}}', { label: base, n: fmtInt(t.gone) }), stops && o('It stops touching: {{list}}', { list: stops }), unlike && o('It does not match any more: {{list}}', { list: unlike }), crosses && o('It now goes into: {{list}}', { list: crosses })].filter((x): x is string => !!x)
  const notes = [t.whole && (lines.length > 0 || !!rests) && o('All of it has moved: this is besides that.'), t.more && o('There are more.'), t.finish > 0 && o('Finishes that only stop touching: {{n}}', { n: fmtInt(t.finish) }), t.unsure === 'part' && (lines.length > 0 || !!rests) && o('Not everything could be looked at.')].filter((x): x is string => !!x)
  const watch = rests ? [o('It no longer touches: {{list}}. Check that it did not rest there.', { list: rests })] : []
  return { watch, lines: lines.length || rests ? lines : [t.whole ? o('All of it has moved: what that changes is not counted piece by piece.') : t.unsure === 'part' ? o('Nothing was seen, but not everything could be looked at.') : t.unsure ? o('Nothing was seen, but nobody has said if the models are well placed.') : o('Nothing: it touches the same pieces as {{label}}.', { label: base })], notes, ...(t.unsure === 'loose' && (lines.length || rests) ? { loose: o('To be confirmed: nobody has said if the models are well placed.') } : {}) }
}
