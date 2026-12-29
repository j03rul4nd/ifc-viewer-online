// The words for how a piece goes along the versions, and the bands that show it.

import type { Told } from '../../../../lib/compare/any/many'
import { DARK } from '../../../../lib/compare/any/many'
import { tonesOf, type Tone } from '../../../../lib/compare/any/tones'
import { many } from '../strings'
import type { M } from './strings'

/** "v2 and v4", as it is said in each language. */
export function listOf(lang: string, l: readonly string[]): string { try { const LF = (Intl as unknown as { ListFormat?: new (l: string, o: object) => { format(l: readonly string[]): string } }).ListFormat; if (LF) return new LF(lang, { style: 'long', type: 'conjunction' }).format(l) } catch { /* of before */ } return l.join(', ') }

/** "6 change in v3 and stay so". */
export function toldText(m: M, w: Told, n: number, names: readonly string[]): string {
  const { t, lang } = m, v = listOf(lang, w.at.map((x) => names[x])), say = (s: string): string => many(s, n, lang)
  switch (w.way) {
    case 'little': return say(t('{{n}} changes little by little: nothing from each version to the next, and it is not as in the first/{{n}} change little by little: nothing from each version to the next, and they are not as in the first'))
    case 'dark': return say(t('{{n}} is not known in {{v}}/{{n}} are not known in {{v}}', { v }))
    case 'new': return say(t('{{n}} is new in {{v}}/{{n}} are new in {{v}}', { v }))
    case 'gone': return say(t('{{n}} is gone in {{v}}/{{n}} are gone in {{v}}', { v }))
    case 'only': return say(t('{{n}} is only in {{v}}/{{n}} are only in {{v}}', { v }))
    case 'missing': return say(t('{{n}} is missing only in {{v}}/{{n}} are missing only in {{v}}', { v }))
    case 'other': return say(t('{{n}} is different only in {{v}}/{{n}} are different only in {{v}}', { v }))
    case 'changes': return say(w.stays ? t('{{n}} changes in {{v}} and stays so/{{n}} change in {{v}} and stay so', { v }) : t('{{n}} changes in {{v}}/{{n}} change in {{v}}', { v }))
    case 'born': return say(t('{{n}} is new in {{v}} and changes in {{w}}/{{n}} are new in {{v}} and change in {{w}}', { v: names[w.at[0]], w: listOf(lang, w.at.slice(1).map((x) => names[x])) }))
    case 'ended': return say(t('{{n}} changes in {{v}} and is gone in {{w}}/{{n}} change in {{v}} and are gone in {{w}}', { v: listOf(lang, w.at.slice(0, -1).map((x) => names[x])), w: names[w.at[w.at.length - 1]] }))
    case 'each': return say(t('{{n}} is different in each one/{{n}} are different in each one'))
    case 'several': return say(t('{{n}} changes in {{v}}/{{n}} change in {{v}}', { v }))
  }
}

export interface Piece { from: number; to: number; tone: Tone }
/** Versions that go together and are the same one are one band. */
export function bandsOf(mark: string): Piece[] {
  const out: Array<Piece & { c: string }> = [], tones = tonesOf(mark)
  ;[...mark].forEach((c, i) => {
    const last = out[out.length - 1]
    if (last && last.c === c && c !== DARK) last.to = i; else out.push({ c, from: i, to: i, tone: tones[i] })
  })
  return out.map(({ c: _, ...p }) => p)
}
