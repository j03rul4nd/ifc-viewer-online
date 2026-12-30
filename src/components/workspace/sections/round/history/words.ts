// What a version brought and what was decided, in one sentence. Pure.

import type { Decision, Print } from '../../../../../lib/workspace/decide/types'
import { ruleText } from '../../../../../lib/workspace/round-send/minutes'
import { sendT } from '../../../../../lib/workspace/round-send/strings'
import type { GapWhy } from '../../../../../lib/workspace/round/story'
import { many, roundT, type Rt } from '../strings'
import { whyText } from '../words'
import type { Ht } from './strings'
import { toldBy, type Brought } from './timeline-stops'
import { newsText } from '../../../../../lib/workspace/round-send/news'

export interface Said { h: Ht; r: Rt; lang: string }

/** Why nothing is known of a step from one version to the next, without saying anything of what changed. */
export function gapText({ h, r }: Said, why: GapWhy, label: string, before: string, /** The file that is not here is its own, and not the one of the version before. */ own = false): string {
  switch (why) {
    case 'no-round': case 'skipped': return h('Nobody compared {{label}} with {{before}}.', { label, before })
    case 'making': return r('Comparing it…')
    case 'stale': return `${r('It has to be compared again')}.`
    case 'no-file': return `${r('The file of {{label}} is not in this browser', { label: own ? label : before })}.`
    case 'unreadable': case 'too-big': return `${r('The two models could not be compared')}.`
    case 'other-model': return `${r('One of its versions looks like another building')}.`
    case 'not-listed': return h('That version had too many changes to keep them all.')
    case 'lost': return h('It is not known if it was still there')
    default: return whyText(r, why)
  }
}

/** One line. Never "nothing changed" when something could not be compared. */
export function broughtText(s: Said, b: Brought, before: string, label: string): string {
  const { h, r, lang } = s
  if (b.is === 'first') return b.left ? r('The first one that is left') : r('First version')
  if (b.is === 'gap') return b.why === 'no-round' || b.why === 'skipped' ? h('Not compared with {{before}}: what changed is not known', { before }) : gapText(s, b.why, label, before, b.own).replace(/[.。]$/, '')
  const n = (key: string, k: number): string => (k > 0 ? many(h(key), k, lang) : '')
  // What is something else on site goes first: a removed wall is not one more of the numbers.
  const said = [b.news ? newsText(b.news, (t, v) => sendT(lang, t, v), lang) : '', b.turn ? h('All of it turned {{deg}}', { deg: `${b.turn.toLocaleString(lang, { maximumFractionDigits: 1 })}°` }) : '', b.moved ? h('All of it moved {{d}} m', { d: b.moved.toLocaleString(lang, { maximumFractionDigits: 2 }) }) : '', n('{{n}} new problem/{{n}} new problems', b.new - (b.names ?? 0) - (b.asked ?? 0)), n('{{n}} that was already like that and is asked for now/{{n}} that were already like that and are asked for now', b.asked ?? 0), n('{{n}} repeated name/{{n}} repeated names', b.names ?? 0), n('{{n}} fixed/{{n}} fixed', b.fixed), n('{{n}} problem gone because its element was removed/{{n}} problems gone because their elements were removed', b.gone), ...(b.built === null ? [n('{{n}} element changed/{{n}} elements changed', b.changed)] : [...(b.news ? [] : [n('{{n}} element added, deleted, moved or with another shape/{{n}} elements added, deleted, moved or with another shape', b.built)]), n('{{n}} with other data/{{n}} with other data', b.changed - b.built)]), n('{{n}} that nobody can tell/{{n}} that nobody can tell', b.unknown)].filter(Boolean)
  return said.length ? said.join(' · ') : b.all ? h('Nothing changed') : h('No change was seen, but not everything could be compared')
}

const TOLD = { accept: '{{n}} accepted/{{n}} accepted', later: '{{n}} left for later/{{n}} left for later', assign: '{{n}} assigned/{{n}} assigned' } as const
export const toldText = ({ h, lang }: Said, lines: readonly Decision[], back: number, over?: ReadonlySet<string>): string => [...toldBy(lines, over).map(([w, n]) => many(h(TOLD[w]), n, lang)), back > 0 && many(h('{{n}} taken back/{{n}} taken back'), back, lang)].filter(Boolean).join(' · ')

/** The people of some decisions, once each. */
export const whoOf = (lines: ReadonlyArray<Pick<Decision, 'by'>>): string => [...new Set(lines.map((l) => l.by.trim()).filter((x) => /[\p{L}\p{N}]/u.test(x)))].join(', ')

export const WHAT = { accept: 'Accepted as it is', later: 'Left for later', assign: 'Assigned' } as const
export const whatText = (h: Ht, d: Decision): string => (d.what === 'undo' ? '' : h(WHAT[d.what]))

/** What a line of the log is about: the rule, or how many clashes. */
export function aboutText(lang: string, prints: readonly Print[]): string {
  const rules = [...new Set(prints.flatMap((p) => (p.k === 'problem' ? [p.rule] : [])))], clashes = prints.filter((p) => p.k === 'clash').length, tr = (t: string, v?: Record<string, unknown>): string => sendT(lang, t, v)
  return [...rules.slice(0, 2).map((x) => ruleText(tr, x, lang)), clashes > 0 && many(roundT(lang, '{{n}} clash/{{n}} clashes'), clashes, lang)].filter(Boolean).join(' · ')
}
