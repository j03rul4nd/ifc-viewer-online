import { useCallback, useRef, useState } from 'react'
import { loadViewerEngine, viewerEngine } from '../lib/viewer-engine'

/**
 * The app's current page. It turns to 'viewer' only once the 3D engine has loaded, so
 * whatever runs in that view finds the engine there, as if it had never been apart.
 * `opening` is true meanwhile; asking for another page cancels it.
 */
export function useViewerRoute<R extends string>(initial: () => R, onFail?: () => void): {
  route: R
  setRoute: (next: R | ((current: R) => R)) => void
  opening: boolean
} {
  const [route, show] = useState(initial)
  const [opening, setOpening] = useState(false)
  const wanted = useRef(route)
  const shown = useRef(route)
  const fail = useRef(onFail)
  fail.current = onFail

  const setRoute = useCallback((next: R | ((current: R) => R)): void => {
    // An updater sees the page on its way in: "stay in the viewer" holds while it opens.
    const target = typeof next === 'function' ? next(wanted.current) : next
    const go = (): void => { shown.current = target; setOpening(false); show(target) }
    if (target !== 'viewer' || viewerEngine()) { wanted.current = target; go(); return }
    if (wanted.current === target && shown.current !== target) return // already opening
    wanted.current = target
    setOpening(true)
    loadViewerEngine().then(
      () => { if (wanted.current === target) go() },
      () => {
        if (wanted.current !== target) return
        wanted.current = shown.current
        setOpening(false)
        fail.current?.()
      },
    )
  }, [])

  return { route, setRoute, opening }
}
