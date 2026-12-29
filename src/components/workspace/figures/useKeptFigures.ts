import { useMemo } from 'react'
import { usePlaces } from '../../../lib/evidence/rows'
import { HOME, keptOf, type Kept } from '../../../lib/workspace/figures/keep'
import { wsLocale } from '../i18n'

/** Null while they are being read. `ok` false: they could not be read, which is not that there are none. */
export function useKeptFigures(): { list: Kept[]; ok: boolean } | null { const p = usePlaces(HOME); return useMemo(() => (p === 'loading' ? null : { list: keptOf(p.rows, wsLocale()), ok: p.ok }), [p]) }
