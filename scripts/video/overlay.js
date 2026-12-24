// In-page overlay for launch recordings: a soft cursor that follows the real
// mouse, a ripple on every press, burned-in captions, a key badge, a spotlight
// and the end card. Injected with addInitScript, so it survives navigations.
// It lives on <html>, outside <body>, so a zoom of the page does not move it.
// Colours come from the app's own CSS variables (light theme of the app).
(() => {
  if (window.__lv) return
  const css = `
  #lv-root{position:fixed;inset:0;pointer-events:none;z-index:2147483647;font-family:Geist,'Noto Sans JP','Noto Sans SC','Noto Sans Thai',system-ui,sans-serif}
  #lv-cursor{position:fixed;left:0;top:0;width:26px;height:26px;transform:translate(-100px,-100px);transition:opacity .3s}
  #lv-cursor svg{filter:drop-shadow(0 2px 3px rgba(0,0,0,.35))}
  .lv-ripple{position:fixed;width:16px;height:16px;margin:-8px 0 0 -8px;border-radius:50%;border:3px solid var(--accent,#0f6b63);animation:lvr .65s ease-out forwards}
  @keyframes lvr{from{transform:scale(.6);opacity:.95}to{transform:scale(3.6);opacity:0}}
  #lv-cap{position:fixed;left:50%;transform:translate(-50%,12px);opacity:0;transition:opacity .35s ease,transform .35s ease;text-align:center;
    background:var(--text,#16191d);color:var(--bg,#f6f5f1);border-radius:16px;padding:.42em .9em;font-weight:650;letter-spacing:-.01em;line-height:1.18;
    box-shadow:0 10px 30px rgba(0,0,0,.25);width:max-content;max-width:90vw;white-space:pre-line}
  #lv-cap.on{opacity:1;transform:translate(-50%,0)}
  #lv-cap.left{left:6vw;transform:translate(0,12px);text-align:left}#lv-cap.left.on{transform:none}
  #lv-cap .acc{color:var(--accent-2,#7fd6c8)}
  #lv-cap.hook{background:var(--accent,#0f6b63);color:#fff}
  #lv-cap.hook .acc{color:#fff;text-decoration:underline;text-decoration-thickness:.09em;text-underline-offset:.14em}
  #lv-key{position:fixed;left:50%;transform:translateX(-50%);display:flex;gap:.35em;opacity:0;transition:opacity .25s}
  #lv-key.on{opacity:1}
  #lv-key b{background:#fff;color:#16191d;border:1px solid #c9c6bd;border-bottom-width:4px;border-radius:10px;padding:.2em .55em;font-weight:650;font-family:ui-monospace,Consolas,monospace}
  #lv-spot{position:fixed;border-radius:12px;box-shadow:0 0 0 9999px rgba(10,14,18,.38);outline:3px solid var(--accent,#0f6b63);outline-offset:4px;opacity:0;transition:opacity .4s,left .4s,top .4s,width .4s,height .4s}
  #lv-spot.on{opacity:1}
  #lv-ghost{position:fixed;left:0;top:0;opacity:0;transition:opacity .3s;background:#fff;border:1px solid #d8d5cc;border-radius:10px;padding:8px 12px 8px 10px;display:flex;gap:8px;align-items:center;
    box-shadow:0 12px 28px rgba(0,0,0,.22);font-size:14px;color:#16191d;font-weight:600}
  #lv-ghost.on{opacity:1}
  #lv-ghost i{width:22px;height:26px;border-radius:3px;background:var(--accent,#0f6b63);display:inline-block}
  #lv-end{position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:.5em;opacity:0;transition:opacity .5s;
    background:var(--bg,#f6f5f1);color:var(--text,#16191d);text-align:center;padding:0 6vw}
  #lv-end.on{opacity:1}
  #lv-credit{position:fixed;right:1.2vw;bottom:1.2vh;font-size:max(11px,1.25vmin);color:#fff;background:rgba(16,19,22,.62);border-radius:6px;padding:.25em .6em;font-weight:500;opacity:0;transition:opacity .4s}
  #lv-credit.on{opacity:1}
  #lv-end .p{font-weight:700;font-size:1.45em;line-height:1.14;letter-spacing:-.025em;white-space:pre-line;text-wrap:balance}
  #lv-end .u{color:var(--accent,#0f6b63);font-weight:650}
  #lv-end .c{margin-top:.6em;background:var(--accent,#0f6b63);color:#fff;border-radius:999px;padding:.45em 1.1em;font-weight:650}
  #lv-end .t{color:var(--text-dim,#5b6068);font-weight:500}
  `
  const el = (tag, id, html) => { const e = document.createElement(tag); if (id) e.id = id; if (html) e.innerHTML = html; return e }
  let root
  const mount = () => {
    if (root && root.isConnected) return
    const st = el('style'); st.textContent = css
    root = el('div', 'lv-root')
    root.append(st,
      el('div', 'lv-spot'), el('div', 'lv-ghost', '<i></i><span></span>'), el('div', 'lv-cap'), el('div', 'lv-key'),
      el('div', 'lv-end'), el('div', 'lv-credit'),
      el('div', 'lv-cursor', '<svg width="26" height="26" viewBox="0 0 24 24"><path d="M4 2.5l15.5 9.2-6.9 1.3 3.9 7.3-2.6 1.4-3.9-7.3L5 19.2z" fill="#fff" stroke="#16191d" stroke-width="1.4" stroke-linejoin="round"/></svg>'))
    document.documentElement.appendChild(root)
    applyScale()
  }
  const $ = (id) => { mount(); return document.getElementById(id) }
  // Text size in CSS px, so the burned-in caption is the same share of the frame
  // in landscape (wide, short) and in the vertical phone recording.
  let scale = 1, capTop = false, capLeft = false
  const applyScale = () => {
    if (!root) return
    const vertical = innerHeight > innerWidth
    const capPx = (vertical ? 0.068 : 0.034) * Math.min(innerWidth, innerHeight) * (vertical ? 1 : 1.6)
    const cap = document.getElementById('lv-cap'); cap.style.fontSize = `${capPx * scale}px`
    cap.style.bottom = capTop ? 'auto' : vertical ? '17vh' : '7vh'; if (capTop) cap.style.top = '10vh'
    const key = document.getElementById('lv-key'); key.style.fontSize = `${capPx * 0.9}px`; key.style.top = vertical ? '22vh' : '16vh'
    document.getElementById('lv-end').style.fontSize = `${capPx}px`
  }
  addEventListener('resize', applyScale)
  let x = -100, y = -100
  addEventListener('mousemove', (e) => {
    x = e.clientX; y = e.clientY
    $('lv-cursor').style.transform = `translate(${x - 4}px,${y - 2}px)`
    const g = document.getElementById('lv-ghost'); if (g) g.style.transform = `translate(${x + 14}px,${y + 12}px)`
  }, true)
  addEventListener('mousedown', (e) => {
    const r = el('div'); r.className = 'lv-ripple'; r.style.left = `${e.clientX}px`; r.style.top = `${e.clientY}px`
    mount(); root.appendChild(r); setTimeout(() => r.remove(), 700)
  }, true)
  const esc = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c])
  window.__lv = {
    caption(text, kind) {
      const c = $('lv-cap')
      if (!text) { c.classList.remove('on'); return }
      const show = () => { c.className = `${kind === 'hook' ? 'hook' : ''}${capLeft ? ' left' : ''}`; scale = kind === 'hook' ? 1.18 : 1; applyScale(); c.innerHTML = esc(text).replace(/\*(.+?)\*/g, '<span class="acc">$1</span>'); requestAnimationFrame(() => c.classList.add('on')) }
      if (c.classList.contains('on')) { c.classList.remove('on'); setTimeout(show, 260) } else show()
    },
    captionLeft() { capLeft = true },
    captionTop(left) { capTop = true; capLeft = !!left; $('lv-cap').classList.toggle('left', capLeft); applyScale() },
    keys(list) { const k = $('lv-key'); if (!list) { k.classList.remove('on'); return } k.innerHTML = list.map((s) => `<b>${esc(s)}</b>`).join(''); k.classList.add('on') },
    spot(r) { const s = $('lv-spot'); if (!r) { s.classList.remove('on'); return } Object.assign(s.style, { left: `${r.x - 6}px`, top: `${r.y - 6}px`, width: `${r.w + 12}px`, height: `${r.h + 12}px` }); s.classList.add('on') },
    ghost(name) { const g = $('lv-ghost'); if (!name) { g.classList.remove('on'); return } g.querySelector('span').textContent = name; g.style.transform = `translate(${x + 14}px,${y + 12}px)`; g.classList.add('on') },
    credit(text) { const c = $('lv-credit'); if (!text) { c.classList.remove('on'); return } c.textContent = text; c.classList.add('on') },
    cursor(on) { $('lv-cursor').style.opacity = on ? '1' : '0' },
    end(card) {
      const e = $('lv-end')
      if (!card) { e.classList.remove('on'); return }
      e.innerHTML = `<div class="p">${esc(card.product)}</div>${card.tagline ? `<div class="t">${esc(card.tagline)}</div>` : ''}${card.url ? `<div class="u">${esc(card.url)}</div>` : ''}${card.cta ? `<div class="c">${esc(card.cta)}</div>` : ''}`
      this.caption(''); this.cursor(false); this.spot(null); this.credit(''); e.classList.add('on')
    },
  }
  // Chrome's screencast only sends a frame when something repaints. A tiny,
  // invisible change 15 times a second keeps frames coming, so fades and the
  // end card are captured to the end instead of freezing mid-transition.
  let tick = 0
  setInterval(() => { const t = document.getElementById('lv-tick') || (mount(), root.appendChild(el('div', 'lv-tick')), document.getElementById('lv-tick')); t.style.cssText = `position:fixed;right:0;bottom:0;width:1px;height:1px;background:#000;opacity:${(tick++ % 2) ? 0.011 : 0.012}` }, 66)
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', mount); else mount()
})()
