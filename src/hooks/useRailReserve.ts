import { useEffect } from 'react'

/**
 * Buttons standing on the right edge under the tool rail (the eye, the map's
 * compass) say how far up from the viewer's bottom they reach, and the rail ends
 * above the highest: what does not fit goes under its "More tools" button. Without any,
 * index.css reserves the camera button's own height.
 */
const reserves = new Map<string, number>()

export function useRailReserve(id: string, px: number | null): void {
  useEffect(() => {
    if (px === null) return
    const apply = (): void => {
      const root = document.documentElement.style
      if (reserves.size === 0) root.removeProperty('--viewport-chrome-clearance')
      else root.setProperty('--viewport-chrome-clearance', `${Math.max(...reserves.values())}px`)
    }
    reserves.set(id, px)
    apply()
    return () => { reserves.delete(id); apply() }
  }, [id, px])
}
