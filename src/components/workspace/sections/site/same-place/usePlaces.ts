// The places of a project, and the one that the address asks for. A photo that
// is deleted while it is seen, here or in another tab, leaves its place to the
// one beside it.

import { useEffect, useMemo, useRef, useState } from 'react'
import type { Viewpoint } from '../../../../../lib/evidence/same-place/viewpoints'
import type { Mark } from '../PlanView'
import type { Known } from '../PhotoPage'
import { shortText } from '../words'
import { insteadOf, placesOf, stoodOf, type Places } from './from'
import { markPlace } from './plan'
import { useP } from './strings'

export interface AtPlace { places: Places; place: Viewpoint | null; at: string; gone: boolean; mark: (m: Mark, hidden: boolean) => Mark }
export function usePlacesHere(known: ReadonlyMap<string, Known>, walked: { has: (id: string) => boolean }, spot: string | null, onAt: (id: string | null) => void): AtPlace {
  const { t, lang } = useP(), places = useMemo(() => placesOf(stoodOf(known.values(), walked)), [known, walked]), was = useRef<Viewpoint | null>(null), [gone, setGone] = useState('')
  const place = spot ? places.of(spot) : null, to = spot && !place && !known.has(spot) && was.current ? insteadOf(was.current, spot, places) : null
  if (place) was.current = place
  const go = useRef(onAt); go.current = onAt
  // Only one is left, or none: it is not a place any more.
  const over = !!spot && !place && !to && !!was.current?.list.some((s) => s.id === spot)
  useEffect(() => { if (to) { setGone(to); go.current(to) } }, [to]); useEffect(() => { if (over) { was.current = null; go.current(null) } }, [over])
  const mark = useMemo(() => (m: Mark, hidden: boolean): Mark => (hidden ? m : markPlace(m, places.of(m.id), (v) => { const l = known.get(v.last)?.when?.value; return t('{{n}} photos from here. The last one, {{day}}', { n: v.list.length, day: l ? shortText(l, lang) : t('No date') }) })), [places, known, t, lang])
  return { places, place, at: spot ?? '', gone: !!spot && gone === spot, mark }
}
