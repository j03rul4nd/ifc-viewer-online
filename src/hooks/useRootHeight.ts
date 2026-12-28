import { useCallback, useRef } from 'react'

/**
 * Tells the page how tall an overlay is, as a custom property of the root, so what
 * stands beside it in the same corner keeps clear of it whatever its language, its
 * credit or its number of rows. Give the result as `ref`; null for "not here".
 */
export function useRootHeight(name: `--${string}`, gapPx = 0): (el: HTMLElement | null) => void {
  const seen = useRef<ResizeObserver | null>(null)
  return useCallback((el) => {
    seen.current?.disconnect()
    seen.current = null
    const root = document.documentElement.style
    if (!el || typeof ResizeObserver === 'undefined') { root.removeProperty(name); return }
    const say = (): void => root.setProperty(name, `${Math.ceil(el.offsetHeight) + gapPx}px`)
    say()
    seen.current = new ResizeObserver(say)
    seen.current.observe(el)
  }, [name, gapPx])
}
