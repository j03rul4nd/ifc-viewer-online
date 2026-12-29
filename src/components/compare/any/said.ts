// What is said of a change, of a file that could not be read and of what was left
// out: the same words for two versions and for several.

import type { ModelComparison, RoundChange } from '../../../lib/workspace/round/types'
import type { Unread } from '../../../lib/compare/any/read'
import type { RevisionChange } from '../../../lib/compare/revision-types'
import type { useRevisionText } from '../useRevisionText'
import type { At } from './strings'

export const unreadText = (a: At, name: string, w: Unread): string => ({
  'no-file': a('{{name}} is not in this browser, so it is not compared.', { name }),
  'not-ifc': a('{{name}} is not an IFC file.', { name }),
  'cut-short': a('{{name}} is cut short: part of the file is missing. Export it or copy it again.', { name }),
  unreadable: a('{{name}} could not be read.', { name }),
  'too-big': a('{{name}} does not fit in the memory of this computer.', { name }),
}[w])

/** What has to be known before trusting the numbers, and what was left out. */
export function truths(a: At, m: ModelComparison, num: (n: number, d?: number) => string): { warn: string[]; info: string[]; left: string[] } {
  const n = m.notCompared, times = m.scale ?? 1
  return {
    warn: [
      m.failure === 'other-model' && a('They do not look like the same work: they share almost no elements. Nothing is counted.'),
      m.scale && `${times > 1 ? a('The second file is {{n}} times bigger.', { n: num(times, times < 10 ? 1 : 0) }) : a('The second file is {{n}} times smaller.', { n: num(1 / times, 1 / times < 10 ? 1 : 0) })} ${a('One of the two seems to have the wrong units.')}`,
      m.place && a('The two files say a different place on the map.'),
    ].filter(Boolean) as string[],
    info: [
      m.originShift && a('The whole model moved {{d}} m. That is not counted element by element.', { d: num(Math.hypot(...m.originShift), 2) }),
      m.turn && a('The whole model turned {{deg}}. That is not counted element by element.', { deg: `${num(Math.abs(m.turn), 1)}°` }),
      m.guidRegenerated && a('The identifiers were made again. Elements were recognised by their name, place and shape.'),
    ].filter(Boolean) as string[],
    left: m.failure ? [] : [
      n.noIdentity > 0 && a('Without an identifier, or with one that is repeated: {{n}}', { n: num(n.noIdentity) }),
      n.unreadable > 0 && a('Lines of the file that could not be read: {{n}}', { n: num(n.unreadable) }),
      n.noGeometry > 0 && a('Without a shape that can be measured: {{n}}', { n: num(n.noGeometry) }),
      n.meshOnly > 0 && a('Same size, but drawn in another way: {{n}}', { n: num(n.meshOnly) }),
      !!n.notRecognised?.before && a('Only in the first one, and not recognised in the second: {{n}}', { n: num(n.notRecognised.before) }),
      !!n.notRecognised?.after && a('Only in the second one, and not recognised in the first: {{n}}', { n: num(n.notRecognised.after) }),
    ].filter(Boolean) as string[],
  }
}

/** On the plan, that is how it is looked at: nobody has checked that the north of the file is the real one. The same words as in the rounds. */
export function wayText(a: At, dir: string): string {
  switch (dir) {
    case 'up': return a('upwards')
    case 'down': return a('downwards')
    case 'N': return a('towards the top of the plan')
    case 'NE': return a('towards the top right of the plan')
    case 'E': return a('towards the right of the plan')
    case 'SE': return a('towards the bottom right of the plan')
    case 'S': return a('towards the bottom of the plan')
    case 'SW': return a('towards the bottom left of the plan')
    case 'W': return a('towards the left of the plan')
    case 'NW': return a('towards the top left of the plan')
    default: return ''
  }
}

type Text = ReturnType<typeof useRevisionText>
const NOTHING = '—'
export function changeText(a: At, text: Text, c: Pick<RoundChange, 'summary' | 'delta'>): string {
  const { key, params: p } = c.summary, say = (v: string | number): string => (v === NOTHING ? a('empty') : String(v))
  if (key === 'rotated_deg') return a('Turned {{n}}°', { n: text.num(Math.abs(Number(p.deg)), 1) })
  if (key === 'reshaped' && !c.delta?.sizeAfter) return a('Same size, but a hole or a part of it has moved')
  if (key === 'property_changed') return `${p.key}: ${say(p.before)} → ${say(p.after)}`
  return text.phrase({ summary: c.summary } as RevisionChange)
}
