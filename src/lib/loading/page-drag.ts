// A picture dragged off the page itself also says "Files" (the browser offers it
// as one), like a file from the desktop. Only the page's own drags fire
// `dragstart`, so that is what tells them apart.

let own = false
let watching = false

/** Start listening (once per page). */
export function watchPageDrags(): void {
  if (watching || typeof window === 'undefined') return
  watching = true
  window.addEventListener('dragstart', () => { own = true }, true)
  window.addEventListener('dragend', () => { own = false }, true)
}

/** Is what is being dragged something of this page: a picture, a link, selected text? */
export const isPageDrag = (): boolean => own
