// What is known of a cover, once it is near the screen and while it is there.

import { useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { useTheme } from '../../theme/ThemeProvider'
import type { State, Watch } from '../../lib/covers/covers'
import { nameOf, type CoverOf } from '../../lib/covers/recipes'

/** `soon`: how far from the screen it starts to be asked for. */
export function useNear(el: RefObject<Element | null>, soon = '240px'): boolean {
  const [near, set] = useState(typeof IntersectionObserver === 'undefined')
  useEffect(() => {
    if (!el.current || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver((l) => set(l[l.length - 1].isIntersecting), { rootMargin: soon }); io.observe(el.current); return () => io.disconnect()
  }, [el, soon])
  return near
}
/** Light or dark. A piece of a page drawn alone has no theme around it: light. */
export function useMood(): 'light' | 'dark' { try { return useTheme().resolvedTheme } catch { return 'light' } }
export function useCoverOf(of: CoverOf | null, near: boolean, /** The big one of a page. */ big = false): { state: State; ask: () => void } {
  const resolvedTheme = useMood(), name = of ? nameOf(of) : '', [state, set] = useState<State>({ is: 'looking' }), w = useRef<Watch | null>(null), last = useRef(of), wanted = useRef(false); last.current = of
  // Once it is here it stays, also when it leaves the screen.
  const here = useRef(''), id = `${name}|${resolvedTheme}`
  useEffect(() => {
    const o = last.current; if (!o || (!near && here.current !== id)) return
    let live = true, stop = (): void => undefined
    if (here.current !== id) set({ is: 'looking' })
    void import('../../lib/covers/covers').then((m) => { if (!live) return; const x = m.watch(o, resolvedTheme, (s) => { if (s.is === 'here') here.current = id; if (live) set(s) }, big); w.current = x; if (wanted.current) x.ask(); stop = x.stop; m.sweepOnce() }).catch(() => { if (live) set({ is: 'none', why: 'failed' }) })
    return () => { live = false; stop(); w.current = null }
  }, [id, near, resolvedTheme, big])
  return { state: of ? state : { is: 'none', why: 'nothing' }, ask: () => { wanted.current = true; w.current?.ask() } }
}
export function useUrl(b: Blob | undefined, /** What says that two blobs are the same picture: when its clip comes, the photo does not blink. */ same?: string): string | undefined {
  const kept = useRef<{ b: Blob; same?: string }>()
  if (b && !(kept.current && same !== undefined && kept.current.same === same)) kept.current = { b, same }
  const blob = b ? kept.current!.b : undefined, u = useMemo(() => (blob ? URL.createObjectURL(blob) : undefined), [blob]), old = useRef<string>(), going = useRef<ReturnType<typeof setTimeout>>()
  // Kept until the next one is on the screen: without a flash.
  useEffect(() => { if (old.current && old.current !== u) { const x = old.current; setTimeout(() => URL.revokeObjectURL(x), 500) } old.current = u }, [u])
  useEffect(() => { clearTimeout(going.current); return () => { going.current = setTimeout(() => { if (old.current) URL.revokeObjectURL(old.current) }, 500) } }, [])
  return u
}
