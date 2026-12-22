// Behaviour of the site header, once for the whole site: the app imports it
// (SiteHeader.tsx) and the static pages carry its text inline (site-nav.ts, siteHeaderScript).
// Plain JavaScript with no imports, because its source is what gets inlined.
// Without it the menus still open and close: they are native <details>.
export function mountSiteHeader(root, opts) {
  opts = opts || {}
  var doc = root.ownerDocument, win = doc.defaultView
  var all = Array.prototype.slice.call(root.querySelectorAll('details'))
  var sheet = root.querySelector('.sn-m'), panel = root.querySelector('.sn-sheet'), burger = sheet.querySelector('summary')
  var offs = [], locked = null
  function on(el, type, fn, cap) { el.addEventListener(type, fn, cap); offs.push(function () { el.removeEventListener(type, fn, cap) }) }

  // What scrolls behind the sheet: the page, or the app's own scroll container.
  function scroller() {
    for (var el = root.parentElement; el && el !== doc.body; el = el.parentElement) {
      if (/auto|scroll/.test(win.getComputedStyle(el).overflowY)) return el
    }
    return doc.documentElement
  }
  function lock(yes) {
    if (yes && !locked) { var el = scroller(); locked = { el: el, was: el.style.overflow }; el.style.overflow = 'hidden' }
    else if (!yes && locked) { locked.el.style.overflow = locked.was; locked = null }
  }
  function closeAll(except) { if (!except) root.querySelector('.sn-nav').removeAttribute('data-dir'); all.forEach(function (d) { if (d !== except) d.open = false }) }

  // Which way the next menu enters: from the side the visitor is moving to.
  var bar = root.querySelector('.sn-nav'), drops = all.filter(function (d) { return d !== sheet }), timer = 0
  function show(d) {
    var was = drops.filter(function (x) { return x.open && x !== d })[0]
    if (was) bar.setAttribute('data-dir', drops.indexOf(d) > drops.indexOf(was) ? 'next' : 'prev')
    else bar.removeAttribute('data-dir')
    d.open = true
    closeAll(d)
  }
  drops.forEach(function (d) {
    var s = d.querySelector('summary')
    on(s, 'click', function (e) { e.preventDefault(); if (d.open) { bar.removeAttribute('data-dir'); d.open = false } else show(d) })
    // A click opens the first one. With one open, moving along the bar changes it, as in
    // any desktop menu; the pause lets the pointer cross a name on its way to a link.
    on(s, 'pointerenter', function (e) {
      win.clearTimeout(timer)
      if (e.pointerType !== 'mouse' || d.open || !drops.some(function (x) { return x.open })) return
      timer = win.setTimeout(function () { if (drops.some(function (x) { return x.open })) show(d) }, 130)
    })
    on(s, 'pointerleave', function () { win.clearTimeout(timer) })
  })

  all.forEach(function (d) {
    on(d, 'toggle', function () {
      if (d.open) closeAll(d)
      if (d === sheet) lock(d.open)
    })
    // Tabbing out of a dropdown closes it. The sheet keeps the focus inside instead.
    if (d !== sheet) on(d, 'focusout', function (e) { if (e.relatedTarget && !d.contains(e.relatedTarget)) d.open = false })
  })
  on(doc, 'pointerdown', function (e) { if (!root.contains(e.target)) closeAll(); else all.forEach(function (d) { if (d.open && !d.contains(e.target)) d.open = false }) })
  on(doc, 'keydown', function (e) {
    var open = all.filter(function (d) { return d.open })[0]
    if (!open) return
    // Arrows walk the links of the open menu; Tab keeps working as always.
    if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && open !== sheet && open.contains(doc.activeElement)) {
      var links = Array.prototype.slice.call(open.querySelectorAll('a[href]')), at = links.indexOf(doc.activeElement)
      e.preventDefault(); links[(at + (e.key === 'ArrowDown' ? 1 : at < 0 ? 0 : -1) + links.length) % links.length].focus(); return
    }
    if (e.key === 'Escape') { e.preventDefault(); open.open = false; open.querySelector('summary').focus(); return }
    if (e.key !== 'Tab' || open !== sheet) return
    var items = [burger].concat(Array.prototype.slice.call(panel.querySelectorAll('a[href],button,select'))).filter(function (x) { return x.getClientRects().length })
    var first = items[0], last = items[items.length - 1]
    if (e.shiftKey && doc.activeElement === first) { e.preventDefault(); last.focus() }
    else if (!e.shiftKey && doc.activeElement === last) { e.preventDefault(); first.focus() }
  })
  // Turning a tablet can hide the menu button: do not leave the page locked.
  on(win, 'resize', function () { if (sheet.open && !burger.getClientRects().length) sheet.open = false })

  on(root, 'click', function (e) {
    var a = e.target.closest('a[href]')
    if (a) {
      closeAll()
      if (opts.onLink && !e.defaultPrevented && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && e.button === 0) opts.onLink(a, e)
      return
    }
    if (e.target.closest('[data-sn-theme]')) {
      if (opts.onTheme) { opts.onTheme(); return }
      var el = doc.documentElement
      var cur = el.dataset.theme || (win.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark')
      el.dataset.theme = cur === 'light' ? 'dark' : 'light'
      try { win.localStorage.setItem('lp-theme', el.dataset.theme) } catch (_) { /* private mode */ }
    }
  })

  // Languages: the caller's list, or the translations this page declares in its <head>.
  var langs = opts.langs || Array.prototype.slice.call(doc.querySelectorAll('link[rel="alternate"][hreflang]'))
    .map(function (l) { return { code: l.getAttribute('hreflang'), href: new URL(l.href, win.location.href).pathname } })
    .filter(function (l) { return l.code !== 'x-default' })
  root.querySelectorAll('.sn-lang').forEach(function (box) {
    var select = box.querySelector('select'), names = {}
    Array.prototype.slice.call(select.options).forEach(function (o) { names[o.value] = o })
    var keep = langs.filter(function (l) { return names[l.code] })
    if (!opts.onLang) Object.keys(names).forEach(function (c) { if (!keep.some(function (l) { return l.code === c })) names[c].hidden = names[c].disabled = true })
    box.hidden = !opts.onLang && keep.length < 2
    on(select, 'change', function () {
      if (opts.onLang) { opts.onLang(select.value); return }
      var hit = keep.filter(function (l) { return l.code === select.value })[0]
      if (hit) win.location.href = hit.href
    })
  })
  return function () { win.clearTimeout(timer); lock(false); offs.forEach(function (f) { f() }) }
}
