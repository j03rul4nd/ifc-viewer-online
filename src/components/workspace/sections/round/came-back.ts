// Coming back from a version, the keyboard is where it was: on the line it left by.

import { useEffect } from 'react'

let last = ''
export const leaving = (id: string): void => { last = id }

/** `ready`: the lines are on screen. Only when the focus is nowhere: whoever came by the menu has it there. */
export function useCameBack(ready: boolean): void {
  useEffect(() => {
    if (!ready || !last) return
    const to = document.querySelector<HTMLElement>(`[data-from="${CSS.escape(last)}"] button`)
    if (!to) return
    last = ''
    if (document.activeElement === document.body) to.focus()
  }, [ready])
}
