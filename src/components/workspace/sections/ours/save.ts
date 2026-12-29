// Every change of these screens is kept as it is made, and goes back in one press.

import { useCallback, useState } from 'react'
import { change, loadCells, THEIRS_KEY, undoOf, type Changes } from '../../../../lib/workspace/theirs/store'
import { useTh } from '../../theirs/strings'

export interface Saved { /** False: there is no room, and nothing changed. */ save: (c: Changes, said: string, also?: () => unknown) => boolean; said: { text: string; undo?: () => void; bad?: boolean } | null; quiet: () => void }
export function useSave(key = THEIRS_KEY): Saved {
  const { t } = useTh(), [said, setSaid] = useState<Saved['said']>(null)
  const save = useCallback((c: Changes, text: string, /** What else has to go back with it. */ also?: () => unknown): boolean => {
    if (!Object.keys(c).length) return true
    const back = undoOf(loadCells(key), c)
    if (!change(c, key)) { setSaid({ text: t('It is not saved: this browser has no room left.'), bad: true }); return false }
    setSaid({ text, undo: () => { if (change(back, key)) { also?.(); setSaid({ text: t('As it was.') }) } } }); return true
  }, [key, t])
  return { save, said, quiet: useCallback(() => setSaid(null), []) }
}
