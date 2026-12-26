/** A menu of the top bar closes when one goes elsewhere: it stayed over the button that was wanted next. */
export function leaveClosesIt(): () => void {
  const open = (): HTMLDetailsElement[] => [...document.querySelectorAll<HTMLDetailsElement>('details[data-floating][open]')]
  const out = (e: Event): void => { for (const d of open()) if (!(e.target instanceof Node && d.contains(e.target))) d.open = false }
  const esc = (e: KeyboardEvent): void => { if (e.key === 'Escape') for (const d of open()) { const had = d.contains(document.activeElement); d.open = false; if (had) d.querySelector('summary')?.focus() } }
  document.addEventListener('pointerdown', out, true); document.addEventListener('focusin', out); document.addEventListener('keydown', esc)
  return () => { document.removeEventListener('pointerdown', out, true); document.removeEventListener('focusin', out); document.removeEventListener('keydown', esc) }
}
