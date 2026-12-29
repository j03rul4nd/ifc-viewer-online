// Who says it. A plan is not what happened: only with the real days of the file a
// piece is finished; with the others it should be. It goes wherever something is
// counted, and in all that is taken away.

import type { Shown } from '../../../../lib/workspace/build/said'
import { fmtInt } from '../../ui'
import type { BuildWords } from './strings'

type Of = Pick<Shown, 'real' | 'from' | 'names' | 'mixed'>
/** Empty: it is what really happened. */
export const sayBasis = ({ t }: BuildWords, s: Of): string => (s.mixed ? t('By what each model says') : s.real ? '' : s.names ? t('In this order') : s.from === 'table' ? t('By the table') : s.from === 'property' ? t('By the property') : t('By the plan'))
export const sayCount = ({ many }: BuildWords, s: Of, n: number, m: number): string => many(s.mixed ? '{{n}} of {{m}} piece should be finished, by what each model says/{{n}} of {{m}} pieces should be finished, by what each model says' : s.real ? '{{n}} of {{m}} piece finished/{{n}} of {{m}} pieces finished' : s.names ? '{{n}} of {{m}} piece already there, in this order/{{n}} of {{m}} pieces already there, in this order'
  : s.from === 'table' ? '{{n}} of {{m}} piece should be finished, by the table/{{n}} of {{m}} pieces should be finished, by the table' : s.from === 'property' ? '{{n}} of {{m}} piece should be finished, by the property/{{n}} of {{m}} pieces should be finished, by the property'
    : '{{n}} of {{m}} piece should be finished, by the plan/{{n}} of {{m}} pieces should be finished, by the plan', n, { n: fmtInt(n), m: fmtInt(m) })
