// What changed in an element. Of the directions only up and down are said: where
// to on the plan is seen in the picture beside it, and "towards the top of the
// plan" was read by two people as higher up.
import { useCallback } from 'react'
import { useRevisionText } from '../../../compare/useRevisionText'
import { lengthText } from '../../../../lib/workspace/round/length'
import { useC } from './clash/strings'

/** As everywhere else in the round: 90 cm, and not 900 mm here and 90 cm on the next card. */
const far = (mm: number, lang: string): string => lengthText(mm / 1000, lang)

export function useRoundText(): ReturnType<typeof useRevisionText> {
  const c = useC()
  return useRevisionText(useCallback((dir: string) => (dir === 'up' ? c('upwards') : dir === 'down' ? c('downwards') : ''), [c]), far)
}
