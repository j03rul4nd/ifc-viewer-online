// What changed in an element, with the directions said as in the rest of the
// round: on the plan. "East" was the y axis of the file, and nobody had checked
// that its north is the real one.
import { useCallback } from 'react'
import { useRevisionText } from '../../../compare/useRevisionText'
import { lengthText } from '../../../../lib/workspace/round/length'
import type { Way } from '../../../../lib/workspace/round-affected/types'
import { wayText } from './clash/affected-words'
import { useC } from './clash/strings'

const WAYS: Record<string, Way> = { N: 0, NE: 1, E: 2, SE: 3, S: 4, SW: 5, W: 6, NW: 7, up: 'up', down: 'down' }

/** As everywhere else in the round: 90 cm, and not 900 mm here and 90 cm on the next card. */
const far = (mm: number, lang: string): string => lengthText(mm / 1000, lang)

export function useRoundText(): ReturnType<typeof useRevisionText> {
  const c = useC()
  return useRevisionText(useCallback((dir: string) => wayText(c, WAYS[dir]), [c]), far)
}
