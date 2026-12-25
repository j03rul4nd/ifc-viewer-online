// What is looked for in a screen, as it is painted: by the place of each line of
// text and not by what the styles say. Runs inside the page, alone: nothing from
// outside. Returns the faults, each with the place it is in.
//
// wide     text wider than its box, or out of the screen
// sideways something that moves to the sides
// letters  letters cut above or below, or over the ones of the next line
// cut      text cut on purpose (… or a number of lines) that cannot be read whole
// overlap  two texts or two buttons in the same place
// covered  the end of the page, under something fixed
// small    on a phone, a target under 44 px
// contrast text under AA
// thin     a column so narrow that words go letter by letter
// raw      a value that is not for people: {{n}}, undefined, NaN
// unseen   what went wrong is told where nobody is looking

export function probe({ phone }) {
  const W = innerWidth, H = innerHeight, faults = [], style = new Map(), clipOf = new Map()
  const css = (e) => { let s = style.get(e); if (!s) style.set(e, (s = getComputedStyle(e))); return s }
  const dialogs = [...document.querySelectorAll('[role="dialog"], [aria-modal="true"]')].filter((e) => e.checkVisibility()), root = dialogs.at(-1) ?? document.body
  const flat = (t) => t.replace(/\s+/g, ' ').trim()

  const SR = new Map()
  /** Only for who listens: a box of one pixel. */
  const heard = (e) => { if (!e || e === document.documentElement) return false; let v = SR.get(e); if (v === undefined) { const s = css(e); v = (s.position === 'absolute' && (parseFloat(s.width) <= 1.5 || s.clipPath === 'inset(50%)')) || heard(e.parentElement); SR.set(e, v) } return v }
  const seen = (e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true, contentVisibilityAuto: true }) && !heard(e)

  /** The boxes that cut an element, from the inside out. One that is out of the flow is not cut by the boxes it left. */
  function clips(e) {
    if (clipOf.has(e)) return clipOf.get(e)
    const s = css(e), up = s.position === 'fixed' ? null : (() => { let p = e.parentElement; if (s.position === 'absolute') while (p && css(p).position === 'static' && css(p).transform === 'none') p = p.parentElement; return p })()
    const above = up && up !== document.documentElement ? clips(up) : []
    const x = s.overflowX !== 'visible', y = s.overflowY !== 'visible'
    let own = above
    if ((x || y) && e !== document.body) { const r = e.getBoundingClientRect(); own = [{ e, x, y, sx: /auto|scroll/.test(s.overflowX), sy: /auto|scroll/.test(s.overflowY), l: r.left + e.clientLeft, r: r.left + e.clientLeft + e.clientWidth, t: r.top + e.clientTop, b: r.top + e.clientTop + e.clientHeight }, ...above] }
    clipOf.set(e, own)
    return own
  }
  const fixedIn = new Map()
  /** The bar it is in, when it does not move with the page. */
  const layer = (e) => { if (!e || e === document.documentElement) return null; let v = fixedIn.get(e); if (v === undefined) { v = /fixed|sticky/.test(css(e).position) ? e : layer(e.parentElement); fixedIn.set(e, v) } return v }

  const where = (e) => {
    const box = e.closest('[data-testid], header, nav, main, [role="dialog"]'), id = box?.dataset.testid ?? box?.getAttribute('role') ?? box?.tagName.toLowerCase() ?? ''
    const tag = (x) => `${x.tagName.toLowerCase()}${typeof x.className === 'string' ? x.className.split(/\s+/).filter((c) => /^[a-z][\w-]*$/.test(c)).slice(0, 2).map((c) => `.${c}`).join('') : ''}`, chain = []
    for (let x = e; x && x !== box && chain.length < 3; x = x.parentElement) chain.unshift(tag(x))
    return `${id} › ${chain.join(' ')}`
  }
  const say = (kind, e, detail, text = '') => { const r = e.getBoundingClientRect(); faults.push({ kind, where: where(e), detail, text: flat(text || e.innerText || e.getAttribute('aria-label') || e.placeholder || '').slice(0, 70), at: [r.left, r.top + scrollY, r.width, r.height].map(Math.round) }) }

  // ── Letters ─────────────────────────────────────────────────────────────────
  const pen = document.createElement('canvas').getContext('2d'), inks = new Map()
  /** How far the letters go over and under the line they stand on, and the top of their line box. */
  function ink(text, s) {
    const font = `${s.fontStyle} ${s.fontWeight} ${s.fontSize} ${s.fontFamily}`, key = `${font}|${text}`
    let v = inks.get(key)
    if (!v) { pen.font = font; const m = pen.measureText(text); v = { up: m.actualBoundingBoxAscent, down: m.actualBoundingBoxDescent, top: m.fontBoundingBoxAscent, w: m.width }; inks.set(key, v) }
    return v
  }

  // ── Every line of text there is ─────────────────────────────────────────────
  const lines = [], cuts = [], whole = [], walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), range = document.createRange()
  for (let node = walk.nextNode(); node; node = walk.nextNode()) {
    const e = node.parentElement, text = node.data
    if (!text.trim() || /^(SCRIPT|STYLE|NOSCRIPT|OPTION|TEXTAREA|TITLE)$/.test(e.tagName) || !seen(e)) continue
    range.selectNodeContents(node)
    const s = css(e), rects = []
    for (const r of range.getClientRects()) { if (r.width < 0.5) continue; const last = rects.at(-1); if (last && Math.abs(last.top - r.top) < 2) { last.left = Math.min(last.left, r.left); last.right = Math.max(last.right, r.right) } else rects.push({ left: r.left, right: r.right, top: r.top, bottom: r.bottom }) }
    if (!rects.length) continue
    if (/\{\{|\}\}|\bundefined\b|\bNaN\b|Invalid Date|\[object/.test(text)) say('raw', e, flat(text).slice(0, 60))
    const svg = !!e.closest('svg'), i = ink(flat(text), s), box = clips(e), clamp = box.find((c) => css(c.e).textOverflow === 'ellipsis' || css(c.e).webkitLineClamp !== 'none')
    let hidden = false, told = false
    let block = e; while (css(block).display.startsWith('inline') && css(block).display !== 'inline-block' && css(block).display !== 'inline-flex' && css(block).display !== 'inline-grid' && block.parentElement) block = block.parentElement
    const b = block.getBoundingClientRect()
    rects.forEach((r, k) => {
      const base = r.top + i.top, top = svg ? r.top : base - i.up, bottom = svg ? r.bottom : base + i.down
      let shown = true, l = r.left, rr = r.right
      for (const c of box) {
        if (c.x && (r.right > c.r + 1.5 || r.left < c.l - 1.5)) { if (c.sx && !clamp) { /* told by what moves */ } else if (clamp) hidden = true; else if (!told) { told = true; say('wide', e, `cut ${Math.round(Math.max(r.right - c.r, c.l - r.left))} px by ${where(c.e)}`, text) } }
        if (c.y && !c.sy) {
          if (r.top >= c.b - 1 || r.bottom <= c.t + 1) { shown = false; if (clamp) hidden = true; else if (c.b - c.t > 1 && !told) { told = true; say('wide', e, 'a line does not show', text) } } else if ((bottom > c.b + 0.75 || top < c.t - 0.75) && !told) {
            // Of the whole text: a line of its own may not have the letter that goes down.
            told = true; say('letters', e, `${(bottom > c.b ? bottom - c.b : c.t - top).toFixed(1)} px cut ${bottom > c.b ? 'below' : 'above'}`, text)
          }
        }
        l = c.x ? Math.max(l, c.l) : l; rr = c.x ? Math.min(rr, c.r) : rr
      }
      if (!told && !hidden && !box.some((c) => c.sx) && (r.right > W + 1 || r.left < -1)) { told = true; say('wide', e, `out of the screen ${Math.round(Math.max(r.right - W, -r.left))} px`, text) }
      if (!told && !hidden && !svg && b.width > 2 && (r.right > b.right + 1.5 || r.left < b.left - 1.5)) { told = true; say('wide', e, `wider than its box by ${Math.round(Math.max(r.right - b.right, b.left - r.left))} px`, text) }
      if (!told && !hidden && !svg && css(block).display !== 'contents' && b.height > 2 && k === rects.length - 1 && bottom > b.bottom + 1.5 && parseFloat(css(block).height) > 0) { told = true; say('letters', e, `goes out of its box by ${(bottom - b.bottom).toFixed(1)} px`, text) }
      if (k && !told && rects[k - 1].base !== undefined) { const over = rects[k - 1].low - top; if (over > 1 && Math.abs(rects[k - 1].top - r.top) > 2) { told = true; say('letters', e, `two lines over each other by ${over.toFixed(1)} px`, text) } }
      r.base = base; r.low = bottom
      if (shown && rr - l > 1) lines.push({ e, text, l, r: rr, t: Math.max(top, r.top), b: Math.min(bottom, r.bottom), scroll: box.find((c) => c.sy)?.e, layer: layer(e) })
    })
    // A word that fits in twelve letters and is cut into pieces: the column is too narrow, not the word too long.
    if (rects.length > 2 && !told && !hidden && flat(text).length / rects.length < 6 && /[\p{Script=Latin}]{6}/u.test(text)) say('thin', e, `${flat(text).length} letters in ${rects.length} lines`, text)
    if (hidden) cuts.push({ e: clamp.e, text: flat(clamp.e.textContent) }); else whole.push(flat(e.textContent))
  }

  // ── Cut on purpose ──────────────────────────────────────────────────────────
  for (const c of new Map(cuts.map((x) => [x.e, x])).values()) {
    if (whole.some((t) => t.includes(c.text))) continue
    const tip = c.e.closest('[title]'), press = c.e.closest('button, a, summary, [role="button"]')
    if (press) say('cut?', c.e, `whole only by pressing${tip ? ', or with the mouse over it' : ''}`, c.text)
    else say('cut', c.e, tip && flat(tip.title).includes(c.text) ? 'whole only with the mouse over it: not by keyboard or touch' : 'cannot be read whole', c.text)
  }

  // ── Fields ──────────────────────────────────────────────────────────────────
  for (const e of root.querySelectorAll('input, select, textarea')) {
    if (!seen(e) || /^(checkbox|radio|hidden|file|range|color)$/.test(e.type)) continue
    const s = css(e), room = e.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight), high = e.clientHeight - (e.tagName === 'TEXTAREA' ? 0 : 0), text = e.tagName === 'SELECT' ? e.selectedOptions[0]?.text ?? '' : e.value || e.placeholder || ''
    if (!text) continue
    const i = ink(flat(text), s)
    if (e.tagName !== 'TEXTAREA' && i.up + i.down > high + 0.5) say('letters', e, `taller than its field: ${(i.up + i.down).toFixed(1)} of ${high} px`, text)
    if (e.tagName === 'INPUT' && !e.value && i.w > room + 1) say('cut', e, `what it asks for is ${Math.round(i.w - room)} px wider than the field`, text)
    if (e.tagName === 'SELECT' && i.w > room - 16) say('cut?', e, `whole only when it is opened: ${Math.round(i.w)} in ${Math.round(room - 16)} px`, text)
  }

  // ── To the sides ────────────────────────────────────────────────────────────
  for (const e of [document.scrollingElement, ...root.querySelectorAll('*')]) {
    if (e.scrollWidth <= e.clientWidth + 1 || (e !== document.scrollingElement && !/auto|scroll/.test(css(e).overflowX)) || !e.clientWidth || (e !== document.scrollingElement && !seen(e)) || /^(INPUT|TEXTAREA|SELECT)$/.test(e.tagName)) continue
    say('sideways', e, `${e.scrollWidth} px in ${e.clientWidth}`)
  }

  // ── What can be pressed ─────────────────────────────────────────────────────
  const PRESS = 'button, a[href], input:not([type="hidden"]), select, textarea, summary, [role="button"], [role="tab"], [role="switch"], [tabindex="0"]'
  const controls = [...root.querySelectorAll(PRESS)].filter((e) => { if (!e.checkVisibility({ visibilityProperty: true, contentVisibilityAuto: true }) || heard(e)) return false; const r = e.getBoundingClientRect(); return r.width > 1 && r.height > 1 })
  /** Where a finger can fall: the element, what its styles add around it, and its label. */
  function reach(e) {
    const r = e.getBoundingClientRect(), out = { l: r.left, r: r.right, t: r.top, b: r.bottom }
    const add = (l, t, w, h) => { out.l = Math.min(out.l, l); out.t = Math.min(out.t, t); out.r = Math.max(out.r, l + w); out.b = Math.max(out.b, t + h) }
    for (const x of ['::before', '::after']) {
      const s = getComputedStyle(e, x)
      if (s.content === 'none' || s.position !== 'absolute') continue
      let from = e; while (from && css(from).position === 'static') from = from.parentElement
      const f = (from ?? document.body).getBoundingClientRect(), n = (v) => parseFloat(v) || 0
      add(f.left + n(s.left) + (from?.clientLeft ?? 0), f.top + n(s.top) + (from?.clientTop ?? 0), n(s.width), n(s.height))
    }
    for (const l of e.labels ?? []) { const b = l.getBoundingClientRect(); add(b.left, b.top, b.width, b.height) }
    return out
  }
  if (phone) for (const e of controls) {
    if (e.disabled && e.tagName !== 'BUTTON') continue
    // A link in the middle of a sentence is as tall as its line.
    const p = e.parentElement, inline = /^(A|BUTTON)$/.test(e.tagName) && css(e).display.startsWith('inline') && css(p).display !== 'flex' && [...p.childNodes].some((n) => n !== e && n.nodeType === 3 && /\p{L}/u.test(n.data))
    if (inline) continue
    const r = reach(e), w = r.r - r.l, h = r.b - r.t
    if (w < 43.5 || h < 43.5) say('small', e, `${Math.round(w)} × ${Math.round(h)} px`)
  }

  // ── One over another ────────────────────────────────────────────────────────
  const boxes = controls.filter((e) => seen(e)).flatMap((e) => { const r = e.getBoundingClientRect(); let l = r.left, t = r.top, rr = r.right, b = r.bottom; for (const c of clips(e)) { if (c.x) { l = Math.max(l, c.l); rr = Math.min(rr, c.r) } if (c.y && !c.sy) { t = Math.max(t, c.t); b = Math.min(b, c.b) } } return rr - l > 2 && b - t > 2 ? [{ e, l, r: rr, t, b, scroll: clips(e).find((c) => c.sy)?.e, layer: layer(e), box: true }] : [] })
  const all = [...lines, ...boxes].sort((a, b) => a.t - b.t), pairs = new Set()
  for (let i = 0; i < all.length; i++) for (let k = i + 1; k < all.length && all[k].t < all[i].b - 2; k++) {
    const a = all[i], b = all[k]
    // What moves in another box is not over it for long, and what is out of sight is as true as what is not.
    if (a.layer !== b.layer || a.scroll !== b.scroll || a.e === b.e || a.e.contains(b.e) || b.e.contains(a.e)) continue
    const w = Math.min(a.r, b.r) - Math.max(a.l, b.l), h = Math.min(a.b, b.b) - Math.max(a.t, b.t)
    // The place to press can be larger than what is seen of it: over a text, it has to take a part of its letters.
    if (w <= 2 || h <= (a.box === b.box ? 2 : 0.5 * Math.min(a.b - a.t, b.b - b.t))) continue
    const key = `${where(a.e)}|${where(b.e)}`
    if (pairs.has(key)) continue
    pairs.add(key); say('overlap', b.e, `${Math.round(w)} × ${Math.round(h)} px over ${where(a.e)} «${flat(a.text ?? a.e.innerText ?? '').slice(0, 30)}»`, b.text)
  }

  // ── Contrast ────────────────────────────────────────────────────────────────
  const dot = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true }), colours = new Map()
  const rgba = (c) => { let v = colours.get(c); if (!v) { dot.clearRect(0, 0, 1, 1); dot.fillStyle = c; dot.fillRect(0, 0, 1, 1); const d = dot.getImageData(0, 0, 1, 1).data; v = [d[0], d[1], d[2], d[3] / 255]; colours.set(c, v) } return v }
  const over = (a, b) => [0, 1, 2].map((k) => a[k] * a[3] + b[k] * (1 - a[3])).concat(1)
  const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4 }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b) }
  const grounds = new Map()
  /** Null over a picture: nobody can say from the styles. */
  const ground = (e) => { if (!e) return [255, 255, 255, 1]; if (grounds.has(e)) return grounds.get(e); const s = css(e), c = rgba(s.backgroundColor); let v; if (s.backgroundImage !== 'none') v = null; else if (c[3] === 1) v = c; else { const u = ground(e.parentElement); v = u && over(c, u) } grounds.set(e, v); return v }
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05) }
  const looked = new Set()
  for (const { e, text } of lines) {
    if (looked.has(e) || e.closest('svg') || e.closest(':disabled, [aria-disabled="true"]') || !/[\p{L}\p{N}]/u.test(text)) continue
    looked.add(e)
    const s = css(e), g = ground(e)
    if (!g) continue
    let dim = 1; for (let x = e; x; x = x.parentElement) dim *= Number(css(x).opacity)
    const c = rgba(s.color), big = parseFloat(s.fontSize) >= 24 || (parseFloat(s.fontSize) >= 18.66 && Number(s.fontWeight) >= 700), r = ratio(over([c[0], c[1], c[2], c[3] * dim], g), g)
    if (r < (big ? 3 : 4.5) - 0.02) say('contrast', e, `${r.toFixed(2)} to 1`, text)
  }
  for (const e of root.querySelectorAll('input[placeholder], textarea[placeholder]')) { const g = seen(e) && !e.disabled && !e.value && ground(e); if (g) { const r = ratio(over(rgba(getComputedStyle(e, '::placeholder').color), g), g); if (r < 4.48) say('contrast', e, `${r.toFixed(2)} to 1, what the field asks for`) } }

  // ── The end of the page ─────────────────────────────────────────────────────
  if (!dialogs.length) {
    const bars = [...document.querySelectorAll('body *')].filter((e) => css(e).position === 'fixed' && e.checkVisibility() && css(e).pointerEvents !== 'none').map((e) => [e, e.getBoundingClientRect()]).filter(([, r]) => r.height > 20 && r.height < H / 2 && r.width > W / 3)
    if (bars.length) {
      let sc = root.querySelector('main') ?? root; while (sc && sc !== document.scrollingElement && !(sc.scrollHeight > sc.clientHeight + 1 && /auto|scroll/.test(css(sc).overflowY))) sc = sc.parentElement
      sc ??= document.scrollingElement
      const at = sc.scrollTop; sc.scrollTop = 1e7
      for (const l of lines) { if (l.layer) continue; const n = l.e.getBoundingClientRect(), hit = bars.find(([b, r]) => !b.contains(l.e) && n.bottom > r.top + 2 && n.top < r.bottom - 2 && n.right > r.left + 2 && n.left < r.right - 2 && n.bottom > H * 0.5); if (hit) { say('covered', l.e, `under ${where(hit[0])}`, l.text); break } }
      sc.scrollTop = at
    }
  }
  for (const e of root.querySelectorAll('[role="alert"]')) {
    if (!e.innerText?.trim() || !seen(e)) continue
    const r = e.getBoundingClientRect(), x = Math.min(W - 2, Math.max(1, r.left + 8)), y = r.top + Math.min(r.height / 2, 9), top = y > 0 && y < H ? document.elementFromPoint(x, y) : null
    if (!top || !(e.contains(top) || top.contains(e))) say('unseen', e, 'out of sight, and it says what went wrong')
  }
  return faults
}

/** What the keyboard finds: every control before it is reached, to compare. */
export function rest() {
  const look = (e, s = getComputedStyle(e)) => [s.outlineStyle === 'none' ? '' : `${s.outlineWidth} ${s.outlineColor}`, s.boxShadow, s.borderColor, s.backgroundColor, s.textDecorationLine].join('|')
  // Where a dialog put it is where it starts.
  const at = document.activeElement; at?.blur?.(); window.__steps = new Map()
  const all = [...document.querySelectorAll('button, a[href], input:not([type="hidden"]), select, textarea, summary, iframe, [tabindex="0"]')]
  window.__rest = new Map(all.map((e) => [e, [look(e), look(e, getComputedStyle(e, '::before')), e.parentElement ? look(e.parentElement) : '', e.nextElementSibling ? look(e.nextElementSibling) : ''].join('~')]))
  window.__look = (e) => [look(e), look(e, getComputedStyle(e, '::before')), e.parentElement ? look(e.parentElement) : '', e.nextElementSibling ? look(e.nextElementSibling) : ''].join('~')
  if (at && at !== document.body) at.focus()
}
/** Where the keyboard is now. `fault`: it cannot be seen there. */
export function reached() {
  const e = document.activeElement
  if (!e || e === document.body) return null
  const seen = e.checkVisibility({ visibilityProperty: true }), r = e.getBoundingClientRect(), text = (e.getAttribute('aria-label') ?? e.innerText ?? e.placeholder ?? '').replace(/\s+/g, ' ').trim().slice(0, 60)
  const box = e.closest('[data-testid], header, nav, main, [role="dialog"]'), where = `${box?.dataset.testid ?? box?.tagName.toLowerCase() ?? ''} › ${e.tagName.toLowerCase()}`
  let fault = '', near = e
  const same = window.__rest?.get(e) === window.__look?.(e)
  while (same && near && near !== document.body && !near.matches(':has(:focus-visible)')) near = near.parentElement
  // A label drawn around a hidden control shows the ring in its place.
  const ring = (x) => { const s = getComputedStyle(x); return (s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0) || s.boxShadow !== 'none' }
  const label = e.labels?.[0], around = label && (ring(label) || [...label.children].some(ring))
  if (e.tagName !== 'IFRAME' && same && !around) fault = 'nothing changes when the keyboard gets here'
  else if (seen && (r.bottom < 1 || r.top > innerHeight - 1 || r.right < 1 || r.left > innerWidth - 1)) fault = 'it is out of the screen'
  else if (!seen || r.width < 1) fault = 'it is on something that is not shown'
  else { const x = Math.min(innerWidth - 2, Math.max(1, r.left + r.width / 2)), y = Math.min(innerHeight - 2, Math.max(1, r.top + Math.min(r.height / 2, 20))), top = document.elementFromPoint(x, y); if (top && !e.contains(top) && !top.contains(e) && !e.labels?.[0]?.contains(top)) { let p = top; while (p && !/fixed|sticky/.test(getComputedStyle(p).position)) p = p.parentElement; if (p && !p.contains(e)) fault = `it is under ${p.dataset.testid ?? p.tagName.toLowerCase()}` } }
  const n = window.__steps, id = n.get(e) ?? n.size
  n.set(e, id)
  return { id, where, text, fault }
}
/** The ones the keyboard never got to. */
export const missed = () => [...(window.__rest?.keys() ?? [])].filter((e) => { const d = document.querySelector('[role="dialog"], [aria-modal="true"]'); return !window.__steps?.has(e) && e.isConnected && (!d || d.contains(e)) && !e.disabled && e.tabIndex >= 0 && e.tagName !== 'IFRAME' && e.checkVisibility({ visibilityProperty: true, contentVisibilityAuto: true }) && !(e.type === 'radio' && e.name) }).map((e) => (e.getAttribute('aria-label') ?? e.innerText ?? e.tagName).replace(/\s+/g, ' ').trim().slice(0, 60))
