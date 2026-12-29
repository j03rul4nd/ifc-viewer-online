// What a person answered, in words. Always as what they say: only a version, or
// somebody here, says that a problem is solved.

import type { Said } from '../../../../../lib/workspace/decide/types'
import type { Tr } from '../../../../../lib/workspace/round-send/strings'

/** For a line that already says who: "Says it is done". */
export const whatText = (s: Tr, x: Pick<Said, 'what'>): string => (x.what === 'done' ? s('Says it is done') : x.what === 'not-mine' ? s('Says it is not theirs') : s('Wants to talk about it'))
/** With who and in which version: "Marta says it is done (v3)". `now`: the version that still has it, only when that is known (Checked.still). */
export function saidText(s: Tr, x: Pick<Said, 'what' | 'by' | 'label'>, now?: string): string {
  const who = x.by || s('Somebody'), label = x.label
  if (now && x.what === 'done') return s('{{who}} said it was done in {{label}}. In {{now}} it is still there.', { who, label, now })
  return x.what === 'done' ? s('{{who}} says it is done ({{label}})', { who, label }) : x.what === 'not-mine' ? s('{{who}} says it is not theirs ({{label}})', { who, label }) : s('{{who}} wants to talk about it ({{label}})', { who, label })
}
