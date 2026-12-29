// What the eye sees of the scale (docs/CRAFT.md): the letter sizes, the radii and
// the heights of the controls of the page in front, by their computed style. The
// guard counts the sources; scale.css repaints them, and only this tells the truth.
//
// In the console of the browser: paste the function and call it. Pages are added
// up with `sum`. A pill or a circle is one shape, whatever its size.

export function measure() {
  const root = document.querySelector('#workspace-main')?.parentElement?.parentElement ?? document.body, out = { size: {}, radius: {}, height: {} }
  const add = (o, k) => { o[k] = (o[k] ?? 0) + 1 }, clear = (c) => c === 'transparent' || /,\s*0\)$/.test(c) || / \/ 0\)$/.test(c)
  for (const e of root.querySelectorAll('*')) {
    if (e.closest('svg, canvas, [data-cover-card] img') && e.tagName !== 'svg') continue
    const b = e.getBoundingClientRect(); if (b.width < 2 || b.height < 2 || e.tagName === 'svg') continue
    const c = getComputedStyle(e); if (c.visibility === 'hidden' || c.clip === 'rect(0px, 0px, 0px, 0px)') continue
    if ([...e.childNodes].some((n) => n.nodeType === 3 && n.data.trim()) || (/^(INPUT|SELECT|TEXTAREA)$/.test(e.tagName) && !/checkbox|radio/.test(e.type))) add(out.size, parseFloat(c.fontSize))
    const drawn = !clear(c.backgroundColor) || (parseFloat(c.borderTopWidth) > 0 && !clear(c.borderTopColor)) || c.boxShadow !== 'none'
    const r = parseFloat(c.borderTopLeftRadius) || 0
    if (drawn && r > 0) add(out.radius, c.borderTopLeftRadius.endsWith('%') || r >= b.height / 2 - 0.5 ? 'round' : r)
    if (drawn && /^(BUTTON|SELECT|INPUT)$/.test(e.tagName) && !/checkbox|radio|file|range/.test(e.type) && b.height >= 20 && b.height <= 60) add(out.height, Math.round(b.height))
  }
  return out
}
export const sum = (l) => l.reduce((a, b) => { for (const k of Object.keys(b)) for (const [v, n] of Object.entries(b[k])) (a[k] ??= {})[v] = ((a[k] ??= {})[v] ?? 0) + n; return a }, {})
