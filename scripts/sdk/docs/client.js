(function () {
  var d = document, $ = function (s, r) { return Array.prototype.slice.call((r || d).querySelectorAll(s)) }

  // Links to the old single page (/sdk/#m-addfromurl, #recipes…) land where that part lives now.
  var h = location.hash.slice(1), base = d.body.dataset.base
  if (d.body.dataset.page === 'start' && h && !d.getElementById(h)) {
    var to = /^(m-|grp-|t-|api$)/.test(h) ? 'reference/' : /^(versions|changelog)$/.test(h) ? 'versions/' : /^(concepts|recipes|validation|faq)$/.test(h) ? 'guides/' : ''
    if (to) { location.replace(base + to + (h === 'api' ? '' : '#' + h)); return }
  }

  // Copy
  d.addEventListener('click', function (e) {
    var b = e.target.closest('[data-copy]'); if (!b) return
    navigator.clipboard.writeText(b.closest('figure').querySelector('code').textContent).then(function () {
      var was = b.textContent; b.textContent = b.dataset.copy; b.classList.add('ok')
      setTimeout(function () { b.textContent = was; b.classList.remove('ok') }, 1500)
    })
  })

  // A link to a type opens the box it is in.
  function reveal() {
    var t = location.hash && d.getElementById(decodeURIComponent(location.hash.slice(1))), box = t && t.closest('details')
    if (box && !box.open) { box.open = true; t.scrollIntoView() }
  }
  addEventListener('hashchange', reveal); reveal()

  // Tabs
  $('[role=tablist]').forEach(function (list) {
    var tabs = $('[role=tab]', list)
    function show(i, focus) {
      tabs.forEach(function (t, j) {
        t.setAttribute('aria-selected', String(i === j)); t.tabIndex = i === j ? 0 : -1
        d.getElementById(t.getAttribute('aria-controls')).hidden = i !== j
      })
      if (focus) tabs[i].focus()
    }
    tabs.forEach(function (t, i) {
      t.onclick = function () { show(i); try { localStorage.setItem('ifcsdk-tab-fw', i) } catch (e) {} }
      t.onkeydown = function (e) {
        var n = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key]
        if (n != null) { e.preventDefault(); show((n + tabs.length) % tabs.length, true) }
      }
    })
    try { var s = Number(localStorage.getItem('ifcsdk-tab-fw')); if (s && tabs[s]) show(s) } catch (e) {}
  })

  // Where the reader is, in the side list
  var links = {}
  $('.side a[href^="#"]').forEach(function (a) { links[a.getAttribute('href').slice(1)] = a })
  var marks = Object.keys(links).map(function (id) { return d.getElementById(id) }).filter(Boolean)
  if (marks.length && 'IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return
        for (var k in links) links[k].removeAttribute('aria-current')
        var a = links[e.target.id], side = d.querySelector('.side details')
        a.setAttribute('aria-current', 'true')
        if (side.scrollHeight > side.clientHeight) { var r = a.getBoundingClientRect(), s = side.getBoundingClientRect(); if (r.top < s.top || r.bottom > s.bottom) side.scrollTop += r.top - s.top - s.height / 2 }
      })
    }, { rootMargin: '-15% 0px -75% 0px' })
    marks.forEach(function (m) { io.observe(m) })
  }
  // On a phone the list is closed, and closes again once a part is chosen.
  var menu = d.querySelector('.side details')
  if (menu) {
    var wide = matchMedia('(min-width:1000px)'), fit = function () { menu.open = wide.matches }
    fit(); wide.addEventListener('change', fit)
    menu.addEventListener('click', function (e) { if (!wide.matches && e.target.closest('a')) menu.open = false })
  }

  // Search: the index loads when the field is first used.
  var q = d.getElementById('q'), out = d.getElementById('q-list'), index = null, at = -1
  function esc(s) { return s.replace(/[&<>"]/g, function (c) { return '&#' + c.charCodeAt(0) + ';' }) }
  function load() { return index = index || fetch(q.dataset.index).then(function (r) { return r.json() }).catch(function () { index = null; return [] }) }
  function close() { out.hidden = true; q.setAttribute('aria-expanded', 'false'); q.removeAttribute('aria-activedescendant'); at = -1 }
  function find() {
    var s = q.value.trim().toLowerCase(); if (!s) { close(); return }
    load().then(function (all) {
      if (q.value.trim().toLowerCase() !== s) return
      var hits = all.map(function (x) {
        var n = x[0].toLowerCase(), i = n.indexOf(s)
        return [i === 0 ? 0 : i > 0 ? 1 : x[3].toLowerCase().indexOf(s) >= 0 ? 2 : 9, x]
      }).filter(function (x) { return x[0] < 9 }).sort(function (a, b) { return a[0] - b[0] || a[1][0].length - b[1][0].length }).slice(0, 12)
      out.innerHTML = hits.length ? hits.map(function (x, i) { x = x[1]; return '<li role="option" id="q-' + i + '" aria-selected="false"><a tabindex="-1" href="' + base + x[2] + '"><b>' + esc(x[0]) + '</b><small>' + esc(x[1]) + '</small><span>' + esc(x[3]) + '</span></a></li>' }).join('') : '<li class="none">' + esc(q.dataset.none) + '</li>'
      out.hidden = false; q.setAttribute('aria-expanded', 'true'); at = -1
    })
  }
  q.onfocus = load; q.oninput = find
  q.onkeydown = function (e) {
    var o = $('[role=option]', out)
    if (e.key === 'Escape') { close(); return }
    if (e.key === 'Enter') { var a = o[Math.max(at, 0)]; if (a && !out.hidden) { e.preventDefault(); a.firstChild.click() } return }
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp' || !o.length) return
    e.preventDefault(); at = (at + (e.key === 'ArrowDown' ? 1 : -1) + o.length) % o.length
    o.forEach(function (x, i) { x.setAttribute('aria-selected', String(i === at)) }); o[at].scrollIntoView({ block: 'nearest' }); q.setAttribute('aria-activedescendant', o[at].id)
  }
  out.addEventListener('click', function (e) { if (e.target.closest('a')) { close(); q.blur() } })
  d.addEventListener('click', function (e) { if (!e.target.closest('.find')) close() })
  d.addEventListener('keydown', function (e) {
    if (e.key === '/' && !/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) && !e.ctrlKey && !e.metaKey) { e.preventDefault(); q.focus() }
  })

  // Demo: nothing of the viewer loads before the button.
  var demo = d.getElementById('demo-run'); if (!demo) return
  var say = d.getElementById('demo-out'), calls = $('[data-call]'), viewer, busy = false
  function print(v) {
    var s = v === undefined ? 'undefined' : JSON.stringify(v, function (k, x) { return Array.isArray(x) && x.length > 3 ? x.slice(0, 3).concat('… ' + (x.length - 3)) : x }, 2)
    say.textContent = s.length > 1400 ? s.slice(0, 1400) + '\n…' : s
  }
  function run(btn, job) {
    if (busy) return; busy = true
    calls.forEach(function (c) { c.removeAttribute('aria-current') }); btn.setAttribute('aria-current', 'true'); say.textContent = '…'
    return Promise.resolve().then(job).then(print, function (e) { say.textContent = String(e) }).then(function () { busy = false })
  }
  var jobs = {
    add: function () { return fetch('/Ifc2x3_Duplex_Architecture.ifc').then(function (r) { return r.arrayBuffer() }).then(function (b) { return viewer.add('house.ifc', b) }) },
    getStats: function () { return viewer.getStats() },
    findElements: function () { return viewer.findElements({ ifcClass: 'IfcDoor', limit: 3 }) },
    isolate: function () { return viewer.isolate('IfcWallStandardCase') },
    showAll: function () { return viewer.showAll() },
    addSection: function () { return viewer.addSection({ axis: 'y', offset: 4 }) },
    frame: function () { return viewer.frame({ view: 'top' }) },
    validate: function () { return viewer.validate() },
  }
  demo.onclick = function () {
    demo.disabled = true; say.parentNode.hidden = false
    import('/sdk/ifc-viewer.es.js').then(function (sdk) {
      viewer = new sdk.IfcViewer('#demo-view', { ui: 'embed', lang: d.documentElement.lang, title: 'IFC Viewer' })
      viewer.on('model-progress', function (p) { say.textContent = p.phase + ' ' + Math.round(p.percent) + ' %' })
      return run(calls[0], jobs.add)
    }).then(function () { demo.parentNode.remove(); calls.forEach(function (c) { c.disabled = false }) }, function (e) { demo.disabled = false; say.textContent = String(e) })
  }
  calls.forEach(function (c) { c.onclick = function () { run(c, jobs[c.dataset.call]) } })
})()
