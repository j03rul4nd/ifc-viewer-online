// What the two viewers of the round share: the embedded scene and its pictures.

import { useEffect, useState, type RefObject } from 'react'
import { wsLocale } from '../../../i18n'
import { viewerSrc } from '../../../studio/useViewer'
import { kindColour, type ShownKind } from '../../../../../lib/compare/revision-view'

// theme-allow-color: goes into the 3D scene and the saved pictures, not into the page
export const PAPER = '#f4f3f0'
const PAPERS = { light: PAPER, dark: '#1c1b18' } as const // theme-allow-color
export type SceneTheme = keyof typeof PAPERS
export const paperOf = (t: SceneTheme): string => PAPERS[t]
/** One element by itself. A face in the shade loses two thirds of its colour: over the dark it starts lighter, or it would be black on black. */
/** What happened to an element between two versions, in the colours of the comparison; over the dark, lighter for the same reason. */
export const changeInk = (k: ShownKind, t: SceneTheme): string => { const c = kindColour(k); return t === 'dark' ? `#${[1, 3, 5].map((i) => { const x = parseInt(c.slice(i, i + 2), 16); return Math.round(x + (255 - x) * 0.3).toString(16).padStart(2, '0') }).join('')}` : c }
export const hotOf = (t: SceneTheme): string => (t === 'dark' ? '#ff8a70' : '#d8432e') // theme-allow-color
const PICTURE_WIDTH = 1280
/** A big model takes minutes on a slow machine; past this the viewer is taken for dead. */
export const PATIENCE_MS = 300_000

/** The viewer without its opening shot (`article` has one, late: it would undo ours) and without checking again what is checked. */
export function sceneSrc(): string {
  const [path, search] = viewerSrc(wsLocale()).split('?'), q = new URLSearchParams(search)
  q.set('ui', 'kiosk'); q.set('autoframe', '0'); q.set('validate', '0')
  return `${path}?${q}`
}

/** The theme of the page: the 3D follows it. What is printed or sent is always on paper. */
export function useSceneTheme(): SceneTheme {
  const read = (): SceneTheme => (document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light'), [theme, set] = useState(read)
  useEffect(() => { const o = new MutationObserver(() => set(read())); o.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] }); set(read()); return () => o.disconnect() }, [])
  return theme
}

/**
 * The keys of the page go on working with the 3D in focus, which is another
 * window and keeps them for itself. True while it has the focus from the
 * keyboard: then it is seen, and it is whole on the screen.
 */
export function useFrameKeys(frame: RefObject<HTMLIFrameElement>, ready: boolean): boolean {
  const [on, set] = useState(false)
  useEffect(() => {
    const w = ready ? frame.current?.contentWindow : null
    if (!w) return
    let hand = 0
    const press = (): void => { hand = Date.now(); set(false) }
    const key = (e: KeyboardEvent): void => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.key === 'Tab' || (e.target as HTMLElement | null)?.closest?.('input, textarea, select, [contenteditable]')) return
      const same = new KeyboardEvent('keydown', { key: e.key, code: e.code, shiftKey: e.shiftKey, repeat: e.repeat, cancelable: true, bubbles: true })
      // From the document and up: a dialog listens there, and the page in the window.
      document.dispatchEvent(same)
      if (same.defaultPrevented) { e.preventDefault(); e.stopImmediatePropagation() }
    }
    const come = (): void => { if (Date.now() - hand < 400) return; set(true); frame.current?.parentElement?.scrollIntoView({ block: 'nearest' }) }, leave = (): void => set(false)
    try { w.addEventListener('pointerdown', press, true); w.addEventListener('keydown', key, true); w.addEventListener('focus', come); w.addEventListener('blur', leave) } catch { return }
    return () => { try { w.removeEventListener('pointerdown', press, true); w.removeEventListener('keydown', key, true); w.removeEventListener('focus', come); w.removeEventListener('blur', leave) } catch { /* gone with its page */ } }
  }, [frame, ready])
  return on
}
/** On top of the 3D, which draws over any outline of its own frame. */
export const FOCUS_RING = 'pointer-events-none absolute inset-0 rounded-[10px] border-2 border-[var(--accent)]'

/** Models open at once, and bytes of all of them. */
export const MANY = 6
export const roomNow = (): number => (((navigator as { deviceMemory?: number }).deviceMemory ?? 8) >= 8 ? 120e6 : 40e6)
/** Opening a model takes seconds and keeping it open takes memory: small ones all stay, of big ones only the last. */
export function extraOpen(open: ReadonlyArray<readonly [string, unknown]>, sizeOf: (id: string) => number): string[] {
  const room = roomNow(), out: string[] = []
  let sum = open.reduce((n, [id]) => n + sizeOf(id), 0)
  for (const [id] of open.slice(0, -2)) { if (open.length - out.length <= MANY && sum <= room) break; out.push(id); sum -= sizeOf(id) }
  return out
}

/** The canvas can be see-through, and JPEG turns that black: always on paper. */
export async function toJpeg(url: unknown): Promise<string | undefined> {
  if (typeof url !== 'string' || !url) return undefined
  try {
    const img = new Image(); img.src = url; await img.decode()
    const k = Math.min(1, PICTURE_WIDTH / img.width), c = document.createElement('canvas')
    c.width = Math.round(img.width * k); c.height = Math.round(img.height * k)
    const g = c.getContext('2d')!
    g.fillStyle = PAPER; g.fillRect(0, 0, c.width, c.height)
    g.drawImage(img, 0, 0, c.width, c.height)
    return c.toDataURL('image/jpeg', 0.85)
  } catch { return undefined }
}
