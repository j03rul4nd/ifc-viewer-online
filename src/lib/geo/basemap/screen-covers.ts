// ─── screen-covers ────────────────────────────────────────────────────────────
// What of the 3D view is under the interface: panels, buttons, the bar at the
// bottom of a phone. The canvas runs beneath all of it, so a map name placed
// by the canvas's size alone came out from under a panel cut in half.
//
// Found by looking at the page instead of a list each panel must join: a panel
// nobody listed would cut names again.

/** A rectangle over the view, CSS px from its top left: [left, top, right, bottom]. */
export type Cover = [number, number, number, number]

/** Something this much of the view's size is a layer over it, not a panel. */
const LAYER_SHARE = 0.9
/** How long a reading of the page holds. */
export const COVERS_MS = 500

const PAINTS_BY_ITSELF = new Set(['IMG', 'CANVAS', 'VIDEO', 'IFRAME'])

function paints(el: Element, style: CSSStyleDeclaration): boolean {
  if (PAINTS_BY_ITSELF.has(el.tagName)) return true
  if (style.backgroundImage && style.backgroundImage !== 'none') return true
  const bg = style.backgroundColor
  // Computed transparent is "rgba(0, 0, 0, 0)"; newer colour spaces write "/ 0)".
  return !!bg && bg !== 'transparent' && !/(,\s*0\)|\/\s*0\))$/.test(bg)
}

/** Everything that hides part of `canvas`, outermost boxes only. */
export function findCovers(canvas: HTMLElement): Cover[] {
  const view = canvas.getBoundingClientRect()
  const covers: Cover[] = []
  if (!(view.width > 0 && view.height > 0)) return covers
  const walk = (parent: Element): void => {
    for (const el of Array.from(parent.children)) {
      if (el === canvas) continue
      if (el.contains(canvas)) { walk(el); continue }
      const r = el.getBoundingClientRect()
      const apart = r.right <= view.left || r.left >= view.right || r.bottom <= view.top || r.top >= view.bottom
      // An empty box may still hold positioned children; a box elsewhere rarely does.
      if (r.width > 0 && r.height > 0 && apart) continue
      const style = getComputedStyle(el)
      if (style.display === 'none' || style.opacity === '0') continue
      const layer = r.width >= view.width * LAYER_SHARE && r.height >= view.height * LAYER_SHARE
      if (!apart && !layer && style.visibility !== 'hidden' && paints(el, style)) {
        covers.push([r.left - view.left, r.top - view.top, r.right - view.left, r.bottom - view.top])
        continue
      }
      walk(el)
    }
  }
  walk(document.body)
  return covers
}

/** `findCovers`, read again at most every COVERS_MS. */
export function createCovers(canvas: HTMLElement): () => readonly Cover[] {
  let at = -Infinity
  let covers: Cover[] = []
  return () => {
    const now = performance.now()
    if (now - at >= COVERS_MS) {
      at = now
      const next = findCovers(canvas)
      // The same array while nothing moved, so whoever asks can tell.
      if (String(next) !== String(covers)) covers = next
    }
    return covers
  }
}
